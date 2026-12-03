import { describe, expect, it } from 'vitest'

import {
  CHORD_FAMILY_LEVEL_IDS,
  OFF_CHORD_FAMILIES,
  type ChordFamilies,
} from '@/domain/chords/chord-families'
import { makeGenerationControls } from '@/domain/controls/generation-controls'
import { createGenerationIntent } from '@/domain/generation/generation-intent'
import { GenerationRequestError, makeRequestId } from '@/domain/generation/generation-request'
import { generatePhrase } from '@/domain/generation/orchestration/generation-orchestrator'
import { makeSeed } from '@/domain/random/seed'
import {
  parseGenerationWorkerInboundMessage,
  parseGenerationWorkerPrewarm,
  parseGenerationWorkerRequest,
} from '@/generation-worker/generation-worker-inbound'
import {
  GenerationWorkerProtocolError,
  parseGenerationWorkerResponse,
  toGenerationWorkerReply,
} from '@/generation-worker/generation-worker-protocol'
import type { GenerationOutcome } from '@/domain/generation/orchestration/orchestration-types'
import { NEUTRAL_FIGURE_LEVELS } from '@/domain/figures/figure-levels'
import type { RequestRhythmLock } from '@/domain/generation/request-rhythm-lock'
import type { SteeringBlock } from '@/domain/generation/steering-block'
import { SAMPLE_RHYTHM_LOCK, SAMPLE_STEERING } from '../domain/generation/request-inputs-fixture'
import { lockedBarsOf, lockOn } from '../domain/rhythm/rhythm-lock-fixture'

/** One real GenerationWorkerRequest wire envelope, exactly as the session posts it. */
function requestFixture() {
  const intent = createGenerationIntent({
    requestId: makeRequestId('protocol-request-fixture'),
    seed: makeSeed(1),
    controls: makeGenerationControls({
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
      instrumentProfileId: 'bb-tenor',
    }),
    figureLevels: NEUTRAL_FIGURE_LEVELS,
    chordFamilies: OFF_CHORD_FAMILIES,
  })
  return structuredClone({ type: 'generate', id: 1, intent })
}

/** One real, cheap-to-search success outcome, exactly as the worker handler produces it. */
function successOutcome(rhythmLock?: RequestRhythmLock) {
  const intent = createGenerationIntent({
    requestId: makeRequestId('protocol-round-trip'),
    seed: makeSeed(1),
    controls: makeGenerationControls({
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
    }),
    figureLevels: NEUTRAL_FIGURE_LEVELS,
    chordFamilies: OFF_CHORD_FAMILIES,
    ...(rhythmLock === undefined ? {} : { rhythmLock }),
  })
  const outcome = generatePhrase(intent)
  if (outcome.kind !== 'generation_success') throw new Error('fixture outcome must succeed')
  return outcome
}

/** The structured clone of the reply the worker posts for `outcome`, as the page receives it. */
function wireReply(
  id: number,
  outcome: Extract<GenerationOutcome, { kind: 'generation_success' }>,
) {
  const reply = toGenerationWorkerReply({ type: 'outcome', id, outcome })
  if (reply.type !== 'outcome' || reply.outcome.kind !== 'generation_success')
    throw new Error('expected a success reply')
  return structuredClone({ ...reply, outcome: reply.outcome })
}

// @test-link [[module_generation_worker_protocol]]
describe('parseGenerationWorkerResponse: retained request round trip', () => {
  it('re-parses a structured-cloned success outcome whose request keeps its kind tags', () => {
    const outcome = successOutcome()
    expect(outcome.request.activeConcertRange.kind).toBe('ActiveConcertRange')
    expect(outcome.request.registerWindow.kind).toBe('RegisterWindow')

    const wire = wireReply(7, outcome)
    const parsed = parseGenerationWorkerResponse(wire)

    expect(parsed.type).toBe('outcome')
    if (parsed.type !== 'outcome' || parsed.outcome.kind !== 'generation_success') return
    expect(parsed.outcome.request).toStrictEqual(outcome.request)
  })

  it('rejects a wire outcome whose retained request carries a wrong kind tag', () => {
    const wire = wireReply(8, successOutcome())
    const tampered = {
      ...wire,
      outcome: {
        ...wire.outcome,
        request: {
          ...wire.outcome.request,
          registerWindow: { ...wire.outcome.request.registerWindow, kind: 'ActiveConcertRange' },
        },
      },
    }

    expect(() => parseGenerationWorkerResponse(tampered)).toThrow(GenerationRequestError)
  })
})

