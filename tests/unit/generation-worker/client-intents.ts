/**
 * Real, cheap-to-search generation intents for the generation worker client's tests, told apart
 * by their request id and seed.
 */

import { OFF_CHORD_FAMILIES } from '@/domain/chords/chord-families'
import {
  makeGenerationControls,
  type GenerationControls,
} from '@/domain/controls/generation-controls'
import {
  createGenerationIntent,
  type GenerationIntent,
} from '@/domain/generation/generation-intent'
import { makeRequestId } from '@/domain/generation/generation-request'
import { generatePhrase } from '@/domain/generation/orchestration/generation-orchestrator'
import type { GenerationReplyOutcome } from '@/domain/generation/orchestration/orchestration-types'
import { toGenerationReplyOutcome } from '@/generation-worker/generation-worker-protocol'
import { makeSeed } from '@/domain/random/seed'
import { NEUTRAL_FIGURE_LEVELS } from '@/domain/figures/figure-levels'
import type { RequestRhythmLock } from '@/domain/generation/request-rhythm-lock'
import type { SteeringBlock } from '@/domain/generation/steering-block'

const CHEAP_CONTROLS: GenerationControls = makeGenerationControls({
  tempo: 90,
  tonalCenter: 'C',
  collection: 'Major',
  harmonicMotion: 'Gentle diatonic',
  tension: 'Settled',
  noteDensity: 'Quarter',
  rhythmicVariety: 'Strict',
  syncopation: 'Straight',
  silenceDensity: 'Sparse',
  contour: 'Arch',
  register: 'Middle',
  leapiness: 'Shaped',
  arpeggioChaos: 'Predictable',
  instrumentProfileId: 'c-keyboard',
})

/**
 * Build one real cheap-to-search GenerationIntent, distinguished by requestId/seed,
 * holding the given rhythm lock group and steering block, if any.
 */
export function buildIntent(
  requestId: string,
  seed: number,
  groups: { readonly rhythmLock?: RequestRhythmLock; readonly steering?: SteeringBlock } = {},
): GenerationIntent {
  return createGenerationIntent({
    requestId: makeRequestId(requestId),
    seed: makeSeed(seed),
    controls: CHEAP_CONTROLS,
    figureLevels: NEUTRAL_FIGURE_LEVELS,
    chordFamilies: OFF_CHORD_FAMILIES,
    ...groups,
  })
}

/** The outcome the client resolves with for `intent`: its direct generation, trimmed as the reply. */
export function expectedReply(intent: GenerationIntent): GenerationReplyOutcome {
  return toGenerationReplyOutcome(generatePhrase(intent))
}
