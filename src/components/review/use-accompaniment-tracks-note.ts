/**
 * The Review's note after its `Accompaniment tracks` toggle, kept in step with the parts on at the
 * session's end.
 */
import { computed, type ComputedRef } from 'vue'
import type { PartVoice } from '@/domain/backing/accompaniment-part'
import { accompanimentTracksNote } from './accompaniment-tracks-note'

/** What the accompaniment tracks hold for the session whose parts on at its end `parts` reads. */
// @spec-link [[rule_accompaniment_export_parts]]
// @spec-link [[rule_earlier_kept_sessions_export_backing_only]]
export function useAccompanimentTracksNote(parts: () => readonly PartVoice[]): ComputedRef<string> {
  return computed(() => accompanimentTracksNote(parts()))
}
