/**
 * The carry-in crosses the generation worker boundary inside the intent posted to the worker and
 * inside the resolved request the worker's outcome retains, and is re-validated on both sides
 * from untrusted structured-clone input, its carried chord's seventh included.
 */

import { describe, expect, it } from 'vitest'

import { GenerationRequestError } from '@/domain/generation/generation-request'
import { CarryInError, makeCarryIn, type CarryIn } from '@/domain/generation/carry-in/carry-in'
import { makeConcertPitch } from '@/domain/events/concert-pitch'
import { makeRegisterWindow } from '@/domain/profile/register-window'
import {
  parseGenerationWorkerInboundMessage,
  parseGenerationWorkerRequest,
} from '@/generation-worker/generation-worker-inbound'
import {
  GenerationWorkerProtocolError,
  parseGenerationOutcome,
  parseGenerationWorkerResponse,
  toGenerationReplyOutcome,
  toGenerationWorkerReply,
} from '@/generation-worker/generation-worker-protocol'
import { handleGenerationWorkerMessage } from '@/generation-worker/generation-worker-handler'
import {
  buildIntent,
  carryInAfter,
  generateSuccess,
  keyChangeIntent,
} from '../domain/generation/carry-in/carry-in-fixture'
import { SAMPLE_STEERING } from '../domain/generation/request-inputs-fixture'
import { seventhOf } from '../domain/harmony/seventh-chord-fixtures'

/** A real intent for phrase 2 of a session, carrying phrase 1's carry-in. */
function carryInIntent() {
  const firstIntent = buildIntent({ seed: 11 })
  const carryIn = carryInAfter(firstIntent, generateSuccess(firstIntent), 1)
  return buildIntent({ seed: 12, carryIn })
}

// @test-link [[module_generation_worker_protocol]]
// @test-link [[entity_phrase_carry_in]]
describe('generation worker protocol with a carry-in', () => {
  it('round-trips an intent carrying a carry-in', () => {
    const intent = carryInIntent()
    const parsed = parseGenerationWorkerRequest(
      structuredClone({ type: 'generate', id: 4, intent }),
    )
    expect(parsed.intent).toStrictEqual(intent)
    expect(parsed.intent.carryIn).toStrictEqual(intent.carryIn)
  })

  it('refuses a malformed carry-in on the posted intent', () => {
    const wire = structuredClone({ type: 'generate', id: 4, intent: carryInIntent() })
    const tampered = {
      ...wire,
      intent: { ...wire.intent, carryIn: { ...wire.intent.carryIn, tempo: 140 } },
    }
    expect(() => parseGenerationWorkerRequest(tampered)).toThrow(CarryInError)
  })

  it('refuses a carry-in the posted intent cannot receive', () => {
    const wire = structuredClone({ type: 'generate', id: 4, intent: carryInIntent() })
    const tampered = {
      ...wire,
      intent: {
        ...wire.intent,
        carryIn: {
          ...wire.intent.carryIn,
          registerWindow: { ...wire.intent.carryIn!.registerWindow, minMidi: 55, maxMidi: 67 },
        },
      },
    }
    expect(() => parseGenerationWorkerRequest(tampered)).toThrow(CarryInError)
  })

  it('round-trips the outcome whose retained request carries the carry-in', () => {
    const intent = carryInIntent()
    const response = handleGenerationWorkerMessage(
      structuredClone({ type: 'generate', id: 5, intent }),
    )
    expect(response.type).toBe('outcome')
    if (response.type !== 'outcome' || response.outcome.kind !== 'generation_success') return
    expect(response.outcome.request.carryIn).toStrictEqual(intent.carryIn)
    const reply = toGenerationWorkerReply(response)
    const parsed = parseGenerationWorkerResponse(structuredClone(reply))
    expect(parsed).toStrictEqual(reply)
  })

  it('refuses a retained request whose window is not the carried window', () => {
    const intent = carryInIntent()
    const response = handleGenerationWorkerMessage(
      structuredClone({ type: 'generate', id: 6, intent }),
    )
    if (response.type !== 'outcome' || response.outcome.kind !== 'generation_success')
      throw new Error('Expected a successful outcome.')
    const wire = structuredClone(toGenerationWorkerReply(response))
    if (wire.type !== 'outcome') throw new Error('Expected an outcome reply.')
    const request = wire.outcome.kind === 'generation_success' ? wire.outcome.request : undefined
    const tampered = {
      ...wire,
      outcome: {
        ...wire.outcome,
        request: {
          ...request,
          registerWindow: { kind: 'RegisterWindow', minMidi: 48, maxMidi: 60 },
        },
      },
    }
    expect(() => parseGenerationWorkerResponse(tampered)).toThrow(GenerationRequestError)
  })

  it('still refuses an unknown intent field next to the carry-in', () => {
    const wire = structuredClone({ type: 'generate', id: 4, intent: carryInIntent() })
    expect(() =>
      parseGenerationWorkerRequest({ ...wire, intent: { ...wire.intent, sessionId: 'x' } }),
    ).toThrow(GenerationWorkerProtocolError)
  })
})

