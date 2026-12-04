/**
 * The input of the generated-notes MIDI encoder, and its boundary check. A session reaches the
 * encoder as its phrases in session order, each carrying only its session number, the concert
 * timeline that sounded, and the tempo it played at, plus, only when the player asks for it, the
 * backing's notes for each phrase and, beside the backing, the notes of each accompaniment part
 * that goes in. Nothing else can travel with it: in particular, no note the
 * player played. The generated-notes file never holds played notes; they leave the app only
 * through their own export. The check below rejects any extra field at run time, so the type and
 * the value agree on that.
 */
import {
  DRUM_SOUNDS,
  PART_VOICES,
  type PartSound,
  type PartVoice,
} from '@/domain/backing/accompaniment-part'
import type { ConcertPitch } from '@/domain/events/concert-pitch'
import type { ConcertEventTimeline } from '@/domain/events/timeline'
import { addRational, compareRational, makeRational, type Rational } from '@/domain/time/rational'
import { hasExactKeys } from '@/domain/validation/record-shape'

/** Typed failure for an encoder input that breaks the encoder's contract; never repaired. */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_played_notes_export]]
export class MidiExportError extends Error {
  readonly kind = 'MidiExportError' as const

  constructor(message: string) {
    super(message)
    this.name = 'MidiExportError'
  }
}

/**
 * One phrase of the session as the MIDI export sees it: its session phrase number (1 for the first
 * phrase that sounded; a favorites-only file keeps each phrase's own), its concert timeline exactly
 * as generated, and its tempo in quarter notes per minute.
 */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_session_export]]
export interface MidiSessionPhrase {
  readonly number: number
  readonly timeline: ConcertEventTimeline
  readonly tempo: number
}

/**
 * One backing note: its concert pitch, and its start and length in whole notes, the start counted
 * from the beginning of its phrase. The backing renderer produces these; the encoder only writes
 * them down.
 */
// @spec-link [[rule_generated_notes_midi_export]]
export interface MidiBackingNote {
  readonly pitch: ConcertPitch
  readonly start: Rational
  readonly duration: Rational
}

/** The backing notes of one phrase, under that phrase's session number. */
// @spec-link [[rule_generated_notes_midi_export]]
export interface MidiBackingPhrase {
  readonly number: number
  readonly notes: readonly MidiBackingNote[]
}

/**
 * A Jam's doodle as the generated-notes MIDI file opens with it: its length in 4/4 measures (1 to
 * 4), the tempo it was captured at, and the quantized doodle's notes at concert pitch, each start
 * counted from the doodle's first barline, in whole notes. No backing ever sounds under it.
 */
// @spec-link [[rule_jam_exports_open_with_doodle]]
export interface MidiDoodleSection {
  readonly measureCount: number
  readonly tempo: number
  readonly notes: readonly MidiBackingNote[]
}

/**
 * One note of an accompaniment part: its sound (a concert pitch, or a drum sound in the drums
 * part), its start and length in whole notes from the beginning of its phrase, and its velocity.
 */
// @spec-link [[rule_accompaniment_export_tracks]]
export interface MidiPartNote {
  readonly sound: PartSound
  readonly start: Rational
  readonly duration: Rational
  readonly velocity: number
}

/** One accompaniment part's notes in one phrase, under that phrase's session number. */
// @spec-link [[rule_accompaniment_export_tracks]]
export interface MidiPartPhrase {
  readonly number: number
  readonly notes: readonly MidiPartNote[]
}

/** One accompaniment part as its track holds it: its voice and its notes, phrase by phrase. */
// @spec-link [[rule_accompaniment_export_tracks]]
export interface MidiPartTrack {
  readonly voice: PartVoice
  readonly phrases: readonly MidiPartPhrase[]
}

