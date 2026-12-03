/**
 * The words of the note after the Review's `Accompaniment tracks` toggle, naming what its tracks
 * hold for the session: the backing alone, or the backing plus the parts on at the session's end
 * by their switch labels in the switches' order. Pure.
 */
import { PART_VOICES, type PartVoice } from '@/domain/backing/accompaniment-part'

/** Each part's switch label, as the mix controls name it. */
const PART_LABELS: Readonly<Record<PartVoice, string>> = {
  thirds: 'Thirds',
  'counter-melody': 'Counter-melody',
  fills: 'Fills',
  drums: 'Drums',
}

/** `labels` joined with commas and a final "and": "Thirds, Fills and Drums". */
function joinedLabels(labels: readonly string[]): string {
  const last = labels.at(-1)
  if (last === undefined) throw new Error('accompaniment tracks note: no label to join')
  if (labels.length === 1) return last
  return `${labels.slice(0, -1).join(', ')} and ${last}`
}

/**
 * What the accompaniment tracks hold for a session whose parts on at its end were `partsOn` (none
 * for a session kept before v4.0): "The backing only." with none, otherwise the backing plus those
 * parts, named in the switches' order whatever order they are given in.
 */
// @spec-link [[rule_accompaniment_export_parts]]
// @spec-link [[rule_earlier_kept_sessions_export_backing_only]]
export function accompanimentTracksNote(partsOn: readonly PartVoice[]): string {
  const labels = PART_VOICES.filter((voice) => partsOn.includes(voice)).map(
    (voice) => PART_LABELS[voice],
  )
  if (labels.length === 0) return 'The backing only.'
  return `The backing, plus the parts on when the session ended: ${joinedLabels(labels)}.`
}
