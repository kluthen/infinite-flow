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
  paragraph; lint:links green. Figures: 1 agent, 9 tool calls (`agent-stats` cannot tell this
  plan's briefs from v4.1's: it reads the release from the brief's text; its first figure here
  was v4.1's chunk 1 and is withdrawn).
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
- Chunk 3 merged into the library's `split-w1` eda60a88 (3a 3d03887c, 3b 20857eb4; wave
  worktree `~/work/infinite-flow-lib-w1`). Library `npm run quality` green (~102 s);
  `npm pack`: 168 `.js` + 168 `.d.ts` in `dist/`, `LICENSE`, `package.json`; installed from a
  clean git clone through `prepare` into a scratch consumer: Node import, Vitest replay of an ifk1
  key, and `tsc --strict` on the root and `./worker` all pass. Version 1.0.0-rc.1; dev
  dependencies at the app's resolved versions plus the app's glob/minimatch overrides;
  security-advisor wrote `.tech`, `cve-watch check` 0 at or above medium.
  - Unit tests (same machine, 2026-12-04, run alone): library 199 files / 4163 tests 75.96 s;
    app v4.1.0 `unit*` 714 files / 10876 tests 189.5 s.
  - Deviations, accepted by the driver (owner delegation on minor design): D1 build uses
    ES2023 + WebWorker for the whole worker folder (it needs MessageEvent, AbortSignal, atob,
    TextEncoder, performance); `tsconfig.domain.json` keeps domain and export ES2023-only, no
    DOM anywhere. D3 the 9 `src/export/` files' 18 `@/domain` imports made relative (tsc emits
    specifiers verbatim); `verify:boundaries` now bans aliases in `src/`. D4
    `scripts/add-dist-extensions.mjs` adds `.js` to `dist/` imports so Node resolves them;
    sources stay identical to the app's copy. D5 extra files (tsconfig base/build/domain, clean
    and extension scripts, `src/index.ts`, ignores).
  - Open, for the owner at the wave report: D2, the root barrel re-exports every module (706
    names); six names exported by two modules each were resolved by picking one
    (`PHRASE_MEASURE_COUNT`, `collectionStep`, `WrittenMeasure`, `TICKS_PER_BAR` as the app
    imports them; `soundingSpans`, `sameAddress` arbitrary). Settle before `v1.0.0`.
  - For chunk 7: npm 12 refuses git dependencies by default: the game needs `allow-git=root`
    in `.npmrc`; npm warns "install scripts blocked" for `prepare` though `dist/` is built
    (`npm install-scripts approve infinite-flow-lib` silences it).
  - Figures: 1 agent (plus security-advisor), 73 tool calls, ~16 min.
- Chunk 4 (spec-writer): game `split-w1` 91eeddd (only branch, no `main` yet): `specs/README.md`,
  `open-questions.md` O1–O8 (O1 = app O313 personas; O2 = O48; O3–O5 = O100–O102; O6–O7 =
  O115–O116; O8 = O176), `decisions.md` D1–D6 (app D637, D551, D553, D590, D638, D554),
  `backlog.md`, `inputs/` (survey, endgame, far vision, copied from app eab9b8d1). App: D639
  (pointer entry), the eight questions removed, emptied headings kept with a pointer,
  `specs/README.md` snapshot; 48319774 merged 09d1ce4c. Link lint green in both (game: the app's
  remark with validate-links, proven to catch a planted break).
  - For the owner: three roadmap candidates outside D638's list stayed here: presets carrying
    gimmicks and stored rhythm patterns (D217), sequence writing with an up-front rhythm grammar
    (D210), endings on the seventh (D540). Game or app?
  - Stale text, no broken link: `specs/versions/v5-plus/README.md:56`,
    `specs/versions/v3/README.md:932`, the roadmap's "Open: O100–O102" and "Open: O176" still call
    the moved questions open. To fix with the owner's answer above.
  - Figures: 1 agent.
