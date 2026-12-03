/**
 * The note after the Review's `Accompaniment tracks` toggle: what its tracks hold for the session,
 * the backing alone or the backing plus the parts on at the session's end, named by their switch
 * labels in the switches' order.
 */
import { describe, expect, it } from 'vitest'

import { accompanimentTracksNote } from '@/components/review/accompaniment-tracks-note'

describe('accompanimentTracksNote', () => {
  // @test-link [[rule_earlier_kept_sessions_export_backing_only]]
  it('names the backing only when no part was on', () => {
    expect(accompanimentTracksNote([])).toBe('The backing only.')
  })

  // @test-link [[rule_accompaniment_export_parts]]
  it.each([
    [['drums'], 'Drums'],
    [['thirds', 'drums'], 'Thirds and Drums'],
    [['thirds', 'fills', 'drums'], 'Thirds, Fills and Drums'],
    [['thirds', 'counter-melody', 'fills', 'drums'], 'Thirds, Counter-melody, Fills and Drums'],
  ] as const)('names the backing plus the parts on %o', (parts, named) => {
    expect(accompanimentTracksNote(parts)).toBe(
      `The backing, plus the parts on when the session ended: ${named}.`,
    )
  })

  // @test-link [[rule_accompaniment_export_parts]]
  it("names the parts in the switches' order whatever order they come in", () => {
    expect(accompanimentTracksNote(['drums', 'counter-melody', 'thirds'])).toBe(
      'The backing, plus the parts on when the session ended: Thirds, Counter-melody and Drums.',
    )
  })
})
