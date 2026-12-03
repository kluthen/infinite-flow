---
id: module_rhythm_domain_memo_bound
status: DRAFT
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
The canonical rhythm-domain memo holds at most one entry per rhythm setting and is bounded by size, not by entry count. Its cap is the size of the entry for the rhythm setting in use plus about 100 MiB. When storing an entry takes the memo past the cap, entries are evicted least recently used first, and the entry of the setting in use is never evicted. Eviction changes only time, never output: a generate request or a prewarm for an evicted setting rebuilds its entry, and the rebuilt entry is identical to the evicted one, so every phrase, replay key and recorded corpus is unchanged. A prewarm of an evicted setting therefore builds it again, as for a setting never visited; a setting the player returns to may pay a cold build when its entry was evicted and no prewarm covered it, which is a cost in latency only.

Open, for the chunk owner to settle and capture here before code: how an entry's size is counted (an estimate from the candidates' content, such as identity and bar lengths, or a measured figure) and whether the derived per-domain structures kept beside an entry (the domain keyed by bars, the ranking's per-domain identity order) count toward it and leave with it; the exact cap value in bytes; what makes a setting the one in use (the last generate request, the last prewarm, or either); and whether a lookup hit refreshes an entry's recency.

## TECHNICAL INTERFACE
src/domain/generation/orchestration/canonical-rhythm-domain.ts holds the memo and its bound; the generation worker's prewarm path under src/generation-worker/ stores into it. A measurement script under scripts/ (with its package.json entry) reports the worker heap with every setting visited. Exact exports are open until the chunk owner settles the points above.

## EXPECTATION
With every rhythm setting visited, the memo's total size stays within its cap plus the largest single entry. Filling the memo past its cap keeps the entry of the setting in use, and an evicted setting's rebuilt entry is identical to the evicted one. Every replay-key corpus, cold-generation golden and recorded corpus replays unchanged with the bound in place.