- Wave gate, library: `npm run quality` green on `split-w1` eda60a88 (199 files, 4163 tests,
  90.7 s; build; boundaries). security-advisor post-change: CLEAR, no finding; `.tech` current.
  The daily sweep reads the library's main checkout, which gets `.tech` only at the merge.
- Wave gate, app: `npm run quality` green on `split-w1` (full chain, e2e lanes, atd:lint,
  atd:check). Wave sync (documentalist): no drift, no change; the invariants in `CLAUDE.md`
  match the replay-key and named-stream atoms.
- Report to the owner (2026-12-04): chunks 1–4 done, gates green. Waiting on the owner: gate P
  (push each repository), the merge of `split-w1` in all three, D2 (library root barrel), and the
  three roadmap candidates (D217, D210, D540). Then the driver tags the library `v1.0.0-rc.1`
  (wave 2 waits on it).
- Owner, 2026-12-04: "do merge and push, you may proceed up until the split is complete.
  presets are for the app, but musical identity will carry similar informations in the game.
  Mostly what i expect in the lib is everything related to music generation and its
  configuration." Recorded by spec-writer: app D640 (91b9a21e; D217 stays here; D210, D540 to the
  game's backlog, code in the library; the full root entry stands for v1.0.0; stale "open" lines
  fixed), game D7 (eaed143). Gate P done for every remaining push.
- Merged: library `main` dd6c0c81, tagged `v1.0.0-rc.1`, pushed with `seed-app-v4.1.0`
  (repository PRIVATE). App and game merged and pushed below.
  App `main` a06776f8 pushed; game `main` = eaed143 (its wave branch renamed, the first `main`),
  pushed; both new repositories PRIVATE. Wave 1 worktrees and branches removed.

## Wave 2 — 2026-12-04 (started)

- Branches `split-w2` from `main` in the three repositories: app worktree
  `~/work/infinite_flow-split-w2` (log and state only), library `~/work/infinite-flow-lib-w2`
  (chunks 5, 6), game `~/work/infinite-flow-game-w2` (chunk 7). Lib `v1.0.0-rc.1` exists (chunk 7).
- Preflight: none (plan deltas: the library has no record until chunk 6; the game none this
  weekend; no app chunk). Chunk 6's capture (library VISION and CONTRACT) is chunk 6's own work;
  chunk 7's (the game's worker over `infinite-flow-lib/worker`) is fixed by the plan.
- Order: 5, 6, 7 (κ = 1).
- Chunk 5 merged into the library's `split-w2` 52af6e1f (2fd40c9a): `check:corpus-parity` (last
  step of `quality`) compares 43 fixture and golden files by blob id with the app at `v4.1.0`:
  all identical; skips with a notice when the app checkout or tag is absent, fails if the tag
  moved off a84238f9; the four corpora must be among those compared. `tests/unit/invariants.spec.ts`
  pins the four domain constants, the three tie templates (through the keys they produce) and
  `ifk1.`–`ifk5.`; failure shown by temporary edits. Corpora, cold-generation, MIDI and MusicXML
  goldens pass (14 files, 430 tests). Library quality green, 200 files, 4168 tests, 114 s.
  - Note for later: the exact match means any legitimate edit to those 43 files (a MAJOR library
    change) must also change the parity check; to settle when the library first changes a
    phrase.
