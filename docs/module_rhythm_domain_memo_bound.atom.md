---
id: module_rhythm_domain_memo_bound
status: STABLE
type: MODULE
version: 0.1
human_name: Rhythm Domain Memo Bound
parents:
  - [[entity_rhythm_candidate_domain]]
  - [[module_generation_prewarm]]
  - [[rule_seeded_phrase_reproduction]]
layer: ARCHITECTURE
priority: 1
tags: generation
dependents: []
---

# Rhythm Domain Memo Bound

## INTENT
Keep the generation worker's memory bounded by capping the canonical rhythm-domain memo by size, without changing any phrase the worker generates.

## THE RULE / LOGIC
The canonical rhythm-domain memo holds at most one entry per rhythm setting and is bounded by size, not by entry count. Its cap is the size of the entry for the rhythm setting in use plus 104,857,600 bytes (100 MiB) of size for all other entries together. After an entry is stored, entries other than the one in use are evicted least recently used first until the others' total size is at most 100 MiB; the entry of the setting in use is never evicted. Eviction changes only time, never output: a generate request or a prewarm for an evicted setting rebuilds its entry from scratch, and the rebuilt entry is identical to the evicted one, so every phrase, replay key and recorded corpus is unchanged. A prewarm of an evicted setting therefore builds it again, as for a setting never visited; a setting the player returns to may pay a cold build when its entry was evicted and no prewarm covered it, which is a cost in latency only. A domain already returned to a caller stays valid when its entry is evicted: only the memo drops its reference. The memo's size counts its current entries.

Entry size. An entry's size is an estimate counted from its content when it is stored: 1.5 bytes per character of the identity strings of the domain's candidates, summed over them; an entry recording that a setting has no plan counts 0. The derived per-domain structures (the domain keyed by bars, the ranking's per-domain tie-key plan and identity order) are kept beside the entry keyed by its frozen candidate list, so they leave with the entry once nothing else holds that list. They are not counted separately: the 1.5 factor is calibrated on the worker's retained heap measured with them built (identity strings retain about 1.1 to 1.9 bytes of heap per character, derived structures included), so the estimate covers them.

The setting in use. The setting in use is the one whose entry was used most recently: the entry most recently returned by a lookup, hit or miss, or stored by a completed prewarm. Recency is true least-recently-used: a lookup hit refreshes the entry's recency, and so does a prewarm of a setting already stored, which is about to be used.

The cap is a parameter of the memo: the generation worker's shared memo uses 100 MiB, and a memo built with a smaller cap behaves the same way at that cap.

## TECHNICAL INTERFACE
src/domain/generation/orchestration/canonical-rhythm-domain.ts holds the memo and its bound: `createCanonicalRhythmDomainMemo(createBuilder?, options?: { otherEntriesBudgetBytes?: number })` builds a memo whose budget for entries other than the one in use defaults to the exported `RHYTHM_DOMAIN_MEMO_OTHER_ENTRIES_BUDGET_BYTES` (104_857_600); the exported `estimateCanonicalRhythmDomainBytes(domain)` gives an entry's estimated size; `SHARED_CANONICAL_RHYTHM_DOMAIN_MEMO`, the generation worker's memo, uses the default budget. The memo's lookup, `beginBuild` (the generation worker's prewarm path under src/generation-worker/ stores through it) and `size()` keep their shapes. The measurement script scripts/measure-memo-heap.mjs, run by `npm run measure:memo-heap`, reports the worker's retained heap with every rhythm setting visited through generatePhrase.

## EXPECTATION
With every rhythm setting visited, the memo's total size stays within its cap plus the largest single entry. Filling the memo past its cap keeps the entry of the setting in use, and an evicted setting's rebuilt entry is identical to the evicted one. Every replay-key corpus, cold-generation golden and recorded corpus replays unchanged with the bound in place.