/**
 * The whole encoder input: the phrases the file holds (every phrase that sounded, or the
 * favorites only), in session order, and the backing: `null` when the player left it off (the
 * default), or one entry per phrase, in the same order and with the same numbers, when they asked
 * for it; beside the backing only, the accompaniment parts that go in, in `PART_VOICES` order, each
 * with one entry per phrase (absent or empty: no part track); and, in a Jam only, the doodle the
 * file opens with. It has no field for played notes, and the run-time check rejects one.
 */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_session_export]]
// @spec-link [[rule_export_contents_never_merged]]
// @spec-link [[rule_jam_exports_open_with_doodle]]
// @spec-link [[rule_accompaniment_export_tracks]]
export interface GeneratedNotesMidiInput {
  readonly phrases: readonly MidiSessionPhrase[]
  readonly backing: readonly MidiBackingPhrase[] | null
  readonly parts?: readonly MidiPartTrack[]
  readonly doodle?: MidiDoodleSection
}

/**
 * The tempo range the export accepts, in quarter notes per minute: the Tempo control's range,
 * which adaptive tempo never leaves either. The file's time resolution keeps every onset within
 * 1 ms of its exact time from the slowest of these tempos up.
 */
const SLOWEST_BPM = 60
const FASTEST_BPM = 240
const MIDI_PITCH_MAX = 127
const MIDI_VELOCITY_MAX = 127
const PHRASE_LENGTH_WHOLE_NOTES = makeRational(4, 1)
const ZERO = makeRational(0, 1)

const INPUT_KEYS: readonly string[] = ['phrases', 'backing']
const OPTIONAL_INPUT_KEYS: readonly string[] = ['parts', 'doodle']
const DOODLE_KEYS: readonly string[] = ['measureCount', 'tempo', 'notes']
const MAX_DOODLE_MEASURES = 4
const PHRASE_KEYS: readonly string[] = ['number', 'timeline', 'tempo']
const BACKING_PHRASE_KEYS: readonly string[] = ['number', 'notes']
const BACKING_NOTE_KEYS: readonly string[] = ['pitch', 'start', 'duration']
const PART_TRACK_KEYS: readonly string[] = ['voice', 'phrases']
const PART_NOTE_KEYS: readonly string[] = ['sound', 'start', 'duration', 'velocity']
const PITCH_SOUND_KEYS: readonly string[] = ['kind', 'pitch']
const DRUM_SOUND_KEYS: readonly string[] = ['kind', 'drum']

/** Crash early unless `value` has exactly the named own keys, no more and no fewer. */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_played_notes_export]]
export function assertExactKeys(value: object, expected: readonly string[], what: string): void {
  if (!hasExactKeys(value as Record<string, unknown>, expected)) {
    const wanted = [...expected].sort()
    const actual = Object.keys(value).sort()
    throw new MidiExportError(
      `${what} must have exactly the fields ${wanted.join(', ')}; got ${actual.join(', ')}.`,
    )
  }
}

/**
 * Crash early unless a list's session numbers are whole numbers from 1 up, each greater
 * than the one before, as phrases come in session order: 1, 2, 3 … for a whole session, the
 * favorites' own numbers (2, 5, 6, say) for a favorites-only file.
 */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_played_notes_export]]
// @spec-link [[rule_favorites_only_export]]
export function assertNumberedInOrder(
  items: readonly { readonly number: number }[],
  what: string,
): void {
  items.forEach((item, position) => {
    const floor = position === 0 ? 1 : items[position - 1]!.number + 1
    if (!Number.isInteger(item.number) || item.number < floor) {
      throw new MidiExportError(
        `${what} must be numbered from 1 up in session order, each above the one before; ` +
          `position ${position} holds number ${item.number}.`,
      )
    }
  })
}

/** Crash early unless a phrase's tempo is a whole number of BPM in the accepted range. */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_played_notes_export]]
export function assertTempo(phrase: { readonly number: number; readonly tempo: number }): void {
  const { tempo } = phrase
  if (!Number.isInteger(tempo) || tempo < SLOWEST_BPM || tempo > FASTEST_BPM) {
    throw new MidiExportError(
      `Phrase ${phrase.number} tempo must be a whole number from ${SLOWEST_BPM} to ` +
        `${FASTEST_BPM} BPM, got ${tempo}.`,
    )
  }
}

