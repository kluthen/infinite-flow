/**
 * Step 9 memo for the seed-independent canonical rhythm domain: `makeRhythmCandidateDomain`'s
 * full expansion depends only on the five rhythm-relevant controls (note density, rhythmic
 * variety, silence density, syncopation, tension arc) plus the grammar version, never on the seed,
 * yet the finite v2 control catalog carries only 3 x 3 x 3 x 3 x 4 = 324 distinct rhythm settings
 * per grammar version. Every repeated generation/regeneration against one of those 324 settings
 * can therefore reuse one already-materialized candidate list instead of re-running the expensive
 * Step 6 enumeration. An entry is built either synchronously by a lookup miss or as a resumable,
 * cancellable build job (the Worker's prewarm of the setting in use); both run the same steps and
 * store an identical entry. The entry count is bounded by that finite catalog, but the bytes are
 * not small (the largest entries weigh tens of MiB each: about 37 MiB for the slowest setting and
 * 49 MiB for the largest), so the memo is bounded by size as a least-recently-used cache: it keeps
 * the entry of the setting in use plus, for all other entries together, an estimated 100 MiB
 * (1.5 bytes per character of the candidates' identity strings). Eviction changes only time,
 * never output: an evicted setting is rebuilt, identically, by its next lookup or build job.
 */

import { deepFreeze } from '../../events/deep-freeze'
import {
  createRhythmDomainBuilder,
  isNoLegalRhythmPlan,
  normalizeRhythmExpansionInput,
  type RhythmDomainBuilder,
} from '../../rhythm/rhythm-planner'
import type {
  NoLegalRhythmPlan,
  NormalizedRhythmExpansionInput,
  RhythmCandidate,
  RhythmExpansionInput,
  RhythmGrammarVersion,
} from '../../rhythm/rhythm-types'

/**
 * The seed-independent canonical rhythm domain for one normalized rhythm setting: either the
 * typed no-plan result (memoized as-is) or the complete, already-materialized candidate list in
 * canonical iterator order, deep-frozen so no consumer can mutate the shared memoized instance.
 */
// @spec-link [[entity_rhythm_candidate_domain]]
export type CanonicalRhythmDomain =
  | NoLegalRhythmPlan
  | {
      readonly kind: 'canonical_rhythm_domain'
      readonly grammarVersion: RhythmGrammarVersion
      readonly input: NormalizedRhythmExpansionInput
      readonly candidates: readonly RhythmCandidate[]
    }

/**
 * The default budget, in estimated bytes, for every memo entry other than the one of the setting
 * in use: 100 MiB.
 */
// @spec-link [[module_rhythm_domain_memo_bound]]
export const RHYTHM_DOMAIN_MEMO_OTHER_ENTRIES_BUDGET_BYTES = 104_857_600

/**
 * The estimated retained size of one memo entry, in bytes: 1.5 per character of the candidates'
 * identity strings, summed and rounded up (the factor covers the derived per-domain structures
 * kept beside the entry); 0 for the typed no-plan result.
 */
// @spec-link [[module_rhythm_domain_memo_bound]]
export function estimateCanonicalRhythmDomainBytes(domain: CanonicalRhythmDomain): number {
  if (domain.kind !== 'canonical_rhythm_domain') return 0
  let characters = 0
  for (const candidate of domain.candidates) characters += candidate.identity.length
  return Math.ceil(1.5 * characters)
}

/** Build the memo key string from a normalized rhythm-expansion input's identity fields. */
// @spec-link [[module_rhythm_variety_grammar]]
function memoKey(input: NormalizedRhythmExpansionInput): string {
  return `${input.grammarVersion}|${input.noteDensity}|${input.rhythmicVariety}|${input.silenceDensity}|${input.syncopation}|${input.tensionArc}`
}

/** A resumable, cancellable background build of one canonical rhythm domain memo entry. */
// @spec-link [[entity_rhythm_candidate_domain]]
export interface CanonicalRhythmDomainBuildJob {
  readonly key: string
  /**
   * Does work steps until the entry is complete (returns true, entry stored in the memo) or
   * `shouldYield()` returns true between two steps (returns false). At least one step runs per
   * call; a call on an already completed job does nothing and returns true.
   */
  runSlice(shouldYield: () => boolean): boolean
  /**
   * Discards unfinished work; no memo entry is written; later runSlice calls throw. A no-op on an
   * already completed (or failed) job, whose entry stays memoized (or was never written).
   */
  cancel(): void
}

/** Creates the resumable stepped build of one normalized setting's complete rhythm domain. */
// @spec-link [[entity_rhythm_candidate_domain]]
export type RhythmDomainBuilderFactory = (
  input: NormalizedRhythmExpansionInput,
) => RhythmDomainBuilder

/**
 * The lifecycle of one build job: in progress, completed with its stored entry, cancelled, or
 * failed (a step threw; its partial work was discarded and no entry was written).
 */
