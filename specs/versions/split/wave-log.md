# The repository split — wave log

Driver's execution record for [the split plan](split-plan.md).

## Wave 1 — 2026-12-04 (started)

- Branch `split-w1` from `main` eab9b8d1, worktree `~/work/infinite_flow-split-w1`.
- Chunks: 1, 2, 3, 4 (κ = 1; order 1, 2, 3, 4).
- Preflight (documentalist, peek, this repository): chunk 1 PROCEED, chunk 4 (this repository's
  part) PROCEED. No atom governs the files; `vision_infinite_flow_first_release` is silent past
  v4.0, consistent with the pause. No record change, no commit. Optional for the owner, not
  blocking: the Vision could later say this app stops at v4.x.
- Captures: none recorded; the plan serves as chunk 2's and 3's capture (plan, "Waves").
- Note: the ATD semantic index is missing in the worktree (`atd map` fails); the wave sync uses a
  grep fallback or `atd index` when nothing else runs.
- Chunk 1 merged 2ec71edc (commit d8599840): `CLAUDE.md` "After the split", `README.md` pause
  paragraph; lint:links green. Figures: 4 agents, 53 tool calls, 2.8M tokens in / 22k out, max
  context 79k, $1.87.
- Chunk 2 done in `~/work/infinite-flow-lib`: `main` 801999be ("Drop files that reach outside
  the library set") over 7eb6084b (filtered v4.1.0, tagged `seed-app-v4.1.0`, annotated); branch
  `split-w1` = 801999be; `origin` = kluthen/infinite-flow-lib, not pushed. 259 commits; 107
  non-merge commits touch `src/domain/`, as in the app; kept trees byte-identical to v4.1.0.
  - Extra paths: `tests/fixtures/stray-notes/` (5 `.mid`, read by a domain test),
    `tests/sweep/figure-census.ts` (helper of 4 domain specs, imports only `@/domain`).
  - Dropped (15): `browser-generation-worker.ts`; 12 specs importing session, jam, shared or
    app-only export code, directly or through a helper (carry-in ×2, orchestration ×4,
    rhythm-change-draw, instrument-profiles, played-notes-midi-alignment, musicxml-encoder,
    accompaniment-parts-corpus, melody-steering-generation); helpers
    `replay-key-corpus-v32-cases.ts`, `replay-key-corpus-v32-jam-lock-cases.ts` (app script
    only). The app keeps that coverage.
  - Spec files moved: domain 164/174, generation-worker 23/23, export/midi 9/10,
    export/musicxml 3/4; 199 total.
  - Chunk 3 note: some tests read through `process.cwd()`: Vitest must run from the library root.
  Figures: 1 agent, 27 tool calls, 1.7M tokens in / 16k out, max context 74k, $0.93.