// @test-link [[rule_key_change_drops_harmonic_carry_in]]
// @test-link [[module_generation_worker_protocol]]
describe('generation worker protocol with a carry-in whose harmony was dropped', () => {
  it('round-trips an intent whose carry-in has an explicit null harmony', () => {
    const intent = keyChangeIntent(12)
    expect(intent.carryIn?.finalHarmony).toBeNull()
    const parsed = parseGenerationWorkerRequest(
      structuredClone({ type: 'generate', id: 7, intent }),
    )
    expect(parsed.intent).toStrictEqual(intent)
  })

  it('refuses a posted carry-in whose harmony field is missing', () => {
    const wire = structuredClone({ type: 'generate', id: 7, intent: keyChangeIntent(12) })
    const carryIn: Record<string, unknown> = { ...wire.intent.carryIn }
    delete carryIn.finalHarmony
    expect(() =>
      parseGenerationWorkerRequest({ ...wire, intent: { ...wire.intent, carryIn } }),
    ).toThrow(CarryInError)
  })

  it('round-trips the outcome whose retained request carries the null harmony', () => {
    const intent = keyChangeIntent(12)
    const response = handleGenerationWorkerMessage(
      structuredClone({ type: 'generate', id: 8, intent }),
    )
    if (response.type !== 'outcome' || response.outcome.kind !== 'generation_success')
      throw new Error('Expected a successful outcome.')
    expect(response.outcome.request.carryIn).toStrictEqual(intent.carryIn)
    const reply = toGenerationWorkerReply(response)
    expect(parseGenerationWorkerResponse(structuredClone(reply))).toStrictEqual(reply)
  })
})

/** Phrase 1's carry-in (seed 11), its carried G (degree 5 of C major) as G7. */
function carriedG7(): CarryIn {
  const firstIntent = buildIntent({ seed: 11 })
  const carryIn = carryInAfter(firstIntent, generateSuccess(firstIntent), 1)
  return makeCarryIn({
    ...carryIn,
    finalHarmony: { ...carryIn.finalHarmony!, seventh: seventhOf(5) },
  })
}

/** A structured-clone copy of a value holding a carry-in, its carried seventh replaced. */
function withWireSeventh(value: unknown, seventh: unknown) {
  const copy = structuredClone(value) as { carryIn: { finalHarmony: Record<string, unknown> } }
  copy.carryIn.finalHarmony.seventh = seventh
  return copy
}

/** A fourth note that is not the seventh of the carried G's own degree: A over G, B and D. */
const WRONG_SEVENTH = { pitchClass: 9, quality: 'dominant-seventh' }

