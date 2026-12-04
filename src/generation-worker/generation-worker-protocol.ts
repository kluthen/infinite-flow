/**
 * The typed wire protocol between the workspace session and its one long-lived generation worker:
 * one request/response envelope shape plus hand-written boundary parsers. `structuredClone` (the
 * postMessage transport) strips branding and freezing but preserves plain-object/array shape, so
 * every field re-validated here goes back through the same domain constructors/parsers the
 * orchestrator itself uses wherever one exists, and a minimal structural check where none does
 * (GenerationProvenance and GenerationDiagnostics have no existing boundary parser because nothing
 * upstream ever accepted them as untrusted input before this worker boundary existed). This module
 * holds the message types, the shared field checks and the response side, which the main thread
 * parses; the worker-bound side, which rebuilds intents and their carry-in, lives in
 * generation-worker-inbound.ts so the main thread's start-up code never loads the carry-in checks.
 */

import { deepFreeze } from '../domain/events/deep-freeze'
import type { GenerationIntent } from '../domain/generation/generation-intent'
import { parseGenerationRequestTakingSeventh } from '../domain/generation/generation-request'
import { RHYTHM_CHANGE_KINDS } from '../domain/generation/request-rhythm-lock'
import { makeGenerationResult } from '../domain/generation/generation-result'
import { parseConcertEventTimeline } from '../domain/events/timeline-parser'
import { isObjectRecord, unknownKeyOf } from '../domain/validation/record-shape'
import type {
  GenerationFailureCode,
  GenerationOutcome,
  GenerationReplyOutcome,
  ReplyGenerationDiagnostics,
  ReplyGenerationProvenance,
} from '../domain/generation/orchestration/orchestration-types'

/** Typed failure for a malformed generation-worker protocol envelope on either side of the wire. */
// @spec-link [[module_generation_worker_protocol]]
export class GenerationWorkerProtocolError extends Error {
  readonly kind = 'GenerationWorkerProtocolError' as const

  constructor(message: string) {
    super(message)
    this.name = 'GenerationWorkerProtocolError'
  }
}

/** One correlated request posted from the session to the worker: run generation for one intent. */
// @spec-link [[module_generation_worker_protocol]]
export interface GenerationWorkerRequest {
  readonly type: 'generate'
  readonly id: number
  readonly intent: GenerationIntent
}

/**
 * One uncorrelated prewarm message posted from the session to the worker: build this intent's
 * rhythm domain into the memo in the background. It carries no id and is never answered.
 */
// @spec-link [[module_generation_worker_protocol]]
export interface GenerationWorkerPrewarm {
  readonly type: 'prewarm'
  readonly intent: GenerationIntent
}

/** Every worker-bound message: a correlated generate request or an unanswered prewarm. */
// @spec-link [[module_generation_worker_protocol]]
export type GenerationWorkerInboundMessage = GenerationWorkerRequest | GenerationWorkerPrewarm

/**
 * One correlated response inside the worker, holding the full domain outcome: what the worker's
 * handler and runtime return and the replay report reads.
 */
// @spec-link [[module_generation_worker_protocol]]
export type GenerationWorkerResponse =
  | { readonly type: 'outcome'; readonly id: number; readonly outcome: GenerationOutcome }
  | { readonly type: 'crash'; readonly id: number; readonly name: string; readonly message: string }

/**
 * One correlated reply posted from the worker back to the session: a response whose outcome no
 * longer holds the long candidate identities.
 */
// @spec-link [[api_generation_worker_reply]]
export type GenerationWorkerReply =
  | { readonly type: 'outcome'; readonly id: number; readonly outcome: GenerationReplyOutcome }
  | { readonly type: 'crash'; readonly id: number; readonly name: string; readonly message: string }

/** The window diagnostics keys the reply drops. */
const WINDOW_IDENTITY_KEYS = ['harmonyIdentity', 'rhythmIdentity', 'bindingIdentity'] as const

/** A copy of `record` without the `dropped` keys, the others in their own order. */
function withoutKeys<T extends object, K extends keyof T>(
  record: T,
  dropped: readonly K[],
): Omit<T, K> {
  const copy: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record))
    if (!(dropped as readonly PropertyKey[]).includes(key)) copy[key] = value
  return copy as Omit<T, K>
}

/** The diagnostics of a reply: every window without its harmony, rhythm and binding identities. */
function toReplyDiagnostics(
  diagnostics: GenerationOutcome['diagnostics'],
): ReplyGenerationDiagnostics {
  return {
    ...diagnostics,
    windows: diagnostics.windows.map((window) => withoutKeys(window, WINDOW_IDENTITY_KEYS)),
  }
}

