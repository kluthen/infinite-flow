/**
 * The generation worker's trimmed reply: `toGenerationWorkerReply` drops the rhythm candidate's and
 * the tension binding's identities from the provenance and every window's identities from the
 * diagnostics, keeps everything else, and `parseGenerationWorkerResponse` reads the reply back and
 * refuses the old shape.
 */

import { describe, expect, it } from 'vitest'

import { makeGenerationControls } from '@/domain/controls/generation-controls'
import { createGenerationIntent } from '@/domain/generation/generation-intent'
import { makeRequestId } from '@/domain/generation/generation-request'
import { generatePhrase } from '@/domain/generation/orchestration/generation-orchestrator'
import { makeSeed } from '@/domain/random/seed'
import type { GenerationOutcome } from '@/domain/generation/orchestration/orchestration-types'
import {
  GenerationWorkerProtocolError,
  parseGenerationOutcome,
  parseGenerationWorkerResponse,
  toGenerationWorkerReply,
  type GenerationWorkerResponse,
} from '@/generation-worker/generation-worker-protocol'

import { buildIntent } from './client-intents'

/** The window diagnostics keys the reply drops. */
const WINDOW_IDENTITY_KEYS = ['harmonyIdentity', 'rhythmIdentity', 'bindingIdentity'] as const

type SuccessOutcome = Extract<GenerationOutcome, { kind: 'generation_success' }>

/** A real, cheap-to-search success outcome whose selected window holds every identity. */
function successOutcome(): SuccessOutcome {
  const outcome = generatePhrase(buildIntent('reply-success', 3))
  if (outcome.kind !== 'generation_success') throw new Error('fixture outcome must succeed')
  return outcome
}

/** A real no_legal_rhythm_plan failure outcome: Quarter, Sparse, Active displacement. */
function rhythmFailureOutcome(): GenerationOutcome {
  const { controls, figureLevels, chordFamilies } = buildIntent('reply-failure', 2)
  const outcome = generatePhrase(
    createGenerationIntent({
      requestId: makeRequestId('reply-failure'),
      seed: makeSeed(2),
      controls: makeGenerationControls({ ...controls, syncopation: 'Active displacement' }),
      figureLevels,
      chordFamilies,
    }),
  )
  if (outcome.kind !== 'generation_failure') throw new Error('fixture outcome must fail')
  return outcome
}

/** A failure outcome carrying a real success's diagnostics, whose windows hold identities. */
function failureWithWindows(): GenerationOutcome {
  return { kind: 'generation_failure', code: 'no_legal_pitch_plan', ...diagnosticsOf() }
}

/** The diagnostics of a real success outcome, wrapped for spreading. */
function diagnosticsOf() {
  return { diagnostics: successOutcome().diagnostics }
}

/** The outcome response the worker runtime returns for `outcome`. */
function responseOf(outcome: GenerationOutcome, id = 1): GenerationWorkerResponse {
  return { type: 'outcome', id, outcome }
}

/** A plain JSON copy of `outcome` minus the five identity fields, built independently. */
function expectedReplyOutcome(outcome: GenerationOutcome): unknown {
  const copy = JSON.parse(JSON.stringify(outcome)) as {
    provenance?: { rhythm: Record<string, unknown>; tensionBinding: Record<string, unknown> }
    diagnostics: { windows: Record<string, unknown>[] }
  }
  if (copy.provenance !== undefined) {
    delete copy.provenance.rhythm.identity
    delete copy.provenance.tensionBinding.identity
  }
  for (const window of copy.diagnostics.windows)
    for (const key of WINDOW_IDENTITY_KEYS) delete window[key]
  return copy
}

/** The reply outcome of `outcome`, after the structured clone of the wire. */
function wireReplyOutcome(outcome: GenerationOutcome): Record<string, unknown> {
  const reply = structuredClone(toGenerationWorkerReply(responseOf(outcome)))
  if (reply.type !== 'outcome') throw new Error('expected an outcome reply')
  return reply.outcome as unknown as Record<string, unknown>
}

/** Assert the reply outcome holds none of the five identity fields. */
function expectNoIdentity(reply: Record<string, unknown>): void {
  const provenance = reply.provenance as Record<string, Record<string, unknown>> | undefined
  if (provenance !== undefined) {
    expect(Object.keys(provenance.rhythm!)).not.toContain('identity')
    expect(Object.keys(provenance.tensionBinding!)).not.toContain('identity')
  }
  const windows = (reply.diagnostics as { windows: Record<string, unknown>[] }).windows
  for (const window of windows)
    expect(Object.keys(window).filter((key) => key.endsWith('Identity'))).toEqual([])
}

