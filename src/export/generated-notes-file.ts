/**
 * The generated-notes export file of a finished session: the bytes, the file name and the MIME type
 * of one MusicXML or MIDI file, built from the session history by the history's encoder adapters
 * and the two encoders, never by re-encoding anything here. The MIDI accompaniment (the backing
 * track and the part tracks) is the accompaniment arranger's render of each exported phrase: the
 * backing from its bass and chords parts, so the file holds what sounded, and the parts beside it.
 * Pure: no DOM, no clock read, no storage, no network. The shell loads
 * this module on demand through `load-generated-notes-export.ts`, outside the entry chunk; it
 * re-exports the played-notes file builder (`played-notes-file.ts`), so that one lazy chunk holds
 * every session export file.
 */

import { ARRANGER_VERSION, arrangeAccompaniment } from '../domain/backing/accompaniment-arranger'
import type {
  AccompanimentPart,
  AccompanimentVoice,
  PartVoice,
  RenderedAccompaniment,
} from '../domain/backing/accompaniment-part'
import { midiInputFromHistory, musicXmlInputFromHistory } from '../session/session-history-export'
import {
  arrangerPhraseOf,
  type ReviewedPhrase,
  type SessionAccompaniment,
} from '../session/session-history'
import {
  GeneratedNotesFileError,
  WHOLE_SESSION,
  exportFileStem,
  scopeNameSuffix,
  type ExportDoodleSection,
  type ExportFile,
  type ExportScope,
  type ExportableHistory,
} from './export-file'
import { phrasesInScope } from './favorites-selection'
import { encodeGeneratedNotesMidi } from './midi/midi-encoder'
import type { MidiBackingNote, MidiBackingPhrase, MidiPartTrack } from './midi/midi-export-input'
import { encodeGeneratedNotesMusicXml } from './musicxml/musicxml-encoder'

/** The two generated-notes formats the player can pick. */
// @spec-link [[req_session_export]]
export type GeneratedNotesFormat = 'musicxml' | 'midi'

/**
 * What the player asked for: the format and, for MIDI only, whether the accompaniment (the
 * backing track and the part tracks) goes in (off by default in the UI). `backingTrack` is ignored
 * for MusicXML, which never holds a backing or a part.
 */
// @spec-link [[req_session_export]]
export interface GeneratedNotesRequest {
  readonly format: GeneratedNotesFormat
  readonly backingTrack: boolean
}

export {
  GeneratedNotesFileError,
  WHOLE_SESSION,
  exportFileStem,
  type ExportDoodleSection,
  type ExportFile,
  type ExportScope,
  type ExportableHistory,
}

/**
 * The played-notes file rides in this module's lazy chunk: re-exported here, so the one load
 * through `load-generated-notes-export.ts` yields both builders.
 */
// @spec-link [[req_played_notes_export]]
export { buildPlayedNotesFile, playedNotesFileName } from './played-notes-file'

const MUSICXML_MIME_TYPE = 'application/vnd.recordare.musicxml+xml'
const MIDI_MIME_TYPE = 'audio/midi'

const FILE_EXTENSIONS: Readonly<Record<GeneratedNotesFormat, string>> = {
  musicxml: 'musicxml',
  midi: 'mid',
}

/**
 * The file name of a session's generated-notes file,
 * `infinite-flow-{YYYY-MM-DD}-{HHmmss}-generated.musicxml` or `.mid`: the session's export stem
 * (its start in the player's local time), shared with the played-notes file, with `-favorites`
 * after `generated` under the favorites-only scope. Reads no clock. Throws a
 * GeneratedNotesFileError on a start time that is not finite epoch milliseconds.
 */
// @spec-link [[req_session_export]]
// @spec-link [[module_review_export_pipeline]]
// @spec-link [[rule_favorites_only_export]]
export function generatedNotesFileName(
  startedAtMs: number,
  format: GeneratedNotesFormat,
  scope: ExportScope = WHOLE_SESSION,
): string {
  return `${exportFileStem(startedAtMs)}-generated${scopeNameSuffix(scope)}.${FILE_EXTENSIONS[format]}`
}

/** The accompaniment of a MIDI file: the backing, and the part tracks beside it. */
// @spec-link [[rule_accompaniment_export_parts]]
export interface AccompanimentForExport {
  readonly backing: readonly MidiBackingPhrase[]
  readonly parts: readonly MidiPartTrack[]
}

/** The part of `voice` in a rendered accompaniment, which holds one part per voice. */
function partOf(rendered: RenderedAccompaniment, voice: AccompanimentVoice): AccompanimentPart {
  return rendered.find((part) => part.voice === voice)!
}

/**
 * A backing part's notes as backing notes, each its pitch, start and length. Throws a
 * GeneratedNotesFileError on a drum note, which no backing part holds.
 */
function backingNotesOf(part: AccompanimentPart): MidiBackingNote[] {
  return part.notes.map(({ sound, start, duration }) => {
    if (sound.kind !== 'pitch') {
      throw new GeneratedNotesFileError(`The ${part.voice} part holds a drum note.`)
    }
    return { pitch: sound.pitch, start, duration }
  })
}