/**
 * The outcome of a reply: the domain outcome without the rhythm candidate's and the tension
 * binding's identities in its provenance, and without any window's identities in its diagnostics.
 * Builds new objects and never mutates `outcome`.
 */
// @spec-link [[api_generation_worker_reply]]
export function toGenerationReplyOutcome(outcome: GenerationOutcome): GenerationReplyOutcome {
  const diagnostics = toReplyDiagnostics(outcome.diagnostics)
  if (outcome.kind === 'generation_failure') return { ...outcome, diagnostics }
  const provenance: ReplyGenerationProvenance = {
    ...outcome.provenance,
    rhythm: withoutKeys(outcome.provenance.rhythm, ['identity']),
    tensionBinding: withoutKeys(outcome.provenance.tensionBinding, ['identity']),
  }
  return { ...outcome, provenance, diagnostics }
}

/**
 * The reply the worker posts for `response`: an outcome response with its outcome trimmed by
 * `toGenerationReplyOutcome`, a crash unchanged. Never mutates `response`.
 */
// @spec-link [[api_generation_worker_reply]]
export function toGenerationWorkerReply(response: GenerationWorkerResponse): GenerationWorkerReply {
  if (response.type === 'crash') return response
  return { ...response, outcome: toGenerationReplyOutcome(response.outcome) }
}

const GENERATION_FAILURE_CODES: readonly GenerationFailureCode[] = [
  'no_legal_harmony_plan',
  'no_legal_rhythm_plan',
  'no_legal_pitch_plan',
  'no_eligible_register_window',
  'search_limit_exceeded',
  'result_validation_failed',
]

/** Narrow an unknown value to a plain, non-null, non-array object record. */
// @spec-link [[module_generation_worker_protocol]]
export function asPlainRecord(input: unknown, context: string): Record<string, unknown> {
  if (!isObjectRecord(input)) {
    throw new GenerationWorkerProtocolError(
      `${context} must be a plain object, got ${typeof input}.`,
    )
  }
  return input
}

/** Reject any record key outside the given allowed set, never silently ignoring extras. */
// @spec-link [[module_generation_worker_protocol]]
export function requireAllowedKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  context: string,
): void {
  const unknownKey = unknownKeyOf(record, allowed)
  if (unknownKey !== undefined) {
    throw new GenerationWorkerProtocolError(`${context} has unknown field "${unknownKey}".`)
  }
}

/** Parse an untrusted correlation id, rejecting anything but a finite integer. */
// @spec-link [[module_generation_worker_protocol]]
export function parseCorrelationId(input: unknown, context: string): number {
  if (typeof input !== 'number' || !Number.isInteger(input)) {
    throw new GenerationWorkerProtocolError(
      `${context}.id must be an integer, got ${typeof input}.`,
    )
  }
  return input
}

const PROVENANCE_ALLOWED_KEYS = new Set([
  'harmony',
  'rhythm',
  'tensionBinding',
  'rhythmLockOutcome',
  'rhythmChange',
])

/** The rhythm lock's outcomes a provenance may carry. */
const RHYTHM_LOCK_OUTCOMES: readonly unknown[] = ['rhythm_change', 'locked_bars', 'forced_bend']

/** The rhythm change records a provenance may carry: a change's kind, or no change available. */
const RHYTHM_CHANGE_RECORDS: readonly unknown[] = [...RHYTHM_CHANGE_KINDS, 'no_change_available']

/** Refuse a record of the old reply shape: one still holding any of the `dropped` keys. */
function refuseDroppedKeys(
  record: Record<string, unknown>,
  dropped: readonly string[],
  context: string,
): void {
  for (const key of dropped)
    if (Object.hasOwn(record, key))
      throw new GenerationWorkerProtocolError(
        `${context} must not carry "${key}": the worker's reply drops it.`,
      )
}

/**
 * Minimally validate an untrusted wire reply provenance. No existing boundary parser
 * covers HarmonyCandidate/RhythmCandidate/ConcreteTensionBinding (nothing upstream ever accepted
 * them as untrusted input before this worker boundary), so this checks only that the three
 * expected fields are present as plain objects, that the rhythm and the tension binding carry no
 * identity (the old shape) and the rhythm's bars are an array, that the rhythm lock's outcome,
 * when present, is one of its three values, that the rhythm change's record, when present, is a
 * change kind or `no_change_available`, and rejects any other shape.
 */