// @test-link [[module_generation_worker_protocol]]
// @test-link [[service_workspace_session_runner_factory]]
describe('parseGenerationWorkerRequest: writtenTonalCenter is required, valid, and untampered', () => {
  it('parses a valid, structured-cloned request', () => {
    const wire = requestFixture()
    const parsed = parseGenerationWorkerRequest(wire)
    expect(parsed.intent.writtenTonalCenter).toBe('C')
    expect(parsed.intent.controls.tonalCenter).toBe('A#')
  })

  it('rejects a request missing writtenTonalCenter entirely', () => {
    const wire = requestFixture()
    const intentWithoutWrittenTonalCenter: Record<string, unknown> = { ...wire.intent }
    delete intentWithoutWrittenTonalCenter.writtenTonalCenter
    const tampered = { ...wire, intent: intentWithoutWrittenTonalCenter }

    expect(() => parseGenerationWorkerRequest(tampered)).toThrow(GenerationWorkerProtocolError)
  })

  it('rejects a request with an invalid writtenTonalCenter value', () => {
    const wire = requestFixture()
    const tampered = { ...wire, intent: { ...wire.intent, writtenTonalCenter: 'H' } }

    expect(() => parseGenerationWorkerRequest(tampered)).toThrow(GenerationWorkerProtocolError)
  })

  it('rejects a request whose written and concert tonal centers were tampered out of sync', () => {
    const wire = requestFixture()
    const tampered = {
      ...wire,
      intent: {
        ...wire.intent,
        controls: { ...wire.intent.controls, tonalCenter: 'D' },
      },
    }

    expect(() => parseGenerationWorkerRequest(tampered)).toThrow(GenerationWorkerProtocolError)
  })
})

// @test-link [[module_generation_worker_protocol]]
describe('parseGenerationWorkerPrewarm and parseGenerationWorkerInboundMessage', () => {
  it('round-trips a structured-cloned prewarm message to an equal value', () => {
    const { intent } = requestFixture()
    const wire = structuredClone({ type: 'prewarm', intent })

    expect(parseGenerationWorkerPrewarm(wire)).toEqual(wire)
    expect(parseGenerationWorkerInboundMessage(wire)).toEqual(wire)
  })

  it('dispatches a generate message to the request parser', () => {
    const wire = requestFixture()

    expect(parseGenerationWorkerInboundMessage(wire)).toEqual(parseGenerationWorkerRequest(wire))
  })

  it('rejects a prewarm with an id, a missing or tampered intent, or a wrong type', () => {
    const { intent } = requestFixture()
    const tamperedIntent = { ...intent, controls: { ...intent.controls, tonalCenter: 'D' } }

    for (const wire of [
      { type: 'prewarm', id: 1, intent },
      { type: 'prewarm' },
      { type: 'prewarm', intent: tamperedIntent },
      { type: 'generate', intent },
    ]) {
      expect(() => parseGenerationWorkerPrewarm(wire)).toThrow(GenerationWorkerProtocolError)
    }
  })

  it('rejects an inbound message of unknown type or shape', () => {
    const { intent } = requestFixture()

    for (const wire of [{ type: 'warm', intent }, null, [], 'prewarm']) {
      expect(() => parseGenerationWorkerInboundMessage(wire)).toThrow(GenerationWorkerProtocolError)
    }
  })
})

/** The v3.2 groups a wire intent may hold. */
interface RequestGroups {
  readonly rhythmLock?: RequestRhythmLock
  readonly steering?: SteeringBlock
}

