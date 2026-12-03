/**
 * A session phrase's parts as the arranger renders them, at the current arranger version: what
 * the session's phrase steps hand the audio transport when they queue the phrase. Synchronous and
 * pure, so the parts are rendered on the main thread at queue time. Kept apart from the session's
 * history so the arranger loads with the session controller, not at start-up.
 */

import { arrangeAccompaniment, ARRANGER_VERSION } from '../domain/backing/accompaniment-arranger'
import type { RenderedAccompaniment } from '../domain/backing/accompaniment-part'
import { arrangerPhraseOf } from './session-accompaniment'

/** Render every part of `phrase` with the arranger, now, at the current arranger version. */
// @spec-link [[module_accompaniment_part_playback]]
export function phrasePartsOf(
  phrase: Parameters<typeof arrangerPhraseOf>[0],
): RenderedAccompaniment {
  return arrangeAccompaniment(arrangerPhraseOf(phrase), { arrangerVersion: ARRANGER_VERSION })
}
