/**
 * The accompaniment part tracks of the generated-notes MIDI file: one track per part after the
 * Backing track, in part order, named after the part; Thirds, Counter-melody and Fills on the next
 * free channels at velocity 64, Drums on MIDI channel 10 with the General MIDI drum notes at the
 * part notes' own velocities; every track ending where the last phrase ends; no part, the bytes of
 * the file without parts; and the input check's refusals of parts the file cannot hold.
 */

import { describe, expect, expectTypeOf, it } from 'vitest'

import type { DrumSound, PartVoice } from '@/domain/backing/accompaniment-part'
import { makeConcertPitch, type ConcertPitch } from '@/domain/events/concert-pitch'
import { makeRational } from '@/domain/time/rational'
import { encodeGeneratedNotesMidi } from '@/export/midi/midi-encoder'
import {
  MidiExportError,
  type GeneratedNotesMidiInput,
  type MidiPartNote,
  type MidiPartPhrase,
  type MidiPartTrack,
} from '@/export/midi/midi-export-input'
import { referenceSessionWithBacking } from './midi-session-fixtures'
import { metaTexts, notesOf, readSmf, type SmfEvent } from './smf-reader'

const TRACK_NAME = 0x03
const END_OF_TRACK = 0x2f
const PHRASE_TICKS = 15360

/** A pitched part note from quarter-note positions. */
function pitchNote(
  pitch: number,
  startQuarters: number,
  quarters: number,
  velocity = 64,
): MidiPartNote {
  return {
    sound: { kind: 'pitch', pitch: makeConcertPitch(pitch) },
    start: makeRational(startQuarters, 4),
    duration: makeRational(quarters, 4),
    velocity,
  }
}

/** A drum part note from eighth-note positions, an eighth long. */
function drumNote(drum: DrumSound, startEighths: number, velocity: number): MidiPartNote {
  return {
    sound: { kind: 'drum', drum },
    start: makeRational(startEighths, 8),
    duration: makeRational(1, 8),
    velocity,
  }
}

/** One beat of drums: kick and closed hi-hat on the beat, snare and soft hat on the off-beat. */
const DRUM_NOTES: readonly MidiPartNote[] = [
  drumNote('kick', 0, 100),
  drumNote('closed-hi-hat', 0, 70),
  drumNote('snare', 1, 90),
  drumNote('closed-hi-hat', 1, 50),
]

/** Each pitched part's notes in every phrase, the parts kept apart by register. */
const PITCHED_NOTES: Readonly<Record<Exclude<PartVoice, 'drums'>, readonly MidiPartNote[]>> = {
  thirds: [pitchNote(76, 0, 2, 64), pitchNote(74, 2, 2, 64)],
  'counter-melody': [pitchNote(55, 4, 4, 64)],
  fills: [pitchNote(81, 14, 1, 64), pitchNote(79, 15, 1, 64)],
}

/** The part track of `voice` over the reference session's three phrases. */
function partTrack(voice: PartVoice): MidiPartTrack {
  const notes = voice === 'drums' ? DRUM_NOTES : PITCHED_NOTES[voice]
  return { voice, phrases: [1, 2, 3].map((number) => ({ number, notes })) }
}

/** The reference session with the backing on and the parts of `voices`. */
function withParts(voices: readonly PartVoice[]): GeneratedNotesMidiInput {
  return { ...referenceSessionWithBacking(), parts: voices.map(partTrack) }
}

/** A track's name. */
function trackName(track: readonly SmfEvent[]): string {
  return metaTexts(track, TRACK_NAME)[0]!.text
}

/** The tick of a track's end-of-track event, checked to be its last event. */
function endTick(track: readonly SmfEvent[]): number {
  const last = track[track.length - 1]!
  expect(last.kind === 'meta' && last.type === END_OF_TRACK).toBe(true)
  return last.tick
}