/**
 * Crash early unless a timed note (`what` names it, `owner` its phrase or the doodle) has a
 * MIDI pitch, a positive length, and lies wholly inside its span of `length` whole notes.
 */
function assertTimedNote(
  note: MidiBackingNote,
  owner: string,
  what: string,
  span: { readonly name: string; readonly length: Rational },
): void {
  assertExactKeys(note, BACKING_NOTE_KEYS, `A ${what} note of ${owner.toLowerCase()}`)
  const pitch: number = note.pitch
  if (!Number.isInteger(pitch) || pitch < 0 || pitch > MIDI_PITCH_MAX) {
    throw new MidiExportError(
      `${owner} has a ${what} pitch ${pitch} outside the MIDI range 0 to 127.`,
    )
  }
  if (compareRational(note.duration, ZERO) <= 0) {
    throw new MidiExportError(`${owner} has a ${what} note with no length.`)
  }
  const end = addRational(note.start, note.duration)
  if (compareRational(note.start, ZERO) < 0 || compareRational(end, span.length) > 0) {
    throw new MidiExportError(`${owner} has a ${what} note outside the ${span.name}.`)
  }
}

/**
 * Crash early unless a backing note has a MIDI pitch, a positive length, and lies wholly
 * inside its four-measure phrase.
 */
function assertBackingNote(note: MidiBackingNote, phraseNumber: number): void {
  assertTimedNote(note, `Phrase ${phraseNumber}`, 'backing', {
    name: 'phrase',
    length: PHRASE_LENGTH_WHOLE_NOTES,
  })
}

/**
 * Crash early when two notes of the same pitch overlap (`what` names them, `owner` their
 * phrase or the doodle): one MIDI channel cannot sound the same pitch twice at once, so the file
 * could not say which release ends which note. A note may start exactly where the same pitch
 * ends.
 */
function assertNoSamePitchOverlap(
  notes: readonly MidiBackingNote[],
  owner: string,
  what: string,
): void {
  const ordered = [...notes].sort((a, b) => a.pitch - b.pitch || compareRational(a.start, b.start))
  ordered.forEach((note, index) => {
    const next = ordered[index + 1]
    if (next === undefined || next.pitch !== note.pitch) return
    if (compareRational(addRational(note.start, note.duration), next.start) > 0) {
      throw new MidiExportError(
        `${owner} has two overlapping ${what} notes of pitch ${note.pitch}.`,
      )
    }
  })
}

/** Crash early unless the backing holds one valid entry per phrase, numbered alike. */
function assertBacking(
  backing: readonly MidiBackingPhrase[],
  phrases: readonly MidiSessionPhrase[],
): void {
  if (backing.length !== phrases.length) {
    throw new MidiExportError(
      `The backing must hold one entry per phrase (${phrases.length}); got ${backing.length}.`,
    )
  }
  backing.forEach((phrase, position) => {
    assertExactKeys(phrase, BACKING_PHRASE_KEYS, `Backing entry at position ${position}`)
    if (phrase.number !== phrases[position]!.number) {
      throw new MidiExportError(
        `Backing entry at position ${position} is numbered ${phrase.number}, not ` +
          `${phrases[position]!.number} as its phrase.`,
      )
    }
  })
  for (const phrase of backing) {
    phrase.notes.forEach((note) => assertBackingNote(note, phrase.number))
    assertNoSamePitchOverlap(phrase.notes, `Phrase ${phrase.number}`, 'backing')
  }
}

/**
 * Crash early unless a part note of `voice` sounds what its part sounds (a drum sound among
 * `DRUM_SOUNDS` in the drums, a MIDI pitch in every other part), has a positive length, lies
 * wholly inside its four-measure phrase and has a whole-number velocity from 1 to 127.
 */
