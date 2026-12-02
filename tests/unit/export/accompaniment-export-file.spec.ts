/**
 * The accompaniment in the generated-notes MIDI file built from a session history: with the
 * backing option on, the Backing track and one track per part on at the session's end, each part
 * rendered by the arranger for every exported phrase, whole session and favorites alike; nothing
 * of the accompaniment with the option off; the backing only for a session kept before the parts;
 * no guide track ever; the MusicXML file the same whatever parts were on; and no part under a
 * Jam's doodle.
 */

import { beforeAll, describe, expect, it } from 'vitest'

import { ARRANGER_VERSION, arrangeAccompaniment } from '@/domain/backing/accompaniment-arranger'
import { PART_VOICES, type PartVoice } from '@/domain/backing/accompaniment-part'
import {
  WHOLE_SESSION,
  buildGeneratedNotesFile,
  type ExportableHistory,
  type ExportScope,
} from '@/export/generated-notes-file'
import { exportDoodleSection } from '@/jam/export/doodle-section'
import { arrangerPhraseOf, type ReviewedPhrase } from '@/session/session-history'
import { jamHistory, reviewedJamPart } from '../components/workspace/reviewed-jam-part-fixture'
import { idlePhraseOne, recordRunnerSession } from '../session/history-recording'
import { sessionSettings } from '../session/session-harness'
import { metaTexts, notesOf, readSmf, type SmfNote } from './midi/smf-reader'

const TRACK_NAME = 0x03
const TICKS_PER_WHOLE_NOTE = 3840
const TICKS_PER_PHRASE = 4 * TICKS_PER_WHOLE_NOTE
const DOODLE_END_TICK = 2 * TICKS_PER_WHOLE_NOTE
const GM_DRUMS = { kick: 36, snare: 38, 'closed-hi-hat': 42 } as const
const TRACK_NAMES: Readonly<Record<PartVoice, string>> = {
  thirds: 'Thirds',
  'counter-melody': 'Counter-melody',
  fills: 'Fills',
  drums: 'Drums',
}

const FAVORITES: ExportScope = { kind: 'favoritesOnly', favorites: [2, 4] }
const BOTH_SCOPES: readonly ExportScope[] = [WHOLE_SESSION, FAVORITES]
const MIDI_WITH_BACKING = { format: 'midi', backingTrack: true } as const
const MIDI_WITHOUT_BACKING = { format: 'midi', backingTrack: false } as const

/** `history` as the export reads it, with `partsOn` on at its end, or kept before the parts. */
function withParts(
  history: ExportableHistory,
  partsOn: readonly PartVoice[] | null,
): ExportableHistory {
  return {
    phrases: () => history.phrases(),
    startedAt: history.startedAt,
    accompaniment: () => (partsOn === null ? null : { arrangerVersion: ARRANGER_VERSION, partsOn }),
  }
}

/** The phrases `scope` picks, in order. */
function inScope(records: readonly ReviewedPhrase[], scope: ExportScope): ReviewedPhrase[] {
  return scope.kind === 'wholeSession'
    ? [...records]
    : records.filter((record) => scope.favorites.includes(record.phraseNumber))
}

/** A note as [MIDI key, start tick, end tick, velocity], in canonical order. */
type NoteRow = [number, number, number, number]

/** Rows in canonical order: by start tick, then key, then end tick. */
function sortedRows(rows: readonly NoteRow[]): NoteRow[] {
  return [...rows].sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[2] - b[2])
}

/** A track's notes, read back from the file, as rows in canonical order. */
function rowsOf(notes: readonly SmfNote[]): NoteRow[] {
  return sortedRows(notes.map((n) => [n.pitch, n.startTick, n.endTick, n.velocity]))
}

/**
 * The arranger's notes of `voice` for every record, as rows of the file, each phrase at its
 * position from `origin`; a pitched part at velocity 64, the drums at their own.
 */
function expectedPartRows(
  records: readonly ReviewedPhrase[],
  voice: PartVoice,
  origin = 0,
): NoteRow[] {
  return sortedRows(
    records.flatMap((record, position) => {
      const parts = arrangeAccompaniment(arrangerPhraseOf(record), {
        arrangerVersion: ARRANGER_VERSION,
      })
      const part = parts.find((candidate) => candidate.voice === voice)!
      return part.notes.map((note): NoteRow => {
        const start =
          origin +
          position * TICKS_PER_PHRASE +
          (note.start.numerator / note.start.denominator) * TICKS_PER_WHOLE_NOTE
        const length = (note.duration.numerator / note.duration.denominator) * TICKS_PER_WHOLE_NOTE
        const key = note.sound.kind === 'drum' ? GM_DRUMS[note.sound.drum] : note.sound.pitch
        return [key, start, start + length, voice === 'drums' ? note.velocity : 64]
      })
    }),
  )
}

/** Each track's name, in file order. */
function trackNames(bytes: Uint8Array): string[] {
  return readSmf(bytes).tracks.map((track) => metaTexts(track, TRACK_NAME)[0]!.text)
}