// @test-link [[rule_accompaniment_export_tracks]]
describe('encodeGeneratedNotesMidi: the part tracks', () => {
  // @test-link [[rule_accompaniment_export_tracks]]
  it('writes one track per part after the Backing track, in part order, named after the part', () => {
    const smf = readSmf(
      encodeGeneratedNotesMidi(withParts(['thirds', 'counter-melody', 'fills', 'drums'])),
    )

    expect(smf.tracks.map(trackName)).toEqual([
      'Infinite Flow',
      'Generated notes',
      'Backing',
      'Thirds',
      'Counter-melody',
      'Fills',
      'Drums',
    ])
    expect(smf.tracks.map(endTick)).toEqual(Array(7).fill(3 * PHRASE_TICKS))
  })

  // @test-link [[rule_accompaniment_export_tracks]]
  it('puts Thirds, Counter-melody and Fills on the next free channels at velocity 64, every phrase', () => {
    const smf = readSmf(encodeGeneratedNotesMidi(withParts(['thirds', 'counter-melody', 'fills'])))

    const expectations: readonly [number, PartVoice & keyof typeof PITCHED_NOTES, number][] = [
      [3, 'thirds', 2],
      [4, 'counter-melody', 3],
      [5, 'fills', 4],
    ]
    for (const [index, voice, channel] of expectations) {
      const notes = notesOf(smf.tracks[index]!)
      expect(
        notes.every((note) => note.channel === channel && note.velocity === 64),
        voice,
      ).toBe(true)
      const expected = [0, 1, 2].flatMap((position) =>
        PITCHED_NOTES[voice].map((note) => {
          const startTick =
            position * PHRASE_TICKS + (note.start.numerator / note.start.denominator) * 3840
          const length = (note.duration.numerator / note.duration.denominator) * 3840
          const pitch = note.sound.kind === 'pitch' ? (note.sound.pitch as number) : -1
          return [pitch, startTick, startTick + length]
        }),
      )
      expect(
        notes.map((note) => [note.pitch, note.startTick, note.endTick]),
        voice,
      ).toEqual(expected.sort((a, b) => a[1]! - b[1]! || a[0]! - b[0]!))
    }
  })

  // @test-link [[rule_accompaniment_export_tracks]]
  it('packs the channels among the parts present: Fills alone takes the first free channel', () => {
    const smf = readSmf(encodeGeneratedNotesMidi(withParts(['fills', 'drums'])))

    expect(smf.tracks.map(trackName).slice(3)).toEqual(['Fills', 'Drums'])
    expect(notesOf(smf.tracks[3]!).every((note) => note.channel === 2)).toBe(true)
    expect(notesOf(smf.tracks[4]!).every((note) => note.channel === 9)).toBe(true)
  })

  // @test-link [[rule_accompaniment_export_tracks]]
  it('writes the drums on MIDI channel 10 with kick 36, snare 38 and closed hi-hat 42 at their own velocities', () => {
    const smf = readSmf(encodeGeneratedNotesMidi(withParts(['drums'])))

    expect(smf.tracks).toHaveLength(4)
    expect(trackName(smf.tracks[3]!)).toBe('Drums')
    const drums = notesOf(smf.tracks[3]!)
    expect(drums.every((note) => note.channel === 9)).toBe(true)
    expect(new Set(drums.map((note) => note.pitch))).toEqual(new Set([36, 38, 42]))
    expect(drums.slice(0, 4).map((note) => [note.pitch, note.velocity, note.startTick])).toEqual([
      [36, 100, 0],
      [42, 70, 0],
      [38, 90, 480],
      [42, 50, 480],
    ])
    expect(drums).toHaveLength(12)
    expect(drums.slice(4, 8).map((note) => note.startTick)).toEqual(
      [0, 0, 480, 480].map((tick) => tick + PHRASE_TICKS),
    )
  })

  // @test-link [[rule_accompaniment_export_tracks]]
  it('gives the bytes of the file without parts when no part goes in', () => {
    const without = encodeGeneratedNotesMidi(referenceSessionWithBacking())

    expect(encodeGeneratedNotesMidi(withParts([]))).toEqual(without)
  })

  // @test-link [[rule_accompaniment_export_tracks]]
  it('leaves the conductor, generated and backing tracks unchanged by the parts', () => {
    const without = readSmf(encodeGeneratedNotesMidi(referenceSessionWithBacking()))
    const withAll = readSmf(
      encodeGeneratedNotesMidi(withParts(['thirds', 'counter-melody', 'fills', 'drums'])),
    )

    expect(withAll.tracks.slice(0, 3)).toEqual(without.tracks)
  })
})