// @spec-link [[module_generation_worker_protocol]]
// @spec-link [[module_rhythm_lock_order]]
// @spec-link [[module_rhythm_change_draw]]
// @spec-link [[api_generation_worker_reply]]
function parseGenerationProvenance(input: unknown): ReplyGenerationProvenance {
  const record = asPlainRecord(input, 'GenerationOutcome.provenance')
  requireAllowedKeys(record, PROVENANCE_ALLOWED_KEYS, 'GenerationOutcome.provenance')
  asPlainRecord(record.harmony, 'GenerationOutcome.provenance.harmony')
  const rhythm = asPlainRecord(record.rhythm, 'GenerationOutcome.provenance.rhythm')
  refuseDroppedKeys(rhythm, ['identity'], 'GenerationOutcome.provenance.rhythm')
  if (!Array.isArray(rhythm.bars))
    throw new GenerationWorkerProtocolError(
      'GenerationOutcome.provenance.rhythm.bars must be an array.',
    )
  const binding = asPlainRecord(
    record.tensionBinding,
    'GenerationOutcome.provenance.tensionBinding',
  )
  refuseDroppedKeys(binding, ['identity'], 'GenerationOutcome.provenance.tensionBinding')
  if (
    Object.hasOwn(record, 'rhythmLockOutcome') &&
    !RHYTHM_LOCK_OUTCOMES.includes(record.rhythmLockOutcome)
  )
    throw new GenerationWorkerProtocolError(
      'GenerationOutcome.provenance.rhythmLockOutcome must be rhythm_change, locked_bars or forced_bend.',
    )
  if (Object.hasOwn(record, 'rhythmChange') && !RHYTHM_CHANGE_RECORDS.includes(record.rhythmChange))
    throw new GenerationWorkerProtocolError(
      `GenerationOutcome.provenance.rhythmChange must be one of ${RHYTHM_CHANGE_KINDS.join(', ')} or no_change_available.`,
    )
  return record as unknown as ReplyGenerationProvenance
}

const DIAGNOSTICS_ALLOWED_KEYS = new Set([
  'version',
  'harmonyDomainSize',
  'rhythmDomainSize',
  'windows',
  'successfulRegisters',
  'selectedRegister',
])

/**
 * Minimally validate an untrusted wire reply diagnostics. No existing boundary parser
 * covers this internal-only diagnostics shape; this checks the versioned tag, the top-level
 * field types/arity and that every window is a plain record carrying no identity (the old shape),
 * and rejects any other shape.
 */
// @spec-link [[api_generation_worker_reply]]
function parseGenerationDiagnostics(input: unknown): ReplyGenerationDiagnostics {
  const record = asPlainRecord(input, 'GenerationOutcome.diagnostics')
  requireAllowedKeys(record, DIAGNOSTICS_ALLOWED_KEYS, 'GenerationOutcome.diagnostics')
  if (record.version !== 'generation-diagnostics-v1') {
    throw new GenerationWorkerProtocolError(
      `GenerationOutcome.diagnostics.version must be "generation-diagnostics-v1", got ${JSON.stringify(record.version)}.`,
    )
  }
  if (typeof record.harmonyDomainSize !== 'number' || typeof record.rhythmDomainSize !== 'number') {
    throw new GenerationWorkerProtocolError(
      'GenerationOutcome.diagnostics domain sizes must be numbers.',
    )
  }
  if (!Array.isArray(record.windows) || !Array.isArray(record.successfulRegisters)) {
    throw new GenerationWorkerProtocolError(
      'GenerationOutcome.diagnostics.windows/successfulRegisters must be arrays.',
    )
  }
  for (const [index, window] of record.windows.entries()) {
    const context = `GenerationOutcome.diagnostics.windows[${index}]`
    refuseDroppedKeys(asPlainRecord(window, context), WINDOW_IDENTITY_KEYS, context)
  }
  return record as unknown as ReplyGenerationDiagnostics
}

const OUTCOME_SUCCESS_ALLOWED_KEYS = new Set([
  'kind',
  'request',
  'result',
  'provenance',
  'diagnostics',
])
const OUTCOME_FAILURE_ALLOWED_KEYS = new Set(['kind', 'code', 'diagnostics'])
const GENERATION_RESULT_ALLOWED_KEYS = new Set(['requestId', 'seed', 'timeline'])