/** A structured clone of a real intent holding the given groups, as the worker receives it. */
function groupIntent(groups: RequestGroups): Record<string, unknown> {
  const { intent } = requestFixture()
  const built = createGenerationIntent({
    requestId: makeRequestId('protocol-groups'),
    seed: makeSeed(5),
    controls: makeGenerationControls({
      ...intent.controls,
      tonalCenter: intent.writtenTonalCenter,
    }),
    figureLevels: NEUTRAL_FIGURE_LEVELS,
    chordFamilies: OFF_CHORD_FAMILIES,
    ...groups,
  })
  return structuredClone(built) as unknown as Record<string, unknown>
}

/** The wire intent holding both groups, with one group's record changed by the test. */
function tamperedIntent(
  field: 'rhythmLock' | 'steering',
  change: (group: Record<string, unknown>) => void,
): Record<string, unknown> {
  const intent = groupIntent({ rhythmLock: SAMPLE_RHYTHM_LOCK, steering: SAMPLE_STEERING })
  change(intent[field] as Record<string, unknown>)
  return intent
}

const GROUP_CASES: readonly (readonly [string, RequestGroups])[] = [
  ['the rhythm lock group', { rhythmLock: SAMPLE_RHYTHM_LOCK }],
  ['the steering block', { steering: SAMPLE_STEERING }],
  ['both groups', { rhythmLock: SAMPLE_RHYTHM_LOCK, steering: SAMPLE_STEERING }],
]

// @test-link [[entity_request_rhythm_lock]]
// @test-link [[entity_steering_block]]
describe('parseGenerationWorkerInboundMessage: the rhythm lock group and the steering block', () => {
  // @test-link [[entity_request_rhythm_lock]]
  // @test-link [[entity_steering_block]]
  it.each(GROUP_CASES)('round-trips a generate request holding %s unchanged', (_name, groups) => {
    const intent = groupIntent(groups)
    const parsed = parseGenerationWorkerInboundMessage(
      structuredClone({ type: 'generate', id: 4, intent }),
    )

    expect(parsed).toEqual({ type: 'generate', id: 4, intent })
    expect(parsed.intent.rhythmLock).toStrictEqual(groups.rhythmLock)
    expect(parsed.intent.steering).toStrictEqual(groups.steering)
    expect(Object.isFrozen(parsed.intent.rhythmLock ?? parsed.intent.steering)).toBe(true)
  })

  // @test-link [[entity_request_rhythm_lock]]
  // @test-link [[entity_steering_block]]
  it.each(GROUP_CASES)('round-trips a prewarm holding %s unchanged', (_name, groups) => {
    const intent = groupIntent(groups)
    const parsed = parseGenerationWorkerInboundMessage(structuredClone({ type: 'prewarm', intent }))

    expect(parsed).toEqual({ type: 'prewarm', intent })
    expect(JSON.stringify(parsed.intent)).toBe(JSON.stringify(intent))
  })

  // @test-link [[entity_request_rhythm_lock]]
  it('refuses an unknown lock state or change kind with the typed protocol error', () => {
    const tampered = [
      tamperedIntent('rhythmLock', (lock) => (lock['state'] = { kind: 'off' })),
      tamperedIntent('rhythmLock', (lock) => (lock['allowedChanges'] = ['swing'])),
    ]
    for (const intent of tampered) {
      expect(() =>
        parseGenerationWorkerInboundMessage({ type: 'generate', id: 5, intent }),
      ).toThrow(GenerationWorkerProtocolError)
      expect(() => parseGenerationWorkerInboundMessage({ type: 'prewarm', intent })).toThrow(
        /intent\.rhythmLock/u,
      )
    }
  })

  // @test-link [[entity_steering_block]]
  it('refuses an unknown band, move direction or size, or strength with the typed protocol error', () => {
    const tampered = [
      tamperedIntent('steering', (block) => {
        block['targetRhythm'] = { ...(block['targetRhythm'] as object), band: 'far' }
      }),
      tamperedIntent('steering', (block) => (block['moves'] = [{ direction: 'sideways' }])),
      tamperedIntent('steering', (block) => (block['moves'] = [{ direction: 'up', size: 'jump' }])),
      tamperedIntent('steering', (block) => (block['strength'] = 'all')),
    ]
    for (const intent of tampered) {
      expect(() =>
        parseGenerationWorkerInboundMessage({ type: 'generate', id: 6, intent }),
      ).toThrow(GenerationWorkerProtocolError)
      expect(() => parseGenerationWorkerInboundMessage({ type: 'prewarm', intent })).toThrow(
        /intent\.steering/u,
      )
    }
  })

  // @test-link [[entity_request_rhythm_lock]]
  // @test-link [[entity_steering_block]]
  it('still refuses an extra field inside a group and an extra intent field', () => {
    const tampered = [
      tamperedIntent('rhythmLock', (lock) => (lock['tempo'] = 120)),
      tamperedIntent('steering', (block) => (block['doodle'] = [])),
      tamperedIntent('steering', (block) => {
        block['moves'] = [{ direction: 'same', size: 'step' }]
      }),
      { ...groupIntent({ steering: SAMPLE_STEERING }), drift: 0.5 },
    ]
    for (const intent of tampered) {
      expect(() =>
        parseGenerationWorkerInboundMessage({ type: 'generate', id: 7, intent }),
      ).toThrow(GenerationWorkerProtocolError)
    }
  })

  // @test-link [[entity_request_rhythm_lock]]
  it('refuses a group key holding nothing, never reading it as an absent group', () => {
    const intent = { ...groupIntent({}), rhythmLock: undefined }

    expect(() => parseGenerationWorkerInboundMessage({ type: 'generate', id: 8, intent })).toThrow(
      GenerationWorkerProtocolError,
    )
  })
})