/** The reference session with the backing on and the given parts, unchecked. */
function rawParts(parts: unknown): GeneratedNotesMidiInput {
  return { ...referenceSessionWithBacking(), parts } as GeneratedNotesMidiInput
}

/** The thirds part with `note` in phrase 1, phrases 2 and 3 empty. */
function thirdsWith(note: unknown): GeneratedNotesMidiInput {
  return rawParts([
    {
      voice: 'thirds',
      phrases: [
        { number: 1, notes: [note] },
        { number: 2, notes: [] },
        { number: 3, notes: [] },
      ],
    },
  ])
}

/** The drums part with `notes` in phrase 1, phrases 2 and 3 empty. */
function drumsWith(notes: readonly unknown[]): GeneratedNotesMidiInput {
  return rawParts([
    {
      voice: 'drums',
      phrases: [
        { number: 1, notes },
        { number: 2, notes: [] },
        { number: 3, notes: [] },
      ],
    },
  ])
}

// @test-link [[rule_accompaniment_export_tracks]]
describe('encodeGeneratedNotesMidi: input contract, the parts', () => {
  it('has no part field that could carry anything but the part notes', () => {
    expectTypeOf<keyof MidiPartTrack>().toEqualTypeOf<'voice' | 'phrases'>()
    expectTypeOf<keyof MidiPartPhrase>().toEqualTypeOf<'number' | 'notes'>()
    expectTypeOf<keyof MidiPartNote>().toEqualTypeOf<'sound' | 'start' | 'duration' | 'velocity'>()
  })

  it('accepts every part, in order, and parts with no note', () => {
    expect(() =>
      encodeGeneratedNotesMidi(withParts(['thirds', 'counter-melody', 'fills', 'drums'])),
    ).not.toThrow()
    expect(() => encodeGeneratedNotesMidi(thirdsWith(pitchNote(60, 0, 16, 1)))).not.toThrow()
    expect(() => encodeGeneratedNotesMidi(drumsWith([]))).not.toThrow()
  })

  it('rejects parts without the backing', () => {
    expect(() => encodeGeneratedNotesMidi({ ...withParts(['thirds']), backing: null })).toThrow(
      MidiExportError,
    )
    expect(() => encodeGeneratedNotesMidi({ ...withParts([]), backing: null })).toThrow(
      MidiExportError,
    )
  })

  it('rejects an unknown voice, a voice twice, parts out of order and a guide or backing voice', () => {
    const cases: unknown[] = [
      [partTrack('drums'), partTrack('thirds')],
      [partTrack('thirds'), partTrack('thirds')],
      [{ ...partTrack('thirds'), voice: 'melody-guide' }],
      [{ ...partTrack('thirds'), voice: 'bass' }],
      [{ ...partTrack('thirds'), voice: 'tuba' }],
    ]
    for (const parts of cases) {
      expect(() => encodeGeneratedNotesMidi(rawParts(parts)), JSON.stringify(parts)).toThrow(
        MidiExportError,
      )
    }
  })

  it('rejects a part that does not hold exactly one entry per phrase, numbered alike', () => {
    const thirds = partTrack('thirds')
    const cases: unknown[] = [
      { ...thirds, phrases: thirds.phrases.slice(1) },
      { ...thirds, phrases: [...thirds.phrases, { number: 4, notes: [] }] },
      { ...thirds, phrases: thirds.phrases.map((phrase, i) => ({ ...phrase, number: i + 2 })) },
    ]
    for (const part of cases) {
      expect(() => encodeGeneratedNotesMidi(rawParts([part]))).toThrow(MidiExportError)
    }
  })

  it('rejects a part, a part entry, a part note or a sound that carries more', () => {
    const thirds = partTrack('thirds')
    const extra = { playedNotes: [] }
    expect(() => encodeGeneratedNotesMidi(rawParts([{ ...thirds, ...extra }]))).toThrow(
      MidiExportError,
    )
    expect(() =>
      encodeGeneratedNotesMidi(
        rawParts([{ ...thirds, phrases: thirds.phrases.map((p) => ({ ...p, ...extra })) }]),
      ),
    ).toThrow(MidiExportError)
    expect(() =>
      encodeGeneratedNotesMidi(thirdsWith({ ...pitchNote(60, 0, 1), ...extra })),
    ).toThrow(MidiExportError)
    const note = pitchNote(60, 0, 1)
    expect(() =>
      encodeGeneratedNotesMidi(thirdsWith({ ...note, sound: { ...note.sound, drum: 'kick' } })),
    ).toThrow(MidiExportError)
  })

  it('rejects a part note outside its phrase or with no length', () => {
    for (const note of [pitchNote(60, -1, 2), pitchNote(60, 15, 2), pitchNote(60, 4, 0)]) {
      expect(() => encodeGeneratedNotesMidi(thirdsWith(note))).toThrow(MidiExportError)
    }
  })

  it('rejects a velocity that is not a whole number from 1 to 127', () => {
    for (const velocity of [0, 128, 64.5]) {
      expect(() => encodeGeneratedNotesMidi(thirdsWith(pitchNote(60, 0, 1, velocity)))).toThrow(
        MidiExportError,
      )
      expect(() => encodeGeneratedNotesMidi(drumsWith([drumNote('kick', 0, velocity)]))).toThrow(
        MidiExportError,
      )
    }
  })

  it('rejects a drum sound outside the drums, a pitch in the drums and an unknown drum', () => {
    expect(() => encodeGeneratedNotesMidi(thirdsWith(drumNote('kick', 0, 100)))).toThrow(
      MidiExportError,
    )
    expect(() => encodeGeneratedNotesMidi(drumsWith([pitchNote(36, 0, 1, 100)]))).toThrow(
      MidiExportError,
    )
    expect(() =>
      encodeGeneratedNotesMidi(
        drumsWith([{ ...drumNote('kick', 0, 100), sound: { kind: 'drum', drum: 'cowbell' } }]),
      ),
    ).toThrow(MidiExportError)
  })

  it('rejects a pitch outside the MIDI range', () => {
    for (const pitch of [-1, 128, 60.5]) {
      const note = {
        ...pitchNote(60, 0, 1),
        sound: { kind: 'pitch', pitch: pitch as ConcertPitch },
      }
      expect(() => encodeGeneratedNotesMidi(thirdsWith(note))).toThrow(MidiExportError)
    }
  })

  it('rejects two notes of one sound that overlap, and accepts one starting where the other ends', () => {
    expect(() =>
      encodeGeneratedNotesMidi(
        drumsWith([drumNote('kick', 0, 100), { ...drumNote('kick', 0, 90) }]),
      ),
    ).toThrow(MidiExportError)
    expect(() =>
      encodeGeneratedNotesMidi(drumsWith([drumNote('kick', 0, 100), drumNote('kick', 1, 90)])),
    ).not.toThrow()
    expect(() =>
      encodeGeneratedNotesMidi(drumsWith([drumNote('kick', 0, 100), drumNote('snare', 0, 90)])),
    ).not.toThrow()
  })
})
