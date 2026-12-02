/**
 * The audio transport's running session (./audio-transport.ts runs one at a time): its bus, its
 * click plan with the tempo map each queued phrase extends, where its phrase 1 starts (at the
 * count-in's end, or at the barline handed over later in a session started without phrase 1), and
 * every part's notes queued for the look-ahead scheduler, each window planned on the bus with the
 * backing always and the other parts only when switched on. Every function here works on the
 * session it is given, and throws, leaving it as it was, on a refused hand-over or phrase.
 */

import { arrangeAccompaniment, ARRANGER_VERSION } from '../domain/backing/accompaniment-arranger'
import type { ArrangerPhrase, PartVoice } from '../domain/backing/accompaniment-part'
import type { AudioClock, AudioTime, ScheduledPartNote, SessionBus } from './audio-ports'
import { phraseFirstBeat, phraseStartsAt, scheduleParts } from './backing-track'
import { beatAt, clicksBetween, withTempoFrom, type ClickPlan } from './click-track'
import type { MixChannel } from './sound-roles'

/**
 * Where a session's phrase 1 starts: at the count-in's end (a session started with phrase 1), or
 * at the barline handed over later through `startPhraseOneAt` (a session started without it).
 */
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
export type PhraseOneStart = 'count-in-end' | 'handed-over'

/**
 * A running session: its bus, where its phrase 1 starts, its click plan (replaced by a new tempo
 * map as each phrase is queued at its tempo), phrase 1's first beat (null until handed over, in a
 * session whose phrase 1 start is handed over), every part's notes queued but not yet planned (in
 * time order), the accompaniment parts' notes the bus sounded (in time order; whoever reads them
 * prunes those over), the phrase the next queued phrase must be, and how far planning has reached.
 */
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
// @spec-link [[module_accompaniment_part_playback]]
export interface RunningSession {
  readonly bus: SessionBus
  readonly phraseOneStart: PhraseOneStart
  plan: ClickPlan
  phraseOneBeat: number | null
  pending: readonly ScheduledPartNote[]
  heard: ScheduledPartNote<PartVoice>[]
  nextPhrase: number
  plannedUntil: AudioTime
}

/** The concert pitch of a backing or guide note; throws on a drum note. */
function pitchOf({ sound }: ScheduledPartNote): number {
  if (sound.kind !== 'pitch') throw new Error('audio transport: a drum note in a pitched part')
  return sound.pitch
}

/**
 * Send one queued note to the session's bus: a backing note always (its on/off gain mutes it), a
 * guide note or an accompaniment part's note only while its channel, the mix channel named after
 * its voice, is on (per `channelOn`); a part's note the bus sounded is added to the session's
 * heard notes.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[rule_guide_switch_takes_effect]]
// @spec-link [[rule_part_switch_takes_effect]]
// @spec-link [[module_accompaniment_part_playback]]
// @spec-link [[rule_playing_light_follows_heard_sound]]
function sendNote(
  { bus, heard }: RunningSession,
  note: ScheduledPartNote,
  channelOn: (channel: MixChannel) => boolean,
): void {
  const { at, until } = note
  if (note.voice === 'bass' || note.voice === 'chords') {
    const voice = note.voice === 'bass' ? 'bass' : 'chord'
    bus.scheduleBackingNote({ voice, pitch: pitchOf(note), at, until })
  } else if (channelOn(note.voice)) {
    if (note.voice === 'melody-guide' || note.voice === 'rhythm-guide') {
      bus.scheduleGuideNote({ role: note.voice, pitch: pitchOf(note), at, until })
    } else if (bus.schedulePartNote(note)) heard.push(note)
  }
}

/**
 * Plan one look-ahead window of a session on its bus: the clicks, then the queued notes with
 * `from <= at < to` in time order, each sent as `sendNote` says, then forget every note of the
 * window, sent or not, and note how far planning has reached.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[rule_playhead_follows_audio_clock]]
// @spec-link [[rule_guide_switch_takes_effect]]
// @spec-link [[rule_part_switch_takes_effect]]
export function planWindow(
  session: RunningSession,
  from: AudioTime,
  to: AudioTime,
  channelOn: (channel: MixChannel) => boolean,
): void {
  clicksBetween(session.plan, from, to).forEach(session.bus.scheduleClick)
  for (const note of session.pending) {
    if (from <= note.at && note.at < to) sendNote(session, note, channelOn)
  }
  session.pending = session.pending.filter((note) => note.at >= to)
  session.plannedUntil = to
}

/**
 * The session beat `soundsAt` falls exactly on, when it is a barline at or after the
 * count-in's end of `plan`, a plan with no tempo change yet (phrase 1 is not queued): compared
 * with `beatAt` exactly, the way the code handing it over computes its barlines. Throws otherwise.
 */
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
function barlineBeatAt(plan: ClickPlan, soundsAt: AudioTime): number {
  const estimate = Math.round(((soundsAt - plan.startAt) * plan.tempo) / 60)
  const onBarline =
    Number.isFinite(soundsAt) &&
    estimate >= plan.countInBeats &&
    estimate % plan.beatsPerMeasure === 0 &&
    beatAt(plan, estimate) === soundsAt
  if (!onBarline) {
    throw new Error(
      `audio transport: phrase 1 must start on a barline at or after the count-in's end, got ${soundsAt}`,
    )
  }
  return estimate
}

/**
 * The running session's phrase 1 first beat; throws before it is handed over, since no
 * phrase's start is known until then.
 */
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
function phraseOneBeatOf(running: RunningSession, phraseNumber: number): number {
  if (running.phraseOneBeat === null) {
    throw new Error(
      `audio transport: phrase ${phraseNumber}'s start is not known yet: phrase 1's start has not been handed over`,
    )
  }
  return running.phraseOneBeat
}