- Chunk 6 (documentalist) merged into the library's `split-w2` 0d2d3bad (1dc57dba): 303 atoms
  copied unchanged in ID (221 linked: 214 by `@spec-link`, 7 by test only; 82 ancestors);
  `dependents:` rewoven over the library set; 0 unresolved links; `atd:lint`, `atd:check` in
  `quality`; quality green (200 files, 4168 tests, parity 43 identical). 96 two-sided atoms and
  the 82 ancestors carry a "Library scope:" paragraph (52 STABLE BUSINESS edited with
  `--force` under the plan's approved revision). Two atoms had `[[id]]` links to app-only atoms
  made plain text. Not copied: `rule_at_most_two_relation_parts` (linked only from dropped files).
  `.atd` copied (LAN address, private repo); `.gitignore`, `.prettierignore` (`/docs/*`) beyond
  the Files line; library `CLAUDE.md` "Declared intent" updated.
  - For the owner: sign off `vision_infinite_flow_lib` 0.1 and `contract_infinite_flow_lib`
    1.0.0 (DRAFT); proposed, not applied: add the app CONTRACT's phrase-material guarantees
    (instrument range, leap recovery, open ending, tempo never affects generation) as 1.1.0;
    confirm the VISION's "permanently out: grading or wrong-note signals" (from the copied
    acknowledgement atoms, beyond D640's words); `module_library_code_boundary` still describes
    the app's folder boundary: the library's own boundary rules have no atom yet.
- Chunk 7 merged into the game's `split-w2` effa70b (7a 3045d8f, 7b e0751e8): Vite 8, Vue 3.5,
  TS 6.0, Vitest 5.1, ESLint 10, Prettier 3.10, remark (the app's resolved versions and
  overrides); `private`, `UNLICENSED`; `.npmrc` `allow-git=root`; `allowScripts` approves the
  library's `prepare` pinned to its commit (re-approve when the tag moves: `npm install-scripts
  prune`, then approve); one-line `src/generation.worker.ts` over `infinite-flow-lib/worker`,
  `createGenerationWorker()` in `src/main.ts`; `.tech` by security-advisor, `cve-watch check` 0.
  A clean clone of `split-w2` runs `npm ci && npm run quality` green (library fetched over SSH).
  - Smoke test: all 297 keys of the copied v3.2 corpus (sha-256 pinned) replay byte for byte
    through `replayPhraseKey`. Deviation accepted by the driver: the plan said "the `ifk5` corpus",
    but none is recorded (ifk5 keys are only round-trip unit tests); the newest recorded corpus
    serves the Goal. Recording an ifk5 corpus is a candidate for library work.
- Wave gate: library `quality` green on `split-w2` (200 files, 4168 tests, parity 43 identical,
  atd lint/check); game green from a clean clone (chunk 7); app: only this log and the plan
  changed, `lint:links` and Prettier green. Library wave sync (documentalist): one drift from the
  seeding (`module_named_stream_pseudorandomness` described the app's key-suggestion draw with no
  scope note) and five atoms naming app-only callers: "Library scope" notes added under chunk 6's
  revision, 82b5d3df; no other drift. Game dependency check: `cve-watch check` 0 (chunk 7 and
  the split gate).

## The split gate — 2026-12-04

1. Library `package.json` 1.0.0, merged into `main` 18454626, tagged `v1.0.0`, pushed. The game
   moved to `#semver:^1.0.0` (529c4a2; lock resolves 18454626; `allowScripts` re-approved for
   that commit; the copied corpus fixture is identical at `v1.0.0`); a clean clone runs
   `npm ci && npm run quality` green; merged into `main` 8830cf6, pushed.
2. `quality` green in all three: library and game above; app full chain at wave 1's gate, since
   then Markdown only (D640, this log), link lint and Prettier green.
3. `gh repo view`: `infinite-flow-lib` PRIVATE, `infinite-flow-game` PRIVATE, `infinite-flow`
   PUBLIC; this repository holds no file from them.
4. `cve-watch projects` lists both new repositories (the library with its `.tech`; the game's
   `.tech` is on its `main` now).
5. Memory and the resume stack point at the three repositories (driver).

Left for the owner: sign off the library's `vision_infinite_flow_lib` 0.1 and
`contract_infinite_flow_lib` 1.0.0 (DRAFT), with the proposed 1.1.0 (the app CONTRACT's
phrase-material guarantees) and the "permanently out: grading" line; personas for the game
(game O1). Candidates: an ifk5 replay-key corpus in the library; an atom for the library's own
boundary rules; how the parity check treats a future MAJOR change.