type BuildState =
  | { readonly status: 'running'; readonly builder: RhythmDomainBuilder }
  | { readonly status: 'completed' }
  | { readonly status: 'cancelled' }
  | { readonly status: 'failed' }

/**
 * Advance one build by exactly one work step, which is at most one gesture unit of the
 * planner's stepped build (the fast pass, then the exact re-run of a pass that found nothing); the
 * step that completes it returns the typed no-plan result as-is, or deep-freezes the complete
 * candidate list, in canonical iterator order, into the domain. Undefined while unfinished.
 */
// @spec-link [[entity_rhythm_candidate_domain]]
function advanceBuild(
  input: NormalizedRhythmExpansionInput,
  builder: RhythmDomainBuilder,
): CanonicalRhythmDomain | undefined {
  if (!builder.step()) return undefined
  const result = builder.result()
  if (isNoLegalRhythmPlan(result)) return result
  return deepFreeze({
    kind: 'canonical_rhythm_domain' as const,
    grammarVersion: input.grammarVersion,
    input,
    candidates: result.candidates,
  })
}

/**
 * Advance one build step by step until it completes (its domain) or `shouldYield()`
 * returns true between two steps (undefined).
 */
// @spec-link [[entity_rhythm_candidate_domain]]
function advanceUntilYield(
  input: NormalizedRhythmExpansionInput,
  builder: RhythmDomainBuilder,
  shouldYield: () => boolean,
): CanonicalRhythmDomain | undefined {
  for (;;) {
    const domain = advanceBuild(input, builder)
    if (domain !== undefined || shouldYield()) return domain
  }
}

/** The memo-side hooks one build job reports its end through. */
interface BuildJobHooks {
  readonly onComplete: (domain: CanonicalRhythmDomain) => void
  /** The job ended without an entry: cancelled, or failed because a step threw. */
  readonly onDiscard: () => void
}

/**
 * Create a build job for one normalized setting that advances step by step through
 * `advanceBuild` and hands the finished entry to `hooks.onComplete` exactly once. A synchronous
 * build is this same job run once with `shouldYield = () => false`. A step that throws fails the
 * job for good (its partially built, now unusable builder is dropped, no entry is ever stored for
 * it, `hooks.onDiscard` runs) and the exception is rethrown; later runSlice calls throw too.
 */
// @spec-link [[entity_rhythm_candidate_domain]]
function createBuildJob(
  key: string,
  input: NormalizedRhythmExpansionInput,
  createBuilder: RhythmDomainBuilderFactory,
  hooks: BuildJobHooks,
): CanonicalRhythmDomainBuildJob {
  let state: BuildState = { status: 'running', builder: createBuilder(input) }

  function runSlice(shouldYield: () => boolean): boolean {
    if (state.status === 'cancelled')
      throw new Error(`Canonical rhythm domain build ${key} was cancelled.`)
    if (state.status === 'failed')
      throw new Error(`Canonical rhythm domain build ${key} failed; it cannot resume.`)
    if (state.status === 'completed') return true
    let domain: CanonicalRhythmDomain | undefined
    try {
      domain = advanceUntilYield(input, state.builder, shouldYield)
    } catch (error) {
      state = { status: 'failed' }
      hooks.onDiscard()
      throw error
    }
    if (domain === undefined) return false
    state = { status: 'completed' }
    hooks.onComplete(domain)
    return true
  }

  function cancel(): void {
    if (state.status !== 'running') return
    state = { status: 'cancelled' }
    hooks.onDiscard()
  }

  return { key, runSlice, cancel }
}

/** One stored memo entry with its estimated size, counted once when it is stored. */
interface StoredEntry {
  readonly domain: CanonicalRhythmDomain
  readonly bytes: number
}

/**
 * One memo instance's public interface: a keyed lookup, the start of a resumable build job for one
 * setting, the discard of the unfinished job, and the number of settings it has filled.
 */
export interface CanonicalRhythmDomainMemo {
  readonly lookup: (input: RhythmExpansionInput) => CanonicalRhythmDomain
  readonly beginBuild: (input: RhythmExpansionInput) => CanonicalRhythmDomainBuildJob | undefined
  /** Cancels the unfinished build job, whatever its setting, discarding its work; else a no-op. */
  readonly discardPendingBuild: () => void
  readonly size: () => number
}