/**
 * Parse an untrusted wire reply outcome, refusing the old shape that still holds the candidate
 * identities (see `parseGenerationProvenance` and `parseGenerationDiagnostics`). A success outcome
 * re-validates its retained
 * `request` through `parseGenerationRequestTakingSeventh` (its carry-in's carried chord may hold
 * its same-degree seventh, which the worker's messages carry unchanged) and its `result.timeline`
 * through `parseConcertEventTimeline` — the two existing boundary parsers that cover
 * GenerationResult's fields — and requires `result.requestId`/`result.seed` to match the validated
 * request exactly. A failure outcome requires `code` to be one of the closed GenerationFailureCode
 * values. Either way the parsed outcome is deep-frozen before being returned, since
 * `structuredClone` strips the freezing generatePhrase itself applied.
 */
// @spec-link [[module_generation_worker_protocol]]
// @spec-link [[api_generation_worker_reply]]
export function parseGenerationOutcome(input: unknown): GenerationReplyOutcome {
  const record = asPlainRecord(input, 'GenerationOutcome')

  if (record.kind === 'generation_success') {
    requireAllowedKeys(record, OUTCOME_SUCCESS_ALLOWED_KEYS, 'GenerationOutcome')
    const request = parseGenerationRequestTakingSeventh(record.request)
    const resultRecord = asPlainRecord(record.result, 'GenerationOutcome.result')
    requireAllowedKeys(resultRecord, GENERATION_RESULT_ALLOWED_KEYS, 'GenerationOutcome.result')
    if (
      typeof resultRecord.requestId !== 'string' ||
      resultRecord.requestId !== request.requestId
    ) {
      throw new GenerationWorkerProtocolError(
        'GenerationOutcome.result.requestId does not match GenerationOutcome.request.requestId.',
      )
    }
    if (resultRecord.seed !== request.seed) {
      throw new GenerationWorkerProtocolError(
        'GenerationOutcome.result.seed does not match GenerationOutcome.request.seed.',
      )
    }
    const timeline = parseConcertEventTimeline(resultRecord.timeline)
    const result = makeGenerationResult({
      requestId: request.requestId,
      seed: request.seed,
      timeline,
    })
    const provenance = parseGenerationProvenance(record.provenance)
    const diagnostics = parseGenerationDiagnostics(record.diagnostics)
    return deepFreeze({ kind: 'generation_success', request, result, provenance, diagnostics })
  }

  if (record.kind === 'generation_failure') {
    requireAllowedKeys(record, OUTCOME_FAILURE_ALLOWED_KEYS, 'GenerationOutcome')
    if (
      typeof record.code !== 'string' ||
      !GENERATION_FAILURE_CODES.includes(record.code as GenerationFailureCode)
    ) {
      throw new GenerationWorkerProtocolError(
        `GenerationOutcome.code must be one of ${JSON.stringify(GENERATION_FAILURE_CODES)}, got ${JSON.stringify(record.code)}.`,
      )
    }
    const diagnostics = parseGenerationDiagnostics(record.diagnostics)
    return deepFreeze({
      kind: 'generation_failure',
      code: record.code as GenerationFailureCode,
      diagnostics,
    })
  }

  throw new GenerationWorkerProtocolError(
    `GenerationOutcome.kind must be "generation_success" or "generation_failure", got ${JSON.stringify(record.kind)}.`,
  )
}

/**
 * Parse an untrusted reply envelope received back from the worker. An `outcome`
 * reply re-validates its outcome via `parseGenerationOutcome`; a `crash` reply requires a
 * string `name`/`message`. Any other shape is a typed GenerationWorkerProtocolError.
 */
// @spec-link [[module_generation_worker_protocol]]
// @spec-link [[api_generation_worker_reply]]
export function parseGenerationWorkerResponse(input: unknown): GenerationWorkerReply {
  const record = asPlainRecord(input, 'GenerationWorkerResponse')

  if (record.type === 'outcome') {
    requireAllowedKeys(record, new Set(['type', 'id', 'outcome']), 'GenerationWorkerResponse')
    const id = parseCorrelationId(record.id, 'GenerationWorkerResponse')
    const outcome = parseGenerationOutcome(record.outcome)
    return { type: 'outcome', id, outcome }
  }

  if (record.type === 'crash') {
    requireAllowedKeys(
      record,
      new Set(['type', 'id', 'name', 'message']),
      'GenerationWorkerResponse',
    )
    const id = parseCorrelationId(record.id, 'GenerationWorkerResponse')
    if (typeof record.name !== 'string' || typeof record.message !== 'string') {
      throw new GenerationWorkerProtocolError(
        'GenerationWorkerResponse crash name/message must be strings.',
      )
    }
    return { type: 'crash', id, name: record.name, message: record.message }
  }

  throw new GenerationWorkerProtocolError(
    `GenerationWorkerResponse.type must be "outcome" or "crash", got ${JSON.stringify(record.type)}.`,
  )
}
