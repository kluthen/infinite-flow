/**
 * The parts on at a session's end, as the session history keeps them and a kept session stores
 * them: their shape, the check of their parts' list, and a reviewed phrase gathered as the
 * accompaniment arranger renders its parts from it. Pure: no clock, no storage, no browser API.
 */

import type { ARRANGER_VERSION } from '../domain/backing/accompaniment-arranger'
import {
  PART_VOICES,
  type ArrangerPhrase,
  type PartVoice,
} from '../domain/backing/accompaniment-part'
import { makeHarmonyCollection } from '../domain/harmony/collection'
import type { ReviewedPhrase } from './session-history'

/**
 * Which of the four accompaniment parts were on at a session's end, in `PART_VOICES` order, each
 * once (none when every part was off), with the version of the arranger whose rules render them.
 */
// @spec-link [[module_session_end_parts]]
export interface SessionAccompaniment {
  readonly arrangerVersion: typeof ARRANGER_VERSION
  readonly partsOn: readonly PartVoice[]
}

/**
 * Whether `parts` are accompaniment part voices, each once, in `PART_VOICES` order: what a
 * session's `partsOn` holds.
 */
// @spec-link [[module_session_end_parts]]
export function isPartsOnList(parts: readonly unknown[]): parts is readonly PartVoice[] {
  let next = 0
  for (const part of parts) {
    const index = PART_VOICES.findIndex((voice) => voice === part)
    if (index < next) return false
    next = index + 1
  }
  return true
}

/**
 * A phrase as the accompaniment arranger renders its parts from it: its shown timeline, its
 * harmony's events, the register and register window its request resolved, the scale of its
 * intent's tonal center and collection, and its result's seed. It reads only the phrase's outcome
 * and intent, so a reviewed phrase, a session's phrase and Idle's phrase 1 all fit. Pure.
 */
// @spec-link [[module_session_end_parts]]
// @spec-link [[module_accompaniment_part_playback]]
export function arrangerPhraseOf(
  phrase: Pick<ReviewedPhrase, 'outcome' | 'intent'>,
): ArrangerPhrase {
  const { outcome, intent } = phrase
  return {
    timeline: outcome.result.timeline,
    harmony: outcome.provenance.harmony.events,
    window: { register: outcome.request.register, range: outcome.request.registerWindow },
    scale: makeHarmonyCollection(intent.controls.tonalCenter, intent.controls.collection),
    seed: outcome.result.seed,
  }
}