/**
 * Create a fresh, empty canonical-rhythm-domain memo keyed by grammar version and the five
 * rhythm-relevant controls of the NORMALIZED input. A lookup miss builds the domain exactly once
 * (or memoizes the typed no-plan result) and stores it, first finishing synchronously an
 * unfinished build job of the same setting; a hit returns the exact same frozen instance without
 * touching the grammar again. `beginBuild` starts (or returns) the one unfinished resumable job,
 * cancelling an unfinished job of another setting; `discardPendingBuild` cancels it outright. A
 * build that throws stores nothing and releases the unfinished-job slot. Every build runs on a
 * builder from `createBuilder` (the planner's stepped builder by default).
 *
 * The memo is a size-bounded least-recently-used cache. The setting in use is the one whose entry
 * was used last: returned by a lookup (hit or miss) or stored by a completed build job. A lookup
 * hit, and a `beginBuild` of an already-stored setting, refresh that entry's recency. A lookup miss
 * or a completed build job stores its entry as the most recent one, then evicts least-recently-used
 * entries, never the one just stored, until the other entries' estimated size
 * (`estimateCanonicalRhythmDomainBytes`) totals at most `options.otherEntriesBudgetBytes`
 * (`RHYTHM_DOMAIN_MEMO_OTHER_ENTRIES_BUDGET_BYTES` by default). An evicted setting is rebuilt,
 * identically, by its next lookup or build job; a domain already returned stays valid.
 */
// @spec-link [[api_rhythm_domain_expansion]]
// @spec-link [[module_rhythm_domain_memo_bound]]
export function createCanonicalRhythmDomainMemo(
  createBuilder: RhythmDomainBuilderFactory = createRhythmDomainBuilder,
  options: { readonly otherEntriesBudgetBytes?: number } = {},
): CanonicalRhythmDomainMemo {
  const budget = options.otherEntriesBudgetBytes ?? RHYTHM_DOMAIN_MEMO_OTHER_ENTRIES_BUDGET_BYTES
  /** Insertion order is recency: the first entry is the least recently used, the last the most. */
  const store = new Map<string, StoredEntry>()
  /** The estimated size of every stored entry together, kept in step with `store`. */
  let totalBytes = 0
  let pending: CanonicalRhythmDomainBuildJob | undefined

  /** Make a stored entry the most recently used one. */
  function refresh(key: string, entry: StoredEntry): void {
    store.delete(key)
    store.set(key, entry)
  }

  /**
   * Store a new entry as the most recent one, then evict least-recently-used entries until the
   * others' estimated total fits the budget; the new entry itself is never evicted.
   */
  function storeAndEvict(key: string, domain: CanonicalRhythmDomain): void {
    const entry: StoredEntry = { domain, bytes: estimateCanonicalRhythmDomainBytes(domain) }
    store.set(key, entry)
    totalBytes += entry.bytes
    for (const [oldestKey, oldest] of store) {
      if (oldestKey === key || totalBytes - entry.bytes <= budget) break
      store.delete(oldestKey)
      totalBytes -= oldest.bytes
    }
  }

  /** A build job for one setting whose end stores the entry and releases `pending`. */
  function newJob(
    key: string,
    input: NormalizedRhythmExpansionInput,
  ): CanonicalRhythmDomainBuildJob {
    const job = createBuildJob(key, input, createBuilder, {
      onComplete: (domain) => {
        if (store.has(key)) throw new Error(`Canonical rhythm domain ${key} was built twice.`)
        storeAndEvict(key, domain)
        if (pending === job) pending = undefined
      },
      onDiscard: () => {
        if (pending === job) pending = undefined
      },
    })
    return job
  }

  /** The stored entry of one key, which a just-completed build must have written. */
  function stored(key: string): CanonicalRhythmDomain {
    const entry = store.get(key)
    if (entry === undefined) throw new Error(`Canonical rhythm domain ${key} was not stored.`)
    return entry.domain
  }

  function lookup(input: RhythmExpansionInput): CanonicalRhythmDomain {
    const normalized = normalizeRhythmExpansionInput(input)
    const key = memoKey(normalized)
    const existing = store.get(key)
    if (existing !== undefined) {
      refresh(key, existing)
      return existing.domain
    }
    const job = pending?.key === key ? pending : newJob(key, normalized)
    job.runSlice(() => false)
    return stored(key)
  }

  function beginBuild(input: RhythmExpansionInput): CanonicalRhythmDomainBuildJob | undefined {
    const normalized = normalizeRhythmExpansionInput(input)
    const key = memoKey(normalized)
    if (pending?.key === key) return pending
    pending?.cancel()
    const existing = store.get(key)
    if (existing !== undefined) {
      refresh(key, existing)
      return undefined
    }
    pending = newJob(key, normalized)
    return pending
  }

  function discardPendingBuild(): void {
    pending?.cancel()
  }

  function size(): number {
    return store.size
  }

  return { lookup, beginBuild, discardPendingBuild, size }
}

/**
 * The shared, module-level canonical-rhythm-domain memo instance `generatePhrase` reuses
 * by default across every call in one process, so repeated generations/regenerations against the
 * same rhythm setting skip the expensive Step 6 enumeration. It uses the default size budget.
 */
// @spec-link [[api_rhythm_domain_expansion]]
export const SHARED_CANONICAL_RHYTHM_DOMAIN_MEMO: CanonicalRhythmDomainMemo =
  createCanonicalRhythmDomainMemo()