/** A success under locked bars, its provenance carrying the lock's outcome. */
function lockedSuccessOutcome() {
  return successOutcome(lockOn(lockedBarsOf(successOutcome().provenance.rhythm)))
}

// @test-link [[module_generation_worker_protocol]]
// @test-link [[module_rhythm_lock_order]]
describe("parseGenerationWorkerResponse: the rhythm lock's outcome in the provenance", () => {
  it('keeps the outcome of a phrase generated under locked bars', () => {
    const outcome = lockedSuccessOutcome()
    expect(outcome.provenance.rhythmLockOutcome).toBe('locked_bars')
    const parsed = parseGenerationWorkerResponse(wireReply(9, outcome))
    if (parsed.type !== 'outcome' || parsed.outcome.kind !== 'generation_success')
      throw new Error('expected a success')
    expect(parsed.outcome.provenance.rhythmLockOutcome).toBe('locked_bars')
  })

  it('refuses an unknown outcome with the typed protocol error', () => {
    const wire = wireReply(10, lockedSuccessOutcome())
    const tampered = {
      ...wire,
      outcome: {
        ...wire.outcome,
        provenance: { ...wire.outcome.provenance, rhythmLockOutcome: 'bent' },
      },
    }
    expect(() => parseGenerationWorkerResponse(tampered)).toThrow(GenerationWorkerProtocolError)
  })
})

/** A locked phrase's wire outcome with its provenance's lock fields replaced. */
function withLockFields(id: number, fields: Record<string, unknown>) {
  const wire = wireReply(id, lockedSuccessOutcome())
  return {
    ...wire,
    outcome: { ...wire.outcome, provenance: { ...wire.outcome.provenance, ...fields } },
  }
}

// @test-link [[module_generation_worker_protocol]]
// @test-link [[module_rhythm_change_draw]]
describe("parseGenerationWorkerResponse: the rhythm change's record in the provenance", () => {
  it('keeps a made change and a change with no candidate', () => {
    for (const fields of [
      { rhythmLockOutcome: 'rhythm_change', rhythmChange: 'split_note' },
      { rhythmLockOutcome: 'locked_bars', rhythmChange: 'no_change_available' },
      { rhythmLockOutcome: 'forced_bend', rhythmChange: 'no_change_available' },
    ]) {
      const parsed = parseGenerationWorkerResponse(withLockFields(11, fields))
      if (parsed.type !== 'outcome' || parsed.outcome.kind !== 'generation_success')
        throw new Error('expected a success')
      expect(parsed.outcome.provenance.rhythmLockOutcome).toBe(fields.rhythmLockOutcome)
      expect(parsed.outcome.provenance.rhythmChange).toBe(fields.rhythmChange)
    }
  })

  it('refuses an unknown record or outcome with the typed protocol error', () => {
    for (const fields of [
      { rhythmLockOutcome: 'rhythm_change', rhythmChange: 'swap_bars' },
      { rhythmLockOutcome: 'rhythm_change', rhythmChange: 3 },
      { rhythmLockOutcome: 'changed', rhythmChange: 'split_note' },
    ])
      expect(() => parseGenerationWorkerResponse(withLockFields(12, fields))).toThrow(
        GenerationWorkerProtocolError,
      )
  })
})

