/**
 * The held-layout fit check a session phrase takes, shared by the session's rolling display and
 * the Idle pre-generation queue: the phrase's written form, as the staff engraves it, planned in
 * the viewport a held staff layout gives within the window's budget. Loaded with the session
 * controller, outside the entry chunk.
 */
import { notationInputFromOutcome } from '@/domain/notation/notation-input'
import { transformToWrittenPhrase } from '@/domain/notation/written-phrase'
import type { InstrumentClef } from '@/domain/profile/instrument-clef'
import type { WrittenPhrase } from '@/domain/notation/written-phrase-types'
import { heldViewport } from '@/notation/notation-layout-policy'
import { type StaffLayout } from '@/domain/notation/staff-layout'
import type { StaffLayoutInputs } from '@/notation/staff-fit-types'
import type { FitCandidate } from '@/session/session-runner'
import type { StaffFitPlanner } from './session/workspace-session-controller-seams'

/**
 * The written phrase of a session phrase, as the staff engraves it, in `clef`, the clef of
 * the instrument it is played with (my instrument's own, or treble for a built-in).
 */
// @spec-link [[module_session_display_fit]]
// @spec-link [[entity_my_instrument]]
export function writtenPhraseOf(
  phrase: Pick<FitCandidate, 'intent' | 'outcome'>,
  clef: InstrumentClef,
): WrittenPhrase {
  return transformToWrittenPhrase(notationInputFromOutcome(phrase.outcome, phrase.intent, clef))
}

/**
 * Whether `phrase` fits the `heldLayout` in the window's budget at `inputs`, with the
 * shared system-position size they carry, drawing nothing.
 */
// @spec-link [[module_session_display_fit]]
// @spec-link [[rule_session_layout_fixed_at_start]]
// @spec-link [[module_idle_pregeneration_queue]]
export function fitsHeldLayout(
  plan: StaffFitPlanner,
  phrase: WrittenPhrase,
  heldLayout: StaffLayout,
  inputs: StaffLayoutInputs,
): boolean {
  const viewport = heldViewport(inputs.viewport, heldLayout)
  return plan(phrase, inputs.containerWidthPx, viewport, inputs.systemPositionUnits).kind === 'fits'
}