function assertPartNote(note: MidiPartNote, voice: PartVoice, phraseNumber: number): void {
  const owner = `Phrase ${phraseNumber}`
  assertExactKeys(note, PART_NOTE_KEYS, `A ${voice} note of phrase ${phraseNumber}`)
  const { sound } = note
  if (voice === 'drums') {
    if (sound.kind !== 'drum' || !DRUM_SOUNDS.includes(sound.drum)) {
      throw new MidiExportError(`${owner} has a drums note that is no drum sound.`)
    }
    assertExactKeys(sound, DRUM_SOUND_KEYS, `A drums sound of phrase ${phraseNumber}`)
  } else {
    if (sound.kind !== 'pitch') {
      throw new MidiExportError(`${owner} has a ${voice} note that is no pitch.`)
    }
    assertExactKeys(sound, PITCH_SOUND_KEYS, `A ${voice} sound of phrase ${phraseNumber}`)
    const pitch: number = sound.pitch
    if (!Number.isInteger(pitch) || pitch < 0 || pitch > MIDI_PITCH_MAX) {
      throw new MidiExportError(
        `${owner} has a ${voice} pitch ${pitch} outside the MIDI range 0 to 127.`,
      )
    }
  }
  if (compareRational(note.duration, ZERO) <= 0) {
    throw new MidiExportError(`${owner} has a ${voice} note with no length.`)
  }
  const end = addRational(note.start, note.duration)
  if (
    compareRational(note.start, ZERO) < 0 ||
    compareRational(end, PHRASE_LENGTH_WHOLE_NOTES) > 0
  ) {
    throw new MidiExportError(`${owner} has a ${voice} note outside the phrase.`)
  }
  const { velocity } = note
  if (!Number.isInteger(velocity) || velocity < 1 || velocity > MIDI_VELOCITY_MAX) {
    throw new MidiExportError(
      `${owner} has a ${voice} note at velocity ${velocity}, not a whole number from 1 to 127.`,
    )
  }
}

/** What a part note sounds, as a key: its pitch's number, or its drum sound's name. */
function soundKey(note: MidiPartNote): string {
  return note.sound.kind === 'drum' ? note.sound.drum : String(note.sound.pitch)
}

/**
 * Crash early when two notes of one part sounding the same (the same pitch, or the same drum
 * sound) overlap: one channel cannot sound one key twice at once. A note may start exactly where
 * the same sound ends.
 */
function assertNoSameSoundOverlap(phrase: MidiPartPhrase, voice: PartVoice): void {
  const ordered = [...phrase.notes].sort(
    (a, b) => soundKey(a).localeCompare(soundKey(b)) || compareRational(a.start, b.start),
  )
  ordered.forEach((note, index) => {
    const next = ordered[index + 1]
    if (next === undefined || soundKey(next) !== soundKey(note)) return
    if (compareRational(addRational(note.start, note.duration), next.start) > 0) {
      throw new MidiExportError(
        `Phrase ${phrase.number} has two overlapping ${voice} notes of ${soundKey(note)}.`,
      )
    }
  })
}

/**
 * Crash early unless the parts are distinct voices in `PART_VOICES` order, each holding one
 * valid entry per phrase, numbered alike.
 */
function assertParts(parts: readonly MidiPartTrack[], phrases: readonly MidiSessionPhrase[]): void {
  let next = 0
  for (const part of parts) {
    assertExactKeys(part, PART_TRACK_KEYS, 'A part track')
    const index = PART_VOICES.findIndex((voice) => voice === part.voice)
    if (index < next) {
      throw new MidiExportError(
        `The parts must be distinct part voices in the order ${PART_VOICES.join(', ')}; ` +
          `got ${String(part.voice)} out of place.`,
      )
    }
    next = index + 1
    if (part.phrases.length !== phrases.length) {
      throw new MidiExportError(
        `The ${part.voice} part must hold one entry per phrase (${phrases.length}); got ` +
          `${part.phrases.length}.`,
      )
    }
    part.phrases.forEach((phrase, position) => {
      assertExactKeys(
        phrase,
        BACKING_PHRASE_KEYS,
        `The ${part.voice} entry at position ${position}`,
      )
      if (phrase.number !== phrases[position]!.number) {
        throw new MidiExportError(
          `The ${part.voice} entry at position ${position} is numbered ${phrase.number}, not ` +
            `${phrases[position]!.number} as its phrase.`,
        )
      }
      phrase.notes.forEach((note) => assertPartNote(note, part.voice, phrase.number))
      assertNoSameSoundOverlap(phrase, part.voice)
    })
  }
}