/**
 * In a session whose phrase 1 start is handed over, set phrase 1's first beat on the
 * click plan at `soundsAt`, once. Everything is checked before anything is set, so a refused
 * hand-over leaves the session as it was.
 */
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
export function handOverPhraseOne(running: RunningSession, soundsAt: AudioTime): void {
  if (running.phraseOneStart !== 'handed-over') {
    throw new Error(
      "audio transport: this session's phrase 1 starts at the count-in's end; its start is not handed over",
    )
  }
  if (running.phraseOneBeat !== null) {
    throw new Error(
      `audio transport: phrase 1's start was already handed over, at ${beatAt(running.plan, running.phraseOneBeat)}`,
    )
  }
  running.phraseOneBeat = barlineBeatAt(running.plan, soundsAt)
}

/**
 * The running session's click plan with phrase `phraseNumber` at `tempo` BPM from its
 * first beat, counted from phrase 1's first beat `phraseOneBeat`. Phrase 1 must be at the
 * starting tempo (the count-in's), so its plan is unchanged, as are the beats up to it.
 */
// @spec-link [[module_session_transport_tempo_map]]
function planWithPhraseTempo(
  running: RunningSession,
  phraseNumber: number,
  tempo: number,
  phraseOneBeat: number,
): ClickPlan {
  if (phraseNumber === 1) {
    if (tempo !== running.plan.tempo) {
      throw new Error(
        `audio transport: phrase 1 must be at the starting tempo ${running.plan.tempo}, got ${tempo}`,
      )
    }
    return running.plan
  }
  return withTempoFrom(
    running.plan,
    phraseFirstBeat(running.plan, phraseNumber, phraseOneBeat),
    tempo,
  )
}

/**
 * Render phrase `phraseNumber`'s parts with the arranger, once, and queue every part's notes at
 * `tempo`, so the click runs at that tempo from the phrase's first beat and each note plays at its
 * exact position through the tempo map, from phrase 1's first beat. Every part is queued whatever
 * the switches say; planning sends only what `planWindow` sends. Phrases must come 1, 2, 3… in order,
 * once phrase 1's start is known, each before planning reaches its start, so no click of the
 * phrase was planned at the old tempo; otherwise, or on a refused tempo, this throws and the
 * queue and the tempo map are left as they were. A phrase never queued simply leaves silence: the
 * transport can't tell it is missing until the next call, which then throws (out of order, or
 * too late). The arranger's failures on a phrase it cannot render pass through.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[rule_guide_plays_from_phrase_one]]
// @spec-link [[module_accompaniment_part_playback]]
// @spec-link [[rule_parts_play_from_phrase_one]]
export function queuePhrase(
  running: RunningSession,
  phraseNumber: number,
  phrase: ArrangerPhrase,
  tempo: number,
): void {
  if (phraseNumber !== running.nextPhrase) {
    throw new Error(
      `audio transport: phrase ${running.nextPhrase} is due next, got phrase ${phraseNumber}`,
    )
  }
  const phraseOneBeat = phraseOneBeatOf(running, phraseNumber)
  const startsAt = phraseStartsAt(running.plan, phraseNumber, phraseOneBeat)
  if (startsAt < running.plannedUntil) {
    throw new Error(
      `audio transport: phrase ${phraseNumber} is queued too late: it starts at ${startsAt}, planning has reached ${running.plannedUntil}`,
    )
  }
  const plan = planWithPhraseTempo(running, phraseNumber, tempo, phraseOneBeat)
  const parts = arrangeAccompaniment(phrase, { arrangerVersion: ARRANGER_VERSION })
  const notes = scheduleParts(plan, phraseNumber, parts, phraseOneBeat)
  running.plan = plan
  running.pending = [...running.pending, ...notes]
  running.nextPhrase += 1
}

/**
 * When the running session's phrase `phraseNumber` starts sounding. Only phrases up to
 * the one after the last queued are known: a later start depends on a tempo not queued yet; and
 * none before phrase 1's start is handed over, in a session whose phrase 1 start is handed over.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[module_session_transport_tempo_map]]
export function sessionPhraseStartsAt(running: RunningSession, phraseNumber: number): AudioTime {
  const phraseOneBeat = phraseOneBeatOf(running, phraseNumber)
  if (phraseNumber > running.nextPhrase) {
    throw new Error(
      `audio transport: phrase ${phraseNumber}'s start is not known yet: phrase ${running.nextPhrase} is the next to queue`,
    )
  }
  return phraseStartsAt(running.plan, phraseNumber, phraseOneBeat)
}

/** The parts' notes as heard at `heardAt` (see `AudioTransport.heardPartNotes`). */
// @spec-link [[rule_playing_light_follows_heard_sound]]
export interface HeardPartNotes {
  readonly heardAt: AudioTime
  readonly notes: readonly Pick<ScheduledPartNote<PartVoice>, 'voice' | 'at' | 'until'>[]
}

/**
 * The part notes of `running` (none with no session) the bus sounded and not over at heard time,
 * `clock`'s time less its output latency, of the parts `channelOn` says are switched on now; the
 * notes over are dropped from the session first.
 */
// @spec-link [[rule_playing_light_follows_heard_sound]]
// @spec-link [[rule_part_switch_takes_effect]]
export function heardPartNotes(
  running: RunningSession | null,
  clock: AudioClock,
  channelOn: (channel: MixChannel) => boolean,
): HeardPartNotes {
  const heardAt = clock.now() - clock.outputLatency()
  const heard = running ? (running.heard = running.heard.filter((n) => n.until >= heardAt)) : []
  return { heardAt, notes: heard.filter((n) => channelOn(n.voice)) }
}