// @test-link [[entity_phrase_carry_in]]
// @test-link [[module_generation_worker_protocol]]
describe('generation worker protocol with a carried seventh chord', () => {
  // @test-link [[entity_phrase_carry_in]]
  // @test-link [[module_generation_worker_protocol]]
  it('round-trips a posted intent whose carried chord holds its seventh, unchanged', () => {
    const intent = buildIntent({ seed: 12, carryIn: carriedG7() })
    const parsed = parseGenerationWorkerRequest(
      structuredClone({ type: 'generate', id: 10, intent }),
    )
    expect(parsed.intent).toStrictEqual(intent)
    expect(parsed.intent.carryIn?.finalHarmony?.seventh).toStrictEqual(seventhOf(5))
  })

  // @test-link [[entity_phrase_carry_in]]
  // @test-link [[module_generation_worker_protocol]]
  it("round-trips the worker's outcome whose retained request holds the carried seventh", () => {
    const outcome = generateSuccess(buildIntent({ seed: 12, carryIn: carriedG7() }))
    expect(outcome.request.carryIn).toStrictEqual(carriedG7())
    const reply = toGenerationReplyOutcome(outcome)
    const parsed = parseGenerationOutcome(structuredClone(reply))
    expect(parsed).toStrictEqual(reply)
    if (parsed.kind !== 'generation_success') throw new Error('Expected a successful outcome.')
    expect(parsed.request.carryIn).toStrictEqual(carriedG7())
  })

  // @test-link [[entity_phrase_carry_in]]
  // @test-link [[module_generation_worker_protocol]]
  it('still refuses a seventh not of its own degree on both sides, with the reason', () => {
    const reason = /is not the seventh of the chord's own degree/u
    const intent = withWireSeventh(buildIntent({ seed: 12, carryIn: carriedG7() }), WRONG_SEVENTH)
    const message = { type: 'generate', id: 11, intent }
    expect(() => parseGenerationWorkerRequest(message)).toThrow(CarryInError)
    expect(() => parseGenerationWorkerRequest(message)).toThrow(reason)
    const outcome = structuredClone(
      toGenerationReplyOutcome(generateSuccess(buildIntent({ seed: 12, carryIn: carriedG7() }))),
    )
    if (outcome.kind !== 'generation_success') throw new Error('Expected a successful outcome.')
    const tampered = { ...outcome, request: withWireSeventh(outcome.request, WRONG_SEVENTH) }
    expect(() => parseGenerationOutcome(tampered)).toThrow(GenerationRequestError)
    expect(() => parseGenerationOutcome(tampered)).toThrow(reason)
  })
})

/** The posted message of a Middle phrase 1 receiving the doodle's join, with steering. */
function noPhraseMessage() {
  const carryIn = makeCarryIn({
    origin: 'none',
    lastPitch: {
      midi: makeConcertPitch(60),
      arrivingInterval: null,
      recovery: { kind: 'settled' },
    },
    registerWindow: makeRegisterWindow(54, 66),
    finalHarmony: null,
  })
  const plain = buildIntent({ seed: 13, label: 'doodle-join' })
  return {
    type: 'generate' as const,
    id: 9,
    intent: { ...plain, carryIn, steering: SAMPLE_STEERING },
  }
}

// @test-link [[module_generation_worker_protocol]]
// @test-link [[entity_phrase_carry_in]]
// @test-link [[rule_jam_phrase_one_joins_doodle]]
describe('generation worker protocol with a carry-in from no phrase', () => {
  it('round-trips an intent holding it beside a steering block', () => {
    const message = noPhraseMessage()
    const parsed = parseGenerationWorkerInboundMessage(structuredClone(message))

    expect(parsed).toStrictEqual(message)
    expect(JSON.stringify(parsed)).toBe(JSON.stringify(message))
  })

  it('refuses it without a steering block, as a CarryInError', () => {
    const wire = structuredClone(noPhraseMessage())
    const intent: Record<string, unknown> = { ...wire.intent }
    delete intent.steering

    expect(() => parseGenerationWorkerInboundMessage({ ...wire, intent })).toThrow(CarryInError)
    expect(() => parseGenerationWorkerInboundMessage({ ...wire, intent })).toThrow(
      /steering block/u,
    )
  })
})