// @test-link [[rule_accompaniment_export_parts]]
// @test-link [[rule_accompaniment_export_tracks]]
// @test-link [[rule_earlier_kept_sessions_export_backing_only]]
describe('buildGeneratedNotesFile: the accompaniment', () => {
  let session: ExportableHistory

  beforeAll(async () => {
    const settings = sessionSettings({ tempo: 120, instrumentProfileId: 'bb-tenor' })
    session = await recordRunnerSession({
      settings,
      phraseOne: idlePhraseOne(settings, 31),
      firstSeed: 3100,
      phraseCount: 4,
    })
  })

  // @test-link [[rule_accompaniment_export_parts]]
  // @test-link [[rule_accompaniment_export_tracks]]
  it.each(BOTH_SCOPES)(
    'writes the Backing track and a track per part on at the end, every exported phrase (%o)',
    (scope) => {
      const records = inScope(session.phrases(), scope)
      const file = buildGeneratedNotesFile(
        withParts(session, ['thirds', 'drums']),
        MIDI_WITH_BACKING,
        scope,
      )

      const smf = readSmf(file.bytes)
      expect(trackNames(file.bytes)).toEqual([
        'Infinite Flow',
        'Generated notes',
        'Backing',
        'Thirds',
        'Drums',
      ])
      const thirds = notesOf(smf.tracks[3]!)
      const drums = notesOf(smf.tracks[4]!)
      expect(thirds.every((note) => note.channel === 2)).toBe(true)
      expect(drums.every((note) => note.channel === 9)).toBe(true)
      expect(drums.length).toBeGreaterThan(0)
      expect(rowsOf(thirds)).toEqual(expectedPartRows(records, 'thirds'))
      expect(rowsOf(drums)).toEqual(expectedPartRows(records, 'drums'))
      const lastPhraseStart = (records.length - 1) * TICKS_PER_PHRASE
      expect(drums.some((note) => note.startTick >= lastPhraseStart)).toBe(true)
    },
  )

  // @test-link [[rule_accompaniment_export_parts]]
  // @test-link [[rule_accompaniment_export_tracks]]
  it('writes every part on, in part order on its channel, and never a guide track', () => {
    const file = buildGeneratedNotesFile(withParts(session, PART_VOICES), MIDI_WITH_BACKING)

    const smf = readSmf(file.bytes)
    expect(trackNames(file.bytes)).toEqual([
      'Infinite Flow',
      'Generated notes',
      'Backing',
      ...PART_VOICES.map((voice) => TRACK_NAMES[voice]),
    ])
    const channels = smf.tracks
      .slice(3)
      .map((track) => new Set(notesOf(track).map((n) => n.channel)))
    for (const [index, channel] of [2, 3, 4, 9].entries()) {
      expect([...channels[index]!].every((found) => found === channel)).toBe(true)
    }
    PART_VOICES.forEach((voice, index) => {
      const notes = notesOf(smf.tracks[3 + index]!)
      expect(rowsOf(notes), voice).toEqual(expectedPartRows(session.phrases(), voice))
    })
  })

  // @test-link [[rule_accompaniment_export_parts]]
  it('holds no backing and no part when the option is off, whatever parts were on', () => {
    for (const scope of BOTH_SCOPES) {
      const off = buildGeneratedNotesFile(withParts(session, null), MIDI_WITHOUT_BACKING, scope)
      const withAll = buildGeneratedNotesFile(
        withParts(session, PART_VOICES),
        MIDI_WITHOUT_BACKING,
        scope,
      )

      expect(withAll).toEqual(off)
      expect(readSmf(withAll.bytes).tracks).toHaveLength(2)
    }
  })

  // @test-link [[rule_earlier_kept_sessions_export_backing_only]]
  it('writes the backing only for a session kept before the parts, as with every part off', () => {
    for (const scope of BOTH_SCOPES) {
      const earlier = buildGeneratedNotesFile(withParts(session, null), MIDI_WITH_BACKING, scope)
      const noneOn = buildGeneratedNotesFile(withParts(session, []), MIDI_WITH_BACKING, scope)

      expect(earlier).toEqual(noneOn)
      expect(trackNames(earlier.bytes)).toEqual(['Infinite Flow', 'Generated notes', 'Backing'])
    }
  })

  // @test-link [[rule_accompaniment_export_parts]]
  it('gives the same MusicXML file whatever parts were on', () => {
    for (const scope of BOTH_SCOPES) {
      for (const backingTrack of [false, true]) {
        const request = { format: 'musicxml', backingTrack } as const
        const earlier = buildGeneratedNotesFile(withParts(session, null), request, scope)
        for (const partsOn of [[], ['fills'], PART_VOICES] as const) {
          expect(buildGeneratedNotesFile(withParts(session, partsOn), request, scope)).toEqual(
            earlier,
          )
        }
      }
    }
  })
})

// @test-link [[rule_accompaniment_export_parts]]
// @test-link [[rule_jam_exports_open_with_doodle]]
describe("buildGeneratedNotesFile: the accompaniment of a Jam's session", () => {
  // @test-link [[rule_accompaniment_export_parts]]
  // @test-link [[rule_jam_exports_open_with_doodle]]
  it.each(BOTH_SCOPES)(
    'puts no part note under the doodle, the parts from phrase 1 (%o)',
    (scope) => {
      const history = jamHistory(false)
      const doodle = exportDoodleSection(reviewedJamPart().doodle, history.phrases()[0]!)
      const jamScope: ExportScope =
        scope.kind === 'wholeSession' ? scope : { ...scope, favorites: [2] }
      const file = buildGeneratedNotesFile(
        withParts(history, PART_VOICES),
        MIDI_WITH_BACKING,
        jamScope,
        doodle,
      )

      const smf = readSmf(file.bytes)
      expect(smf.tracks).toHaveLength(7)
      const records = inScope(history.phrases(), jamScope)
      PART_VOICES.forEach((voice, index) => {
        const notes = notesOf(smf.tracks[3 + index]!)
        expect(
          notes.every((note) => note.startTick >= DOODLE_END_TICK),
          voice,
        ).toBe(true)
        expect(rowsOf(notes), voice).toEqual(expectedPartRows(records, voice, DOODLE_END_TICK))
      })
    },
  )
})