/**
 * The accompaniment of every recorded phrase, each rendered once by the accompaniment
 * arranger under the session's arranger version: the backing, numbered like the phrase, holding
 * the bass part's then the chords part's notes, and one part track per voice in `accompaniment`'s
 * parts on, in their order, holding that part's notes phrase by phrase. A session kept before the
 * parts (`accompaniment` null) is rendered under this arranger's version and gets no part track.
 * The arranger's typed failures propagate unchanged.
 */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[rule_accompaniment_export_parts]]
// @spec-link [[rule_earlier_kept_sessions_export_backing_only]]
export function accompanimentForExport(
  records: readonly ReviewedPhrase[],
  accompaniment: SessionAccompaniment | null,
): AccompanimentForExport {
  const arrangerVersion = accompaniment?.arrangerVersion ?? ARRANGER_VERSION
  const partsOn: readonly PartVoice[] = accompaniment?.partsOn ?? []
  const rendered = records.map((record) =>
    arrangeAccompaniment(arrangerPhraseOf(record), { arrangerVersion }),
  )
  const backing = records.map((record, index) => ({
    number: record.phraseNumber,
    notes: [
      ...backingNotesOf(partOf(rendered[index]!, 'bass')),
      ...backingNotesOf(partOf(rendered[index]!, 'chords')),
    ],
  }))
  const parts = partsOn.map((voice) => ({
    voice,
    phrases: records.map((record, index) => ({
      number: record.phraseNumber,
      notes: partOf(rendered[index]!, voice).notes,
    })),
  }))
  return { backing, parts }
}

/**
 * The MusicXML file of the recorded phrases, as UTF-8 bytes, a Jam's opening with its
 * doodle.
 */
// @spec-link [[rule_generated_notes_musicxml_export]]
// @spec-link [[rule_jam_exports_open_with_doodle]]
function musicXmlBytes(
  records: readonly ReviewedPhrase[],
  doodle: ExportDoodleSection | null,
): Uint8Array<ArrayBuffer> {
  const input = musicXmlInputFromHistory(records)
  const withDoodle = doodle === null ? input : { ...input, doodle: doodle.musicXml }
  return new TextEncoder().encode(encodeGeneratedNotesMusicXml(withDoodle))
}

/**
 * The MIDI file of the recorded phrases, with the accompaniment (the backing track, then a
 * track per part on at the session's end) only when asked for, a Jam's opening with its doodle.
 * The encoder's bytes are copied into an ArrayBuffer-backed view, the kind a Blob is made from.
 */
// @spec-link [[rule_generated_notes_midi_export]]
// @spec-link [[rule_jam_exports_open_with_doodle]]
// @spec-link [[rule_accompaniment_export_parts]]
function midiBytes(
  records: readonly ReviewedPhrase[],
  accompaniment: SessionAccompaniment | null,
  backingTrack: boolean,
  doodle: ExportDoodleSection | null,
): Uint8Array<ArrayBuffer> {
  const rendered = backingTrack ? accompanimentForExport(records, accompaniment) : null
  const base = midiInputFromHistory(records, rendered?.backing ?? null)
  const input = rendered === null ? base : { ...base, parts: rendered.parts }
  const withDoodle = doodle === null ? input : { ...input, doodle: doodle.midi }
  return new Uint8Array(encodeGeneratedNotesMidi(withDoodle))
}

/**
 * The one generated-notes file the player asked for, built from the phrases `scope` picks
 * from the session history (the whole session by default; ./favorites-selection.ts): MusicXML in
 * the session profile's written pitch, or MIDI at concert pitch with the accompaniment only when
 * asked for. A Jam's file (`doodle` given) opens with its doodle section in either scope, the doodle
 * never a favorite; a session that is no Jam passes null and gets v3.1's file. Holds no played
 * note, and the same history, request, scope and doodle always give the same bytes. The
 * selection's, encoders' and adapters' typed errors propagate unchanged.
 */
// @spec-link [[req_session_export]]
// @spec-link [[module_review_export_pipeline]]
// @spec-link [[rule_favorites_only_export]]
// @spec-link [[rule_jam_exports_open_with_doodle]]
export function buildGeneratedNotesFile(
  history: ExportableHistory,
  request: GeneratedNotesRequest,
  scope: ExportScope = WHOLE_SESSION,
  doodle: ExportDoodleSection | null = null,
): ExportFile {
  const records = phrasesInScope(history.phrases(), scope)
  const fileName = generatedNotesFileName(history.startedAt, request.format, scope)
  switch (request.format) {
    case 'musicxml':
      return { fileName, mimeType: MUSICXML_MIME_TYPE, bytes: musicXmlBytes(records, doodle) }
    case 'midi':
      return {
        fileName,
        mimeType: MIDI_MIME_TYPE,
        bytes: midiBytes(records, history.accompaniment(), request.backingTrack, doodle),
      }
    default:
      throw new GeneratedNotesFileError(
        `Unknown generated-notes format: ${String(request.format)}.`,
      )
  }
}