/** A structured clone of a real intent at the given Seventh chords level. */
function chordFamiliesIntent(chordFamilies: ChordFamilies): Record<string, unknown> {
  const { intent } = requestFixture()
  const built = createGenerationIntent({
    requestId: makeRequestId('protocol-chord-families'),
    seed: makeSeed(6),
    controls: makeGenerationControls({
      ...intent.controls,
      tonalCenter: intent.writtenTonalCenter,
    }),
    figureLevels: NEUTRAL_FIGURE_LEVELS,
    chordFamilies,
    rhythmLock: SAMPLE_RHYTHM_LOCK,
  })
  return structuredClone(built) as unknown as Record<string, unknown>
}

/** The wire intent at Off with its Seventh chords level replaced, or removed for REMOVED. */
function wireIntentWithChordFamilies(chordFamilies: unknown): Record<string, unknown> {
  const { chordFamilies: atOff, ...rest } = chordFamiliesIntent(OFF_CHORD_FAMILIES)
  void atOff
  return chordFamilies === REMOVED ? rest : { ...rest, chordFamilies }
}

/** Marks the Seventh chords level as absent from the wire intent. */
const REMOVED = Symbol('removed')

const REFUSED_CHORD_FAMILIES: readonly (readonly [string, unknown, RegExp])[] = [
  ['a missing level', REMOVED, /intent\.chordFamilies is missing/u],
  ['an unknown family', { 'ninth-chords': 'off' }, /intent\.chordFamilies is invalid/u],
  ['an unknown level', { 'seventh-chords': 'often' }, /intent\.chordFamilies is invalid/u],
  [
    'an extra field',
    { 'seventh-chords': 'off', level: 'off' },
    /intent\.chordFamilies is invalid.*unknown family "level"/u,
  ],
  ['a level that is not an object', 'off', /intent\.chordFamilies is invalid/u],
]

// @test-link [[module_generation_worker_protocol]]
// @test-link [[rule_seventh_chord_draws_reproducible]]
describe('parseGenerationWorkerInboundMessage: the Seventh chords level', () => {
  it.each(CHORD_FAMILY_LEVEL_IDS)(
    'round-trips an intent at %s through a generate request and a prewarm unchanged',
    (level) => {
      const intent = chordFamiliesIntent({ 'seventh-chords': level })
      const request = parseGenerationWorkerInboundMessage(
        structuredClone({ type: 'generate', id: 13, intent }),
      )
      const prewarm = parseGenerationWorkerInboundMessage(
        structuredClone({ type: 'prewarm', intent }),
      )

      expect(request).toEqual({ type: 'generate', id: 13, intent })
      expect(prewarm).toEqual({ type: 'prewarm', intent })
      for (const parsed of [request, prewarm]) {
        expect(parsed.intent.chordFamilies).toStrictEqual({ 'seventh-chords': level })
        expect(JSON.stringify(parsed.intent)).toBe(JSON.stringify(intent))
      }
    },
  )

  it.each(REFUSED_CHORD_FAMILIES)(
    'refuses an intent with %s in a generate request and a prewarm',
    (_name, chordFamilies, cause) => {
      const intent = wireIntentWithChordFamilies(chordFamilies)
      for (const wire of [
        { type: 'generate', id: 14, intent },
        { type: 'prewarm', intent },
      ]) {
        expect(() => parseGenerationWorkerInboundMessage(wire)).toThrow(
          GenerationWorkerProtocolError,
        )
        expect(() => parseGenerationWorkerInboundMessage(wire)).toThrow(cause)
      }
    },
  )
})
