# Decisions D621–D631

> **Archived 2026-12-04.** v4.1 is released (D636): its rulings from its opening through gate DP. Kept verbatim from [decisions.md](../../decisions.md); link paths repaired to resolve from here. Where each now lives: [README](README.md).

- **D621 (2026-12-03, the owner): v4.1, review and refactoring, opens after v4.0's release.**
  Scope: the post-v4.0 review's ranked table except item 1 and its five other items; no
  player-facing feature, behaviour kept. Item 1 (dependency ranges) is done before v4.0's release
  on `deps-pin-ranges`. TypeScript 7 waits until vue-tsc (Vue Language Tools v4, expected with
  TypeScript 7.1) and typescript-eslint support it: faster type checks only. Now in:
  [v4.1 master spec §1](master-spec-v4.1.md#1-scope), [§5](master-spec-v4.1.md#5-not-in-v41).
- **D622 (2026-12-03, the owner): the worker's rhythm memo is capped, a size-bounded LRU.** It
  supersedes D442's premise that the domain memo never evicts: a doodle showing no rhythm may pay
  a cold build if its prewarmed entry was evicted (latency only, same output). Why: 745 MiB of
  worker heap with every setting visited. Now in:
  [v4.1 master spec §3.3](master-spec-v4.1.md#33-generation-worker),
  [build plan v4.1 chunk 5](build-plan-v4.1.md#chunk-5--the-rhythm-memo-bounded).
- **D623 (2026-12-03, the owner): Jam's host wiring leaves the entry chunk regardless;
  `documentalist` first rules whether today's first load breaks `rule_jam_code_loaded_on_demand`.**
  The ruling decides chunk 10's revisions only. Now in:
  [build plan v4.1 gate JD, chunk 10](build-plan-v4.1.md#chunk-10--jams-host-wiring-out-of-the-first-load).
- **D624 (2026-12-03, the owner): branch `perf-investigation` is deleted once v4.1's memo chunk
  confirms variant B is not adopted.** Its output-preserving parts are on `main`; variant B
  changes what each seed gives. Now in: [build plan v4.1 gate PB](build-plan-v4.1.md#gates).
- **D625 (2026-12-03, the owner): compression by precompressed `.br`/`.gz` files served by this
  app's own nginx container, not by the shared Caddy; deployed only on the owner's go.** Rejected:
  Caddy `encode` (it edits a proxy shared with another production site, for less gain). Now in:
  [build plan v4.1 chunk 11](build-plan-v4.1.md#chunk-11--precompressed-assets), gate DEP.
- **D626 (2026-12-03, the owner): the pregeneration end-to-end pass keeps its coverage as a
  Playwright project, run once per gate,** instead of the whole list run a second time. Now in:
  [build plan v4.1 chunk 3](build-plan-v4.1.md#chunk-3--playwright-lanes-and-one-build-per-harness).
- **D627 (2026-12-03, the owner): internal spec references leave the lexicon's player-visible
  text.** The lexicon's owners (`documentalist`, `ux-writer`) rewrite the entries; a test keeps
  them out. Source-file paths are O324. Now in:
  [build plan v4.1 chunk 14](build-plan-v4.1.md#chunk-14--lexicon-text-without-internal-references).
- **D628 (2026-12-03, the owner): v4.1's master spec v1.0 and build plan are approved** (gate AP):
  "i approve the specs. ok for the rest. You may begin to work on v4.1". Now in:
  [v4.1 master spec](master-spec-v4.1.md), [build plan v4.1](build-plan-v4.1.md#gates).
- **D629 (2026-12-03, the owner): O323 yes: VexFlow 5.0 → 5.11 in chunk 8b, behind gate NB**, each
  moved notation baseline shown to the owner as images before the merge. Resolves O323. Now in:
  [build plan v4.1 chunk 8](build-plan-v4.1.md#chunk-8--notation-fonts-as-files).
- **D630 (2026-12-03, the owner): O324 yes: the source-file paths leave the lexicon's
  player-visible text too, in chunk 14.** Resolves O324. Now in:
  [build plan v4.1 chunk 14](build-plan-v4.1.md#chunk-14--lexicon-text-without-internal-references).
- **D631 (2026-12-03, the driver): gate DP done:** the dependency ranges pinned on
  `deps-pin-ranges` (75f5a114), merged into `main` at 2c1b6131. Now in:
  [build plan v4.1 gates](build-plan-v4.1.md#gates).
