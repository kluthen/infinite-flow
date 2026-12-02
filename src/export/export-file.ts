/**
 * What every export file of a finished session shares, whatever it holds: the shape of a file
 * ready for the browser, the history it is built from, the typed failure for one that cannot be
 * made, the session-stamped stem its name starts with, so a session's generated-notes and
 * played-notes files sort side by side, and the scope that picks which phrases a file holds. Pure: no DOM, no clock read, no storage, no network.
 */

import type { ReviewedPhrase, SessionAccompaniment } from '../session/session-history'
import type { MidiDoodleSection } from './midi/midi-export-input'
import type { MusicXmlDoodleSection } from './musicxml/musicxml-export-input'

/** One file ready to hand to the browser: its name, its MIME type and its bytes. */
// @spec-link [[req_session_export]]
export interface ExportFile {
  readonly fileName: string
  readonly mimeType: string
  readonly bytes: Uint8Array<ArrayBuffer>
}

/**
 * The session history as the export reads it: its phrases, its start time and the parts on at
 * its end (null for a session kept before v4.0, whose accompaniment is the backing only).
 */
// @spec-link [[req_session_export]]
export interface ExportableHistory {
  phrases(): readonly ReviewedPhrase[]
  readonly startedAt: number
  // @spec-link [[module_session_end_parts]]
  // @spec-link [[rule_earlier_kept_sessions_export_backing_only]]
  accompaniment(): SessionAccompaniment | null
}

/**
 * A Jam's doodle as its export files open with it, built by Jam's code
 * (`src/jam/export/doodle-section.ts`) and handed to the file builders, which never import Jam's
 * code: the quantized doodle written for the MusicXML file, and at concert pitch for the
 * generated-notes MIDI file. A session that is no Jam has none, and its files are v3.1's.
 */
// @spec-link [[rule_jam_exports_open_with_doodle]]
// @spec-link [[module_jam_code_boundary]]
export interface ExportDoodleSection {
  readonly musicXml: MusicXmlDoodleSection
  readonly midi: MidiDoodleSection
}

/** Typed failure for an export request or start time no file can be made from; never repaired. */
// @spec-link [[req_session_export]]
export class GeneratedNotesFileError extends Error {
  readonly kind = 'GeneratedNotesFileError' as const

  constructor(message: string) {
    super(message)
    this.name = 'GeneratedNotesFileError'
  }
}

/**
 * Which phrases an export file holds: the whole session, or only its favorite phrases, named by
 * their session phrase numbers.
 */
// @spec-link [[req_session_export]]
// @spec-link [[rule_favorites_only_export]]
export type ExportScope =
  | { readonly kind: 'wholeSession' }
  | { readonly kind: 'favoritesOnly'; readonly favorites: readonly number[] }

/** The whole-session scope: every phrase of the session, as v2 exported it. */
// @spec-link [[req_session_export]]
export const WHOLE_SESSION: ExportScope = { kind: 'wholeSession' }

/** A whole number as text, zero-padded on the left to `width` digits. */
function padded(value: number, width: number): string {
  return String(value).padStart(width, '0')
}

/**
 * The stem every export file name of a session starts with,
 * `infinite-flow-{YYYY-MM-DD}-{HHmmss}`, from the session's start in the player's local time.
 * Reads no clock: the time is the one the history recorded at start. Throws a
 * GeneratedNotesFileError on a start time that is not finite epoch milliseconds.
 */
// @spec-link [[req_session_export]]
// @spec-link [[req_played_notes_export]]
// @spec-link [[module_review_export_pipeline]]
export function exportFileStem(startedAtMs: number): string {
  if (!Number.isFinite(startedAtMs))
    throw new GeneratedNotesFileError(
      `The session start must be finite epoch milliseconds, got ${startedAtMs}.`,
    )
  const start = new Date(startedAtMs)
  const date = `${padded(start.getFullYear(), 4)}-${padded(start.getMonth() + 1, 2)}-${padded(start.getDate(), 2)}`
  const time = `${padded(start.getHours(), 2)}${padded(start.getMinutes(), 2)}${padded(start.getSeconds(), 2)}`
  return `infinite-flow-${date}-${time}`
}

/**
 * What a file name adds after its last word for `scope`: `-favorites` for favorites only,
 * nothing for the whole session, whose names stay as they were.
 */
// @spec-link [[rule_favorites_only_export]]
export function scopeNameSuffix(scope: ExportScope): string {
  return scope.kind === 'favoritesOnly' ? '-favorites' : ''
}