/**
 * Crash early unless a doodle section has a whole number of measures from 1 to 4 and a
 * whole-number tempo the export accepts, and its notes are ones the file can hold inside it.
 */
// @spec-link [[rule_jam_exports_open_with_doodle]]
export function assertDoodleSpan(doodle: {
  readonly measureCount: number
  readonly tempo: number
}): void {
  const { measureCount, tempo } = doodle
  if (!Number.isInteger(measureCount) || measureCount < 1 || measureCount > MAX_DOODLE_MEASURES) {
    throw new MidiExportError(
      `The doodle must last 1 to ${MAX_DOODLE_MEASURES} whole measures, got ${measureCount}.`,
    )
  }
  if (!Number.isInteger(tempo) || tempo < SLOWEST_BPM || tempo > FASTEST_BPM) {
    throw new MidiExportError(
      `The doodle tempo must be a whole number from ${SLOWEST_BPM} to ${FASTEST_BPM} BPM, ` +
        `got ${tempo}.`,
    )
  }
}

/** Crash early unless the doodle section is one the generated-notes file can open with. */
function assertMidiDoodle(doodle: MidiDoodleSection): void {
  assertExactKeys(doodle, DOODLE_KEYS, 'The doodle section')
  assertDoodleSpan(doodle)
  const span = { name: 'doodle', length: makeRational(doodle.measureCount, 1) }
  doodle.notes.forEach((note) => assertTimedNote(note, 'The doodle', 'doodle', span))
  assertNoSamePitchOverlap(doodle.notes, 'The doodle', 'doodle')
}

/**
 * Reject an encoder input that breaks the contract: an extra field anywhere (a
 * played-note list among them), an empty session, phrase numbers that are not whole numbers from 1
 * up, each above the one before, a tempo outside whole numbers from 60 to 240 BPM, a backing that
 * does not match the phrases or holds a note the file could not represent, parts without the
 * backing, out of order, not matching the phrases or holding such a note, or a doodle section
 * (a Jam's only) that is not 1 to 4 measures at such a tempo or holds such a note.
 */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[req_session_export]]
// @spec-link [[rule_export_contents_never_merged]]
// @spec-link [[rule_jam_exports_open_with_doodle]]
// @spec-link [[rule_accompaniment_export_tracks]]
export function validateMidiExportInput(input: GeneratedNotesMidiInput): void {
  const inputKeys = [
    ...INPUT_KEYS,
    ...OPTIONAL_INPUT_KEYS.filter((key) => Object.hasOwn(input, key)),
  ]
  assertExactKeys(input, inputKeys, 'The MIDI export input')
  if (input.phrases.length === 0) {
    throw new MidiExportError('A MIDI export needs at least one phrase.')
  }
  input.phrases.forEach((phrase, position) =>
    assertExactKeys(phrase, PHRASE_KEYS, `Phrase at position ${position}`),
  )
  assertNumberedInOrder(input.phrases, 'Phrases')
  input.phrases.forEach(assertTempo)
  if (input.backing !== null) assertBacking(input.backing, input.phrases)
  if (input.parts !== undefined) {
    if (input.backing === null) {
      throw new MidiExportError('The parts go in only beside the backing.')
    }
    assertParts(input.parts, input.phrases)
  }
  if (input.doodle !== undefined) assertMidiDoodle(input.doodle)
}