// @test-link [[api_generation_worker_reply]]
describe('toGenerationWorkerReply: the reply drops the five identity fields', () => {
  // @test-link [[api_generation_worker_reply]]
  it('holds no rhythm, binding or window identity for a real success', () => {
    const outcome = successOutcome()
    expect(outcome.provenance.rhythm.identity.length).toBeGreaterThan(0)
    expect(outcome.diagnostics.windows.some((window) => window.rhythmIdentity !== undefined)).toBe(
      true,
    )

    expectNoIdentity(wireReplyOutcome(outcome))
  })

  // @test-link [[api_generation_worker_reply]]
  it('holds no window identity for a real failure and for a failure with searched windows', () => {
    for (const outcome of [rhythmFailureOutcome(), failureWithWindows()])
      expectNoIdentity(wireReplyOutcome(outcome))
    expect(
      failureWithWindows().diagnostics.windows.some(
        (window) => window.harmonyIdentity !== undefined,
      ),
    ).toBe(true)
  })

  // @test-link [[api_generation_worker_reply]]
  it("keeps the harmony's identity and the rhythm's bars equal to the domain outcome's", () => {
    const outcome = successOutcome()
    const reply = wireReplyOutcome(outcome) as unknown as SuccessOutcome

    expect(reply.provenance.harmony).toStrictEqual(
      JSON.parse(JSON.stringify(outcome.provenance.harmony)),
    )
    expect(reply.provenance.harmony.identity).toBe(outcome.provenance.harmony.identity)
    expect(reply.provenance.rhythm.bars).toEqual(outcome.provenance.rhythm.bars)
  })

  // @test-link [[api_generation_worker_reply]]
  it('keeps everything else of the domain outcome, in the same key order', () => {
    for (const outcome of [successOutcome(), rhythmFailureOutcome(), failureWithWindows()]) {
      const reply = wireReplyOutcome(outcome)
      expect(JSON.stringify(reply)).toBe(JSON.stringify(expectedReplyOutcome(outcome)))
    }
  })

  // @test-link [[api_generation_worker_reply]]
  it('passes a crash through unchanged and never mutates its input', () => {
    const crash: GenerationWorkerResponse = { type: 'crash', id: 4, name: 'Error', message: 'x' }
    expect(toGenerationWorkerReply(crash)).toStrictEqual(crash)

    const response = responseOf(successOutcome(), 5)
    const before = JSON.stringify(response)
    const thawed = structuredClone(response)
    toGenerationWorkerReply(response)
    toGenerationWorkerReply(thawed)
    expect(JSON.stringify(response)).toBe(before)
    expect(JSON.stringify(thawed)).toBe(before)
  })
})

// @test-link [[api_generation_worker_reply]]
describe('parseGenerationWorkerResponse: the reply shape', () => {
  // @test-link [[api_generation_worker_reply]]
  it('round-trips a reply of a success and of a failure to an equal value', () => {
    for (const outcome of [successOutcome(), rhythmFailureOutcome(), failureWithWindows()]) {
      const reply = toGenerationWorkerReply(responseOf(outcome, 6))
      expect(parseGenerationWorkerResponse(structuredClone(reply))).toStrictEqual(reply)
    }
  })

  // @test-link [[api_generation_worker_reply]]
  it('refuses the full domain outcome, the old shape', () => {
    for (const outcome of [successOutcome(), failureWithWindows()]) {
      expect(() => parseGenerationWorkerResponse(structuredClone(responseOf(outcome)))).toThrow(
        GenerationWorkerProtocolError,
      )
      expect(() => parseGenerationOutcome(structuredClone(outcome))).toThrow(
        GenerationWorkerProtocolError,
      )
    }
  })

  // @test-link [[api_generation_worker_reply]]
  it('refuses each old-shape identity field on its own', () => {
    const reply = wireReplyOutcome(successOutcome())
    const provenance = reply.provenance as Record<string, Record<string, unknown>>
    const diagnostics = reply.diagnostics as { windows: Record<string, unknown>[] }
    const withProvenance = (field: 'rhythm' | 'tensionBinding') => ({
      ...reply,
      provenance: { ...provenance, [field]: { ...provenance[field], identity: 'x' } },
    })
    const withWindowKey = (key: string) => ({
      ...reply,
      diagnostics: {
        ...diagnostics,
        windows: diagnostics.windows.map((window) => ({ ...window, [key]: 'x' })),
      },
    })
    const tampered = [
      withProvenance('rhythm'),
      withProvenance('tensionBinding'),
      ...WINDOW_IDENTITY_KEYS.map(withWindowKey),
    ]
    for (const outcome of tampered) {
      expect(() => parseGenerationOutcome(outcome)).toThrow(GenerationWorkerProtocolError)
      expect(() => parseGenerationWorkerResponse({ type: 'outcome', id: 7, outcome })).toThrow(
        GenerationWorkerProtocolError,
      )
    }
  })

  // @test-link [[api_generation_worker_reply]]
  it("refuses a window that is not a plain record and a rhythm whose bars aren't an array", () => {
    const reply = wireReplyOutcome(successOutcome())
    const provenance = reply.provenance as Record<string, Record<string, unknown>>
    const diagnostics = reply.diagnostics as { windows: unknown[] }
    const tampered = [
      { ...reply, diagnostics: { ...diagnostics, windows: [...diagnostics.windows, 'window'] } },
      { ...reply, diagnostics: { ...diagnostics, windows: [null] } },
      { ...reply, provenance: { ...provenance, rhythm: { ...provenance.rhythm, bars: {} } } },
    ]
    for (const outcome of tampered)
      expect(() => parseGenerationOutcome(outcome)).toThrow(GenerationWorkerProtocolError)
  })
})
