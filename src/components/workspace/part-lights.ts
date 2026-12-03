/**
 * The accompaniment parts' playing lights, as data: which part's light is lit, from the parts'
 * notes as heard (the audio transport's `heardPartNotes`, on the audio clock less the output
 * latency, as the playhead reads it), read once a frame while a session runs. A part is lit while
 * it has a note sounding as heard, and held lit until one beat, at the session's tempo of the
 * reading, after the end of its last heard note. The tracker keeps the end of each part's last
 * heard note, and the notes heard ahead not started yet, so that a note shorter than a frame
 * still counts once a reading passes its start. Switched off, or with no session running, a part
 * is dark at once and its hold and notes heard ahead are forgotten.
 */
import type { HeardPartNotes } from '@/audio/audio-transport'
import { PART_VOICES, type PartVoice } from '@/domain/backing/accompaniment-part'

/** Whether each part's light is lit. */
export type PartLights = Readonly<Record<PartVoice, boolean>>

/** Every light dark. */
export const DARK_PART_LIGHTS: PartLights = Object.freeze({
  thirds: false,
  'counter-melody': false,
  fills: false,
  drums: false,
})

/** A part note as heard. */
type HeardNote = HeardPartNotes['notes'][number]

/**
 * The lights' memory between readings: the end of each part's last heard note, and the notes
 * heard ahead not started yet.
 */
export interface PartLightTracker {
  /**
   * The lights at the reading `heard`, with `partOn` saying which parts are switched on now and
   * `tempo` the session's tempo now, in BPM.
   */
  readonly read: (
    heard: HeardPartNotes,
    partOn: (part: PartVoice) => boolean,
    tempo: number,
  ) => PartLights
  /** No session running: every light dark, every hold forgotten. */
  readonly idle: () => PartLights
}

/** A tracker with no memory yet. */
// @spec-link [[req_part_playing_lights]]
// @spec-link [[rule_playing_light_follows_heard_sound]]
// @spec-link [[rule_playing_light_steady]]
// @spec-link [[rule_playing_light_only_while_part_can_sound]]
export function createPartLightTracker(): PartLightTracker {
  const lastEnd = new Map<PartVoice, number>()
  const upcoming = new Set<HeardNote>()

  /** Keep `end` as the end of `part`'s last heard note if it is later than the one kept. */
  function noteEnd(part: PartVoice, end: number): void {
    const kept = lastEnd.get(part)
    if (kept === undefined || end > kept) lastEnd.set(part, end)
  }

  /**
   * Keep the end of each note started at `heardAt` (the notes read now and the notes heard ahead
   * before), remember the notes not started yet, forget a part switched off, and light each part
   * whose last heard note ends less than one beat before `heardAt` (or is still sounding).
   */
  // @spec-link [[rule_playing_light_follows_heard_sound]]
  // @spec-link [[rule_playing_light_steady]]
  // @spec-link [[rule_playing_light_only_while_part_can_sound]]
  function read(
    heard: HeardPartNotes,
    partOn: (part: PartVoice) => boolean,
    tempo: number,
  ): PartLights {
    const { heardAt, notes } = heard
    for (const note of notes) {
      if (note.at > heardAt) upcoming.add(note)
      else noteEnd(note.voice, note.until)
    }
    for (const note of upcoming) {
      if (note.at > heardAt) continue
      noteEnd(note.voice, note.until)
      upcoming.delete(note)
    }
    const beatSeconds = 60 / tempo
    const lights: Record<PartVoice, boolean> = { ...DARK_PART_LIGHTS }
    for (const part of PART_VOICES) {
      if (!partOn(part)) {
        lastEnd.delete(part)
        for (const note of upcoming) if (note.voice === part) upcoming.delete(note)
        continue
      }
      const end = lastEnd.get(part)
      lights[part] = end !== undefined && heardAt - end < beatSeconds
    }
    return lights
  }

  return {
    read,
    idle: () => {
      lastEnd.clear()
      upcoming.clear()
      return DARK_PART_LIGHTS
    },
  }
}
