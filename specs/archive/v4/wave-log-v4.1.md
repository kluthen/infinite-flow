# Infinite Flow v4.1 — Wave log

> **Archived 2026-12-04.** v4.1 is released: tagged `v4.1.0` on `main` at a84238f9 (spec
> D636). Live summary: [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410).
> Relative links were written from `specs/versions/v4/`.

The wave driver's log for the [v4.1 build plan](build-plan-v4.1.md): one entry per event, newest
last.

## Wave 1

- 2026-12-03: **v4.1 started** on the owner's word ("yes merge, push, i approve the specs. ok for
  the rest. You may begin to work on v4.1"). `main` pushed at b24f2316 (dependency ranges pinned
  75f5a114, merged 2c1b6131; the review; the v4.1 spec and plan). Rulings by `spec-writer`
  eba19204: spec D628 (AP: master spec v1.0 and plan approved), D629 (O323 yes), D630 (O324 yes),
  D631 (DP done), D632 (V40 replaced: v4.0's wave 5 and release gate run on branch `release-v4.0`
  from b24f2316, v4.0 plan v13 ed1cedd1 there), D633 (M0 at b24f2316; M5, M6, M7 by chunks 5, 6,
  11). Branch `release-v4.0` is local only: pushing it awaits the owner's word.
- 2026-12-03: wave worktree /home/bastien/work/infinite_flow-v4.1-w1, branch `v4.1-w1` from
  b24f2316. Chunks 2, 3, 4 (κ = 1, in that order).
- 2026-12-03: **gate P1** (`documentalist`, peek, no record change): chunks 2, 3, 4 proceed, no
  governing atom. Chunk 2 keeps the `@test-link` tags of `tests/e2e/audio/audio-harness-helpers.ts`
  (lines 32, 83, 134, above `installAudioSpy`, `startAudio`, `generateShownPhrase`, not above
  `gotoAudioHarness`) and those of the specs it edits in place. `specification_behavioral_quality_gates`
  and CONTRACT name no lane: no rewording. For the wave sync: `module_lexicon_single_source` (names
  the three configs; after chunk 4, the shared base), `module_idle_pregeneration_queue` (the
  flagged lane "runs the suite"; after chunk 3, only the specs reaching the workspace harness, on
  its own port), `module_jam_code_boundary` (only if chunk 4 moves `module-graph-plugin` out of
  `vite.config.ts`).
- 2026-12-03: gate M0 running (`coding-executor`, detached worktree at b24f2316: M1–M4, M8 over
  three `npm run quality` runs). Chunk 2 waits for it (its test runs would skew M4 and M8).
- 2026-12-03: **gate M0 taken** at b24f2316 (host armenelos, 12 CPUs, shared; load 10–12 most of
  the time; the machine suspended ~34 min in run 3). M1 **401,018 B** in 18 chunks (entry
  345,771 B). M2 engraver chunk 735,126 B raw / 392,902 gz / 372,906 br; no separate font file
  (Bravura and Academico embedded). M3 precache 75 files, 2,147,020 raw / 887,265 gz / 810,517 br.
  M4 / M8 over three runs of the 13 quality steps (run one by one, past failures; a real
  `npm run quality` would have stopped at `test:e2e` in all three): harness builds 8 / 8 / 8;
  whole run 1,039 / 900 / ~1,114 s (3,141 s with the suspend); unit 10,744 tests 233 / 220 /
  303 s; e2e 818 tests 372 / 232 / 414 s; pregeneration lane 240 / 248 / 196 s; a11y 90 tests 70
  / 70 / 52 s; notation 121 (4 skipped) 40 / 44 / 36 s. Failed tests 13 / 6 / 4: with
  `ERR_NETWORK_CHANGED` 4 / 1 / 1, harness-open timeout only 8 / 4 / 3, other 1 / 1 / 0; no
  failure repeated across runs; no flaky report (retries off). M5, M6, M7: by chunks 5, 6, 11
  (D633). Chunk 2 dispatched.
- 2026-12-03: **chunk 2 merged** (415f4149; 2a 6ddb6ece, 2b 661efed2). The first owner paused
  at a WIP after 2a; a second owner resumed (the first owner's 2b executor, still alive, was told
  to report only: 236/236 default and pregeneration at the WIP). Done when met: the dead-URL test
  fails within its bound with the network log (`harness-open.spec.ts`); no `waitForTimeout(300)`
  in the storage specs; long timeouts only on tests M0 measured over 5 s (190 removed, 48 kept, 16
  unmeasured kept and listed in `docs/testing.md`); ISS-016, ISS-017, ISS-018 resolved (files
  removed by the driver). P5 checked: no write in `src/` runs on a timer, and the idle helper now
  throws on a page with no storage activity (a negative check can't pass silently). Checks: e2e
  tsc, eslint, prettier, link lint, `verify:boundaries` (harness symbols absent from `dist/`);
  71 spec files three times: 548 passed, 1 skipped, 0 failed each. M8 at the wave gate. Risks:
  `untilStorageIdle` uses expect's 5 s default under load; the idle signal relies on
  `requestAnimationFrame` in headless Chromium. Figures: 4 agents, 210 tool calls, 22.8M tokens
  in / 136k out, max context 197k, $10.65 at API prices. Chunk 3 next.
- 2026-12-03: **chunk 3 merged** (2f6909a8; 5986cfbd). Done when met: the quality log shows **2
  harness builds** (M0: 8); project `e2e` runs every spec under `tests/e2e` not excluded by name
  (125 files, 824 tests), checked by `tests/unit/scripts/playwright-lanes.spec.ts` against
  `--list` (a probe spec made it fail); project `pregeneration` runs the 113 specs that reach the
  workspace harness (779 tests; skips the review's 11 and `harness-open.spec`) once, on port 4176
  (`HARNESS_PREGENERATION=on vite preview` serving `pregeneration.html`; the lane's Chromium maps
  127.0.0.1:4175 to 4176, so specs are unchanged); `VITE_HARNESS_PREGENERATION` removed. Wall
  time: the four lanes in one Playwright run, 1,818 tests, 9.1 min (an earlier run 8.2 min), 0
  flaky; whole quality 14.3 min (M0: 15–18.5 min; M0's four lanes summed 8.6–12.9 min plus 8
  builds), loaded machine. Quality run 1 failed 14 notation tests (baseline names took the project
  name; fixed with `snapshotPathTemplate` keeping `-chromium`); run 2 passed. Deviations: also
  `vite.workspace-harness.config.ts`; a `@lint-ignore-atd` tooling header on
  `harness-open.spec.ts` (lint:health failed on the wave branch after chunk 2); flaky tests shown
  in the summary, not failing; `retries: 1`. For the sync: `module_idle_pregeneration_queue` names
  `VITE_HARNESS_PREGENERATION` (gone) and "runs the suite". Risk: `test:e2e:lanes` serves whatever
  harness build is already there. Figures: 2 agents, 91 tool calls, 8.7M tokens in / 65k out, max context 151k, $5.25 at API prices. Chunk 4 next.
- 2026-12-03: **chunk 4 merged** (af76545e; 530c197f 4a, abd36942 4b). Done when met: build output
  byte-identical (`diff -r` on `dist`, `dist-notation-harness`, `dist-workspace-harness`, same
  HEAD); every project lists the same files and tests (`vitest list`; unit 10,745 tests, 700
  files; perf 2, sweep 167, measure-sweep 62 passed after); unit wall time **163 s** against 236 s
  just before and M0's 248 s (shared machine, load 2–7; environment setup 34% → 16% of the run).
  Prettier runs `prettier .` with `.prettierignore` (now also checks `.claude/`, `docker/`,
  `HARDWARE-CHECKLIST.md`, `package-lock.json`). `lexiconWordsPlugin` lives only in the new
  `vite.shared.ts`, which `vite.config.ts`, `vite.workspace-harness.config.ts` and
  `vitest.config.ts` build on (the notation harness takes it without the plugin);
  `module-graph-plugin` stays in `vite.config.ts`. Deviations: unit runs as two projects (`unit`
  in node, `unit-dom` for `tests/unit/components/**` and `App.spec.ts` in jsdom; `test:unit` runs
  `--project 'unit*'`); 14 other specs carry `// @vitest-environment jsdom`; sweep scripts pass
  `--reporter=default`. For the sync: `module_lexicon_single_source` must name `vite.shared.ts`.
  Found, older than the chunk: the my-instrument sweep fails in 1 s (`MyInstrumentError: written
  range must lie within 36 to 96`), same on the old config, so an issue is to be filed. Risk: a bare
  `vitest run` now runs every project, sweeps included (documented). Figures: 1 agent, 72 tool
  calls, 7.4M tokens in / 43k out, max context 136k, $3.54 at API prices. Every wave 1 chunk merged;
  wave gate next.
- 2026-12-03: **wave 1 gate passed** at e1e947a2 (host armenelos, 12 CPUs, shared; 1-min load
  1.05 → 12.65; after `npm ci`). Three runs of the quality steps, each step rc 0 in every run
  (M0: `test:e2e` failed in all three). M4: whole run 694 / 720 / 727 s (M0 1,039 / 900 / ~1,114
  s); unit 157 / 162 / 168 s, 10,745 tests, 700 files (M0 233 / 220 / 303 s); harness builds **2**
  per run (M0 8); the four Playwright lanes in one call 7.7 / 8.1 / 8.1 min, 1,818 tests (e2e 823
  passed + 1 skipped; pregeneration 778 + 1 skipped, M0 818 — it now leaves out the harness-free
  specs; a11y 90; notation 121 + 4 skipped). **M8: 0 failed, 0 flaky** in each run (M0 13 / 6 /
  4 failed); no harness open past its 15 s bound; no `ERR_NETWORK_CHANGED`. M1 **401,018 B**
  (entry 345,771, 18 chunks), equal to M0; M2 735,126 raw / 392,901 gz / 373,139 br; M3 75 files,
  2,147,020 / 887,183 / 810,601 B. The gz/br differences (−1 to +233 B) come only from the entry
  chunk's hashed name (it embeds the commit id): with M0's name put back, the engraver gives M0's
  exact figures. Issue **ISS-022** (14b8920d): the my-instrument sweep's ranges predate the clef
  bound (D294), so 5 of its 7 cases are rejected; test input, not data. Figures:
  /tmp/claude-1001/s/188198475201/scratchpad/w1gate/figures.md (volatile).
- 2026-12-03: **wave 1 sync** (`documentalist`, 76e06e85): `module_lexicon_single_source` 0.3
  (plugin registered only in `vite.shared.ts`), `module_idle_pregeneration_queue` 0.14 (lane
  `pregeneration` on port 4176, `VITE_HARNESS_PREGENERATION` gone); `module_jam_code_boundary`
  unchanged; no link moved, nothing dangling (553 atoms); nothing for the owner. No dependency
  changed, so no post-change security check. `doc-ids compare main v4.1-w1`: 0 collisions.
- 2026-12-03: **wave 1 merged into main** on the owner's standing word ("you may merge whenever
  appropriate"; not pushed). Wave figures: 14 agents, 553 tool calls, 58.1M tokens in / 346k
  out, max context 258k (the driver), $29.51 at API prices; by chunk 2 $10.65, 3 $5.25, 4 $3.54,
  outside chunks $9.73 (M0, gate, preflight, sync); no agent over 300k. SEC for chunk 1 done
  beforehand (PROCEED WITH PINS, cve-watch clear; versions in chunk 1's brief). Open for later:
  gate M0's M5–M7 (chunks 5, 6, 11); PB after chunk 5; ISS-022. Next: wave 2 (chunks 1, 5, 6, 7),
  branched from main after this merge.

## Wave 2

- 2026-12-03: **wave 2 started**: worktree `/home/bastien/work/infinite_flow-v4.1-w2`, branch
  `v4.1-w2` from main a0e2e6b9 (wave 1 merged). Chunks 1, 5, 6, 7, in that order (κ = 1).
  **SEC before chunk 1** (`security-advisor`, read-only): PROCEED WITH PINS, cve-watch clear;
  vite 8.4.1, `@vitejs/plugin-vue` 6.1.1, vue-tsc 3.3.14, vue 3.5.47, vitest and
  `@vitest/coverage-v8` 5.1.2, vite-plugin-pwa 2.0.0, prettier 3.10.2; patch group
  `@axe-core/playwright` 4.14.1, `@fontsource-variable/source-sans-3` 5.3.1, `@tailwindcss/vite`
  4.3.5, `@types/node` 26.6.11, eslint 10.16.0, eslint-plugin-vue 10.13.0, eslint-config-prettier
  10.1.9, typescript-eslint 8.74.0, fake-indexeddb 6.2.8, globals 17.15.0. The "two security
  fixes" are upstream hardening (plugin-vue 6.1.1 `server.fs` check; vue-tsc ≥ 3.3.12), no
  advisories; `SECURITY_TODO.md` has 0 open items. Overrides `glob` and `minimatch` both stay.
  **Preflight** (`documentalist`, 518e9e69): chunk 1 PROCEED; 5 PROCEED WITH NOTES; 6 PROCEED
  WITH NOTES (Atoms line incomplete; `rhythm-lock-session.ts:81` reads `provenance.rhythm.bars`,
  which must keep travelling); 7 PROCEED. Captures: DRAFT `module_rhythm_domain_memo_bound`
  (chunk 5) and DRAFT `api_generation_worker_reply` (chunk 6), each with open points for its
  chunk owner to settle and capture before code. Plan correction to `spec-writer`: plan v3
  fbd752c9 (chunk 6's Atoms, Files, Revisions, constraint; both capture lines; chunk 5's
  Revisions quoted). Chunk 1 dispatched.
- 2026-12-03: **chunk 1 merged** (a7ff7d81; b1255b31 bump, a409307d `.tech`). Every batch package
  at its SEC pin, carets and both overrides kept; `npm outdated` leaves only out-of-scope packages
  (@playwright/test, @vue/test-utils, jsdom, typescript, vexflow); post-change `security-advisor`
  CLEAR (0 findings, rolldown 1.3.4 included), `.tech` tooling updated. Prettier 3.10.2's format
  pass changed no file (no format commit). Checks: build with typecheck, `verify:boundaries`,
  format:check, lint, lint:links, lint:health, unit (10,745 passed). **Stopped** on its Done when:
  Vite 8.4 brings Rolldown 1.2.15 → 1.3.4, which folds 17 small start-up chunks into the entry, so
  M3 is 75 → **58** files (none missing) and M1 **399,972 B** in 1 chunk (−1,046 B, 22 B outside
  "±1 KB"); no config restores the split. Ruled by the driver as minor (owner's standing
  delegation), reported to the owner: accepted, spec **D634** (235f0162, plan v4): every emitted
  asset precached and M1 not above wave 1's; baselines M1 399,972 B, M3 58 files. Note from
  `security-advisor`: the deepmerge `[[ignore]]` in `.tech` looks dead (advisory no longer matches
  4.3.1), owner's call at the next triage. Figures: 4 agents, 53 tool calls, 2.8M tokens in / 22k
  out, max context 79k, $1.87 at API prices. Chunk 5 next.
- 2026-12-03: **chunk 5 merged** (77ad82a7; 669ce19b capture, 455e97d9). Capture
  `module_rhythm_domain_memo_bound` (DRAFT) settled by the chunk owner: entry size estimated at
  store time, 1.5 B per character of the candidates' identity strings (no-plan entry 0; the
  bars-keyed domain and tie-key plan live in WeakMaps keyed by the candidate list and leave with
  it; factor calibrated: 1,078 MiB estimated against 916 MiB measured); cap = the entry in use +
  104,857,600 B, LRU eviction after each store; "in use" = last returned by a lookup or last stored
  by a completed prewarm; a hit and `beginBuild` on a stored setting refresh recency. **M5**
  (every setting visited): M0 **916.4 MiB** retained by this method (the review's 745 MiB used
  another); after **75.2 MiB** at the end, **145.9 MiB** peak, within the cap plus the largest
  entry (215.8 MiB; largest entry 57.9 MiB, Sixteenth / Heavily varied / Sparse / Straight /
  Edge). New unit tests: setting in use kept, LRU evicted, rebuilt entry strictly equal; a 0-byte
  budget gives the unbounded memo's outcomes. Corpus guard: 70 + 401 tests pass. Warm generation
  median 2.2 / p90 11.4 / max 50.3 ms against the doc's 1.6 / 9.3 / 42.2 (one run, loaded machine,
  2026-12-03; recorded in `docs/generation-latency.md`). Unit 10,750 passed. Risk: a revisit after
  eviction pays a cold rebuild (≤ about 0.5 s; prewarm hides it). **Variant B** (review §2.0): the
  bound changes no output and keeps the full ranked list, so variant B stays not adopted; **gate
  PB cleared**: branch `perf-investigation` (11e94120, local only) deleted. For the sync: the
  Revisions to `module_generation_prewarm` and `entity_rhythm_candidate_domain`; `spec-writer`
  rewords generative-process.md §8 and D442's premise (D622). Figures: 4 agents, 86 tool calls,
  6.8M tokens in / 54k out, max context 135k, $3.68 at API prices. Chunk 6 next.
- 2026-12-03: **chunk 6 merged** (82ece29d; d73a93e4 capture, 09d20340). Capture
  `api_generation_worker_reply` (DRAFT 0.2) settled: an **index**, not a hash (the indices already
  travel: candidateIndex, bindingIndex, the windows' *Index fields); dropped from the wire:
  `provenance.rhythm.identity`, `provenance.tensionBinding.identity`, each window's harmony,
  rhythm and binding identities; kept: `provenance.harmony.identity` (the kept-session parser
  needs it), the rhythm's bars, `rhythmLockOutcome`, `rhythmChange`; trim at the worker boundary
  only (`toGenerationWorkerReply` when generation.worker.ts posts; domain types unchanged, derived
  type `GenerationReplyOutcome`); the page's parser refuses the old shape; replay reads the
  untrimmed runtime response. **M6** (new `npm run measure:worker-reply`, 324 settings, seed 1;
  M0 by this script, the review's 103 kB was another setting and seed): heaviest (Sixteenth /
  Strict / Sparse / Occasional offbeats / Settled) **130,214 → 30,385 B (−76.7%)**; median
  63,911 → 15,498 B (−75.8%); identity characters 87,920 → 505 (the kept harmony identity).
  Rhythm lock reads the same bars (new unit test); replay JSON byte-identical for four v3.2 keys;
  corpus guard 127/127; unit 10,760; M1 399,972 B, M3 58 unchanged; e2e rhythm-lock-controls,
  kept-session, deterministic-replay, generate-flow ×3: 87 passed, 3 skipped (env-gated). Also
  fixed chunk 5's implicit any in `scripts/measure-memo-heap.mjs:154` (typecheck). **Found on the
  wave branch, from chunk 1:** Vite 8.4's preview lock ("Found another Vite preview process")
  stops Playwright's sibling preview servers; the e2e lane cannot start; fix dispatched before
  chunk 7. Revisions for the sync: likely `module_generation_worker_protocol` (the entry posts
  the reply; the parser refuses the old shape); `entity_generation_diagnostics` to check;
  `service_headless_phrase_replay` and `service_generation_window_search` not triggered.
  Figures: 3 agents, 143 tool calls, 15.6M tokens in / 88k out, max context 175k, $7.05 at API
  prices.
- 2026-12-03: **fix on the wave branch** (`coding-executor`, 1d2c9b69): Vite 8.4's preview lock (a
  file in `<cacheDir>/lock/`, matching command, root, config and mode) made the 4175 and 4176
  servers, both previewing `vite.workspace-harness.config.ts`, clash. The 4176 server now runs
  with `--mode pregeneration` (no `.env*`, nothing reads the mode); the lock still blocks a real
  duplicate; one line in `docs/testing.md`. Four lanes, 1,818 tests: 1,810 passed, 6 skipped, 0
  failed, 2 flaky (`controller-connection-states` "MIDI permission denied",
  `jam-ends-before-phrase-one` "too narrow"; both passed on retry; watch at the gate). Chunk 7
  dispatched.
- 2026-12-04: **chunk 7 merged** (6e6c399a; 2f1a77da). `main.ts` starts the engraver import
  before the saved-data read (the shell's call is a no-op re-entry); the service worker registers
  on the first of: first staff drawn (`PhraseScore` → `reportStaffDrawn()`, new
  `src/notation/first-staff-drawn.ts`), idle (window loaded, engraver load settled, then
  `requestIdleCallback`, 1 s timer where missing), or a 10 s fallback; scheduler in
  `src/service-worker-registration.ts` with unit tests. Offline journey: `offline-and-fonts`,
  `persistence-absence`, `startup`, `jam-mode-switch` ×3: 63 passed, 0 flaky. Trace (preview,
  Chromium, armenelos, load about 2.5, 5 runs each): engraver request ~80 ms after mount → ~27 ms
  before mount (~90 ms); `sw.js` ~31 → ~170 ms; first precache request ~48 → ~185 ms; first
  staff with Generate clicked at mount 224–257 → 235–256 ms (unchanged on localhost). Note on the
  Done when: a cold first visit draws no staff until Generate is pressed, so with an automated
  click the page goes idle first and the precache starts (~185 ms) before the staff (~245 ms),
  though after the engraver; a human-paced click gets the staff first. This is the spec's
  "whichever comes first" (§3.4). **M1 400,663 B (+691 B)**: the new boot code (~450 B scheduler,
  ~240 B signal and warm-up); under the 409,600 B budget and wave 1's 401,018 B. The driver's
  brief had said byte figures must not move; the plan's rule is that both budgets stay, so
  accepted by the driver, no ruling needed. M3 58 files. Checks pass; unit 10,772. Figures: 2
  agents, 52 tool calls, 3.8M tokens in / 35k out, max context 109k, $2.09 at API prices. Every
  wave 2 chunk merged; gate next.
- 2026-12-04: **wave 2 gate passed** at e064c8c3 (armenelos, shared; another project's database
  job running, 1-min load 6.6 / 12.0 / 11.9 at the starts, 13.0 at the end). Three runs, every
  step rc 0. M4: whole run 768 / 744 / 800 s (wave 1 694–727); unit 186 / 174 / 194 s, 10,772
  tests, 703 files; harness builds 2; lanes 500 / 492 / 513 s. **M8: 0 failed; flaky 0 / 1 / 2**,
  all `ERR_NETWORK_CHANGED` on 127.0.0.1:4175, passed on retry (run 2 e2e
  `deterministic-replay.spec.ts:48`, harness open failed fast in 645 ms after its retry; run 3 e2e
  `kept-session.spec.ts:224`, a mid-test dynamic import of `ReviewPanel-*.js` failed and
  `expectNoPageErrors` caught it; run 3 pregeneration `review-doodle.spec.ts:201`, same pattern);
  none traces to a wave 2 chunk; the two tests flaky once in the fix run passed first time in all
  runs. No harness open past its bound. **M1 400,663 B** (1 chunk); M2 734,873 / 392,808 /
  372,787 B (Vite 8.4); **M3 58 files**, 2,142,163 / 879,946 / 803,061 B (wave 1 2,147,020 /
  887,183 / 810,601). **M5** 75.3 MiB at the end, 145.9 MiB highest retained (bound 215.8);
  the memo-heap script's own "peak" line (257.5 / 254.4 MiB) counts readings before garbage
  collection and is not the gated figure — easy to misread, worth relabelling in a later chunk
  (wave 4's tooling work or the post-v4.1 list). **M6** heaviest 30,385 B, median 15,498 B.
  Figures: /tmp/claude-1001/s/188198475201/scratchpad/w2gate/figures.md (volatile).
- 2026-12-04: **wave 2 sync**: `spec-writer` 2e0f98e2 (generative-process.md §8: size-bounded LRU
  replaces "the memo never evicts"; D442 left unmarked, D622 records the supersession, as D44,
  D45, D60 do); `documentalist` 25188208: `module_generation_prewarm` 0.5,
  `entity_rhythm_candidate_domain` 0.5, `module_rhythm_domain_memo_bound` DRAFT→REVIEW,
  `api_generation_worker_reply` 0.3 DRAFT→REVIEW, `module_generation_worker_protocol` 0.16,
  `service_session_runner` 0.9 (type name); unchanged and true: `entity_generation_diagnostics`,
  `service_headless_phrase_replay`, `service_generation_window_search`, `module_saved_data_loader`,
  the precache atoms. **For the owner:** STABLE `module_generation_worker_cancellation` still says
  `generate(...): Promise<GenerationOutcome>`; the code returns `GenerationReplyOutcome` (type
  rename only); a STABLE atom changes only with the owner's OK. Security: chunk 1's post-change
  check already covered the wave's only dependency change (clear). `doc-ids compare`: 0
  collisions.
- 2026-12-04: **wave 2 merged into main** (owner's standing word; not pushed). Wave figures: 19
  agents, 502 tool calls, 43.3M tokens in / 282k out, max context 175k, $21.52 at API prices; by
  chunk 1 $1.52, 5 $3.68, 6 $7.05, 7 $2.09, outside chunks $7.18; no agent over 300k. Rulings:
  D634. Open: the STABLE atom OK above; ISS-022; gates SEC (8b, 11), NB, JD, M7 (chunk 11), DEP.
  Next: wave 3 (chunks 8a/8b, 9, 10, 11) from main after this merge.

## Wave 3

- 2026-12-04: **wave 3 started**: worktree `/home/bastien/work/infinite_flow-v4.1-w3`, branch
  `v4.1-w3` from main 628fb4f0 (wave 2 merged). Chunks 8 (8a, 8b), 9, 10 (10a, 10b), 11.
  **SEC before 8b and 11** (`security-advisor`, read-only): both PROCEED WITH PINS. 8b: `vexflow`
  5.11.0 exact (MIT; exports `./core`, `./bravura`), new transitive `structured-clone-es` 1.0.0
  (ISC); `@vexflow-fonts/bravura` 1.0.2 and `@vexflow-fonts/academico` 1.0.1 (OFL-1.1, no deps);
  0 known vulnerabilities. 11: multi-stage build per nginx's docker-nginx modules recipe
  (`ENABLED_MODULES=brotli`, pkg-oss 1.30.8-1); builder `nginx:1.30.8-alpine@sha256:8eb04fe3…`,
  runtime `nginx/nginx-unprivileged:1.30.8-alpine@sha256:00dd7b9d…` (same nginx version in both);
  load only `ngx_http_brotli_static_module.so` (no libbrotli link, so CVE-2026-111497
  unreachable); nginx 1.30.7 today has CVE-2026-132779 (needs `ssl_early_data`, unused), fixed by
  the bump; ngx_brotli has no CPE (not watched automatically). **Preflight** (`documentalist`,
  178d711d): 8 PROCEED WITH NOTES (no atom names the embedded fonts; expect no revision); 9
  PROCEED WITH NOTES (Revisions touch STABLE codec and database atoms, interface wording only, no
  CONTRACT bump); 10 PROCEED; 11 PROCEED. **Gate JD: drift** (the host modules are Jam's; the
  shell and ScorePanel import them statically; the boundary check scans only `src/jam/`): chunk
  10's Revisions none. Captures DRAFT `module_notation_font_loading`,
  `module_database_upgrade_step_loading`, `module_jam_host_seam`, open points to the chunk owners.
  Plan corrections to `spec-writer`: plan v5 6d26f9b9 (JD done; chunks 9 and 10 Atoms and Files;
  `quantized-doodle` leaves with chunk 9; capture lines). Chunk 8 dispatched (merge gate NB).
- 2026-12-04: **chunk 8 merged as 8a** (ae234588; b0b25b87 capture, 4b929625 capture amendment,
  e2b2f3ee 8a). The first owner handed back mid-8a (WIP a2bf78ac, its executor still running); a
  fresh owner resumed, with the old executor's report relayed. Capture
  `module_notation_font_loading` settled: glyph list `scripts/notation-font-glyphs.json` as whole
  SMuFL ranges (incl. ED60–ED6F, the chord-symbol accidentals the trace test found); subset tool
  `scripts/subset-notation-font.mjs`, Node built-ins only (no new dependency), output committed,
  `npm run fonts:notation`; OFL Reserved Font Name, so the subset is named "Infinite Flow Music";
  Academico unmodified, bold dropped; fonts via `?url`, `Font.load`, `setFonts`, fetched on the
  first `ensureNotationFonts()`, memoised, a failure clears the memo; existing precache patterns
  cover woff2. **8a figures:** 296 of 3,693 glyphs; music font 43,408 B (embedded Bravura was
  247,200 B), Academico 22,704 B; **M2 409,796 raw / 162,468 gz / 144,627 br (−230 kB gz)**; M3
  60 files, 649,623 B gz; M1 400,663 B unchanged; engraver under 800 KiB; no notation baseline
  moved; offline journey ×3; unit 10,780; notation 122 (one earlier uncaptured failure, all runs
  since green: watch at the gate). **8b** (4af60deb, 3eaddbf4 `.tech`; security post-check clear):
  VexFlow 5.11.0 gave M2 248,251 gz (−145 kB only: 5.11 is ~570 kB larger in source and
  `vexflow/core` pulls it all), moved no baseline (chord symbols pinned at 12 pt against 5.11's
  14 pt), and its chord kerning needs the font named "Bravura". **Owner's ruling (asked): merge
  8a, park 8b** — spec **D635** (6c627a38, plan v6, revises D629); branch `v4.1-c8b-vexflow-5.11`
  kept. **HN** (driver, inspected): five v4.0 | 8b side-by-sides at 1280×900 (dense phrase,
  seventh chord symbols, 6 sharps, 5 flats, generated bass), pixel-identical, no empty box; gate
  **NB done** (no baseline moved). For the sync: `--font-music: 'Bravura'` in
  `src/styles/theme.css` (ux-writer's) names a font no longer registered (no element uses it) →
  ux-writer; lint:health warns on `vexflow-engraver.ts` (420 effective lines) → post-v4.1 list.
  Figures: 10 agents, 311 tool calls, 28.9M tokens in / 181k out, max context 216k, $13.83 at API
  prices. Chunk 9 dispatched.
- 2026-12-04: **chunk 9 merged** (15622351; 4b1f8a90 capture, 008d7d1c). Capture
  `module_database_upgrade_step_loading` settled: the versioned open reads the stored version
  itself (no extra open); a fresh install creates the 8 stores and `meta` directly with no step
  loaded (a test matches it with steps 1–5 from empty); for data versions 1–4 the upgrade is
  aborted with the database untouched, `loadProductionMigrations()` imports
  `migrations/production-migrations.ts` and the open retries (also covering another tab upgrading
  or deleting meanwhile); `DATABASE_DATA_VERSION = 5` is a constant, a loaded list that disagrees
  throws `MigrationListError` (a defect: the open rejects rather than going `unavailable`); a
  failed import leaves the port `unavailable`, database untouched. No data version or record
  changes. **M1 400,663 → 354,251 B (−46,767 B against M0)**: the steps, kept-session readers,
  `quantized-doodle` and six shared domain chunks (`timeline`, `timeline-parser`, `carry-in`,
  `deep-equal`, `session-row-text`, `session-accompaniment`) left the start-up file;
  `verify:boundaries` now checks the steps. Versions 2–5 and a current database give the same
  records through the default path; storage and outdated-tab e2e 188/188 ×3; read time with 500
  sessions 24.3 ms (0 presets) / 28.8 ms (60) against `docs/storage.md`'s 23–37 ms (Ryzen 5 PRO
  8640HS, load ~14, 2026-12-04); unit 10,804. **M3 60 → 70 files** (+10 lazy chunks, all
  precached): no Done when gates the count; accepted by the driver (spec §2 "every asset stays
  precached" holds; D634's count is a reference, not a cap). Risk: the abort-then-retry path runs
  in real browsers only through the e2e carry-over specs (Chromium). For the sync: the database
  atom ("through steps 1 to 5"; `PRODUCTION_MIGRATIONS`'s new home), the codec's "loads at
  start-up", the two STABLE step atoms, the capture's status. Figures: 3 agents, 87 tool calls,
  7.7M tokens in / 59k out, max context 131k, $4.54 at API prices. Chunk 10 dispatched.
- 2026-12-04: **chunk 10 merged** (555db48d; 42a69a7a capture, da14eaa0 10a, 5c7c6d88 10b).
  Capture `module_jam_host_seam` settled: `src/jam/jam-mode.ts` re-exports `useJamHost` and
  `KeptDoodleStaff`; a first-load `use-jam-host-seam.ts` keeps the mode switch, its loading
  state, the failure notice and the controls' read-only, makes the host once in the shell's
  effect scope, and the shell reads it through computeds with before-the-load values; the kept
  doodle's staff comes from the loaded entry (`<component :is>`), nothing shows before the load
  (no doodle can be kept before it); `REVIEW_JAM_PORTS` gains `loaded` and `load` over the one
  memoised `loadJamMode` (whichever loads first makes the host); ruled Jam's: the six named
  modules plus use-jam-bar, use-jam-pregeneration, jam-pregeneration, use-kept-doodle-host,
  use-kept-doodle-jam, use-jam-view-props, use-tap-tempo-host, jam-session-cue and the ports'
  factory (now `workspace-review-jam-ports.ts`); shared: the loader, use-workspace-mode, the seam,
  review-jam-ports, new `jam-cue-ids.ts`; check `firstLoadJamHostViolations` in
  `verify-boundaries.mjs` (15 modules, from the module graph). **M1 354,251 → 337,933 B
  (−16,318 B**: 10a −14,764, 10b −1,554), under the Done when's 18 kB because chunk 9 had already
  taken the overlap (its six shared chunks); every listed module is out of the start-up files;
  accepted by the driver as the brief said (chunks 9 and 10 together −63,085 B against M0's
  401,018 B; wave 3 expected at least −40,000 B). First Jam entry waits 65–79 ms (5 runs, local
  preview, load 9–11). Jam e2e 18 specs ×3 with no retries 375/375; accessibility ×3 228/228;
  unit 10,817. Risk: e2e on the default harness only (the gate runs the pregeneration lane). For
  the sync: `module_jam_settings`, `module_saved_data_loader` (STABLE; names the ports factory),
  `module_workspace_mode`, and `module_jam_code_boundary` (list `useJamHost`, `KeptDoodleStaff`
  in JamModeModule — beyond the Revisions list, interface wording), plus the plan's three
  others. Figures: 4 agents, 170 tool calls, 20.1M tokens in / 127k out, max context 193k, $9.60
  at API prices. Leftover merged chunk branches c5, c6, c9 deleted. Chunk 11 dispatched.
- 2026-12-04: **chunk 11 merged** (e3508659; 1154f542, a9844b03 `.tech`). Build-time `.gz`
  (level 9) and `.br` (level 11) beside each compressible asset (Node zlib; files under 512 B
  and woff2 skipped); multi-stage image on the SEC pins (nginx 1.30.8 builder and unprivileged
  runtime by digest; ngx_brotli 1.0.0, pkg-oss 75d67b27, tag 25f86f0b; only
  `ngx_http_brotli_static_module.so`, `load_module` in a new `docker/nginx-main.conf`; `ldd`: musl
  only). Post-change `security-advisor` CLEAR; `.tech` updated (ngx_brotli has no CPE, not
  watched). **M7** (local container, curl, Chrome's Accept-Encoding; M0 = the current image on
  the wave tip before the change, spec D633): index.html 497 B both; entry JS 106,591 gz → 92,042
  br; CSS 10,459 gz → 9,220 br; engraver 96,039 gz → 78,636 br; woff2 fonts 131,604 B both.
  Start-up files **−13.4%** (117,547 → 101,759 B); with the engraver −15.5%; with the four woff2
  fonts (incompressible; the music fonts became separate files in chunk 8a) −9.6%. Ruled by the
  driver: the Done when's "first load" is the start-up files, the scope of the review's −14%
  estimate; met. `Accept-Encoding: gzip` gets gzip, `br` gets br (JS, CSS, sw.js, workbox);
  `/`, index.html and sw.js stay `no-cache`, `/assets/` immutable, 404 kept, security headers
  kept; read-only compose run healthy; offline: the service worker precaches 70 entries (no
  `.br`/`.gz` listed) and an offline reload renders. No file under `deploy/` changed. Image 62.1
  → 63.1 MB. Unit 10,822. **For gate DEP (owner):** a normal `scripts/vps.sh update`; the VPS
  build needs GitHub access (pkg-oss clone, ngx_brotli download) and takes longer; with digests
  pinned, `--pull` no longer brings nginx/OpenSSL fixes — each needs both digests bumped (cve-watch
  will flag them). Figures: see the wave entry. Every wave 3 chunk merged; gate next.
- 2026-12-04: **wave 3 gate passed** at d0872b9f (armenelos, 08:47–09:25; 1-min load 1.48 at the
  start, then ~12 from the tests). Three runs, every step rc 0; **M8: 0 failed, 0 flaky**, no
  `ERR_NETWORK_CHANGED`, no harness open past its bound; unit 10,822 (711 files), 177 / 183 / 185
  s; harness builds 2; lanes 481 / 486 / 472 s; whole run **739 / 752 / 738 s**; e2e 824 + 1
  skipped, pregeneration 778 + 1, a11y 90, notation 122 + 4 (calibration) in every run; watched
  specs clean (notation first time; Jam in the pregeneration lane 106; storage and outdated-tab
  336). **M1 337,933 B** (M0 401,018: −63,085 B; wave 3's −40,000 B target met). **M2 409,791 /
  162,480 gz / 144,676 br** (engraver 343,679 + academico 22,704 + notation-music 43,408; M0
  392,902 gz: −230 kB, the plan's −200 to −225 kB met). **M3 70 files, 1,824,716 / 655,517 gz /
  581,564 br** (M0 887,265 gz: −232 kB); `dist` holds 65 `.br` and 65 `.gz` copies, none in the
  precache. M7 by chunk 11 (start-up −13.4%). Figures:
  /tmp/claude-1001/s/188198475201/scratchpad/w3gate/figures.md (volatile).
- 2026-12-04: **wave 3 sync**: `documentalist` cd15c262: captures `module_notation_font_loading`
  0.2 (VexFlow 5.0 only, per D635), `module_database_upgrade_step_loading` 0.2 and
  `module_jam_host_seam` DRAFT→REVIEW; chunk 9's Revisions (`module_kept_session_codec` 0.11
  STABLE, `module_on_device_database` 0.9 STABLE, `module_kept_session_upgrade_step` 0.5 STABLE,
  `module_kept_session_jam_upgrade_step` 0.5, `module_presets_and_kept_sessions_upgrade_step` 0.3;
  `module_settings_upgrade_step` unchanged; no CONTRACT bump); chunk 10's wording
  (`module_saved_data_loader` 0.11 STABLE, `module_workspace_mode` 0.5, `module_kept_doodle` 0.3,
  `module_jam_session_end` 0.5, `module_jam_idle_notes` 0.7, `module_jam_code_boundary` 0.5); no
  drift; `atd check` 14/14. **Owner's word** (2026-12-04, "yes, update the stable atom for the
  rename"): `module_generation_worker_cancellation` 0.3 STABLE names `GenerationReplyOutcome`
  (c7a92a13). **Owner to confirm:** STABLE `module_on_device_database`'s EXPECTATION no longer says
  a fresh install goes "through steps 1 to 5 in order" (same result; chunk 9's approved
  Revisions). `ux-writer` 62e92342 (ux D513): `--font-music` now `'Infinite Flow Music', 'Noto
  Music', serif`; a check (driver-dispatched) found both fonts registered in `document.fonts`
  (VexFlow's `Font.load` adds them), `.check-note` is VexFlow SVG naming its own font (U+E050,
  U+E0A2 in the list), `.chord-symbol` is dead CSS (only the v1 mockup uses it); check-note
  screenshots main vs wave byte-identical; notation 122, check-note specs 24 passed. Security:
  chunk 11's post-change check covers the only dependency change merged (8b parked). `doc-ids
  compare`: 0 collisions.
- 2026-12-04: **wave 3 merged into main** (owner's standing word; not pushed). Wave figures: 28
  agents, 847 tool calls, 85.9M tokens in / 530k out, max context 266k (the driver), $42.55 at
  API prices; by chunk 8 $14.12 (two owners), 9 $4.54, 10 $9.60, 11 $3.01, outside chunks $11.28;
  no agent over 300k. Rulings: D635 (owner). Gates: JD, NB done; SEC done for 1 and 11; DEP open
  (the owner's deploy; notes in chunk 11's entry). Open: the STABLE database atom confirmation;
  ISS-022; branch `v4.1-c8b-vexflow-5.11` kept (local). Next: wave 4 (chunks 12a–c, 13, 14).

## Wave 4

- 2026-12-04: **wave 4 started**: worktree `/home/bastien/work/infinite_flow-v4.1-w4`, branch
  `v4.1-w4` from main 762d0826 (wave 3 merged). Chunks 12 (12a, 12b, 12c), 13 (13a, 13b), 14.
  Waves table: wave 3 merged (its row's state, missed at the merge, set here); gate M0 done (M5,
  M6, M7 taken by chunks 5, 6, 11). Preflight dispatched.
- 2026-12-04: **wave 4 preflight** (`documentalist`, df0a16a4): 12 PROCEED WITH NOTES, 13 PROCEED
  WITH NOTES (`rule_presets_load_tolerantly`, STABLE BUSINESS: the per-field fallback must hold),
  14 PROCEED. Captures DRAFT `module_application_layer` (12) and `module_record_validation_kit`
  (13), open points to the chunk owners. Plan corrections to `spec-writer`: plan v7 8e9be728
  (chunk 12's counts, the 6 Jam value-import files as a capture point, two atoms, Revisions over
  53 atoms' paths; chunk 13's 15 atoms and 9 guard files; chunk 14's Revisions:
  `module_lexicon_single_source` and `req_lexicon_page` gain the no-ID/no-path writing rule,
  grounded in the owner's D627 and D630). Nothing for the owner. Chunk 12 dispatched.
- 2026-12-04: **chunk 12 merged** (1e01f917; 86c279ec capture, fbfcdcb1 12a, bfd97fe6 12b,
  92bbc3b5 12c). Capture `module_application_layer` 0.2 settled: the application layer is
  `src/workspace/` (`session/`, `pregeneration/`, `jam-host/`; the seam, loaders, browser seams
  and helpers at its root; Jam's pregeneration in `jam-host/`); the neutral module is
  `src/shared/` (controller types, review-types, control-options with their values; no value
  import from components, workspace or jam); the direction rule counts type-only imports, one
  exception: Jam's `.vue` views may import shared `src/components/` pieces, never
  `components/workspace`; Jam may import the application layer, which reaches Jam only through
  the loader or type-only; `KeptDoodleStaff.vue` moved to `src/jam/`; loaders and seams count as
  application code; 27 bound `use-*` composables stay; Jam's first-load check covers all of
  `src/workspace/jam-host/`. Done when: a fixture importing components from storage fails (value
  and type-only), the tree passes (119 files); **27 `.ts` files left of 127**; **M1 337,926 B**
  (−7 B); M3 70; corpus guard and unit 10,837 pass; e2e lanes 1,814 passed, 6 skipped, 0 failed.
  Also: verify-boundaries' import helpers split into `scripts/import-specifiers.mjs` (600-line
  health limit); vitest jsdom folders gain `tests/unit/workspace/**`. For the sync: paths in 53
  ARCHITECTURE atoms, `module_jam_host_seam` and `module_jam_code_boundary` (list and check),
  moved links; `module_jam_settings` still calls `use-jam-settings` "entry code" (older drift);
  `docs/storage.md:957` keeps an old path (chunk 13 touches that file). Figures: 5 agents, 178
  tool calls, 13.9M tokens in / 113k out, max context 124k, $8.44 at API prices.
  Chunk 13 dispatched.
- 2026-12-04: **chunk 13 merged** (8beec5a8; 682a775e capture, ae3cbb5a 13a, dfec2526 13b).
  Capture `module_record_validation_kit` 0.2 settled: the kit is
  `src/domain/validation/record-shape.ts`, importing nothing (every caller may use it);
  predicates isObjectRecord, isPlainRecord, isDenseArray, unknownKeyOf, missingKeyOf,
  hasExactKeys, describeNonObject; throwing mode `recordChecks(fail)` (kept-record-shape's
  checkers and wording); fallback mode `fieldsOrEmpty` with a reader per field; no error class
  of its own (each parser keeps its class and exact messages; `KeptRecordError` stays in
  kept-record-shape.ts, which exports the same names). Further guards migrated: record-envelope,
  phrase-replay-key-decode, figure-levels, generation-request, chord-families,
  key-and-mode-restriction, preset-selection; carry-in and quantized-doodle wait (their
  missing-key tests differ: moving them would change results on some inputs); `requireObject`
  in rhythm-lock and steering-block (accepts arrays) stays. Done when: no private plain-object
  guard in the migrated parsers (grep; remaining hits are array checks); record specs unchanged
  (only new: the kit's 22 tests); src/ without the kit **net −159 lines** (target −150 to −250;
  the kit adds ~200); corpus guard 458 tests; storage, outdated-tab and review-export e2e
  178/178; unit 10,859. **M1 338,937 B (+1,011 B**, the shared kit; budget 409,600; accepted).
  Risk: MIDI/MusicXML `assertExactKeys` now uses `hasExactKeys`, differing only for a value with
  a non-enumerable own key (no app, JSON or structured-clone value has one). For the sync: the
  capture names its spec at `src/…`; it is `tests/unit/domain/validation/record-shape.spec.ts`;
  file references in `module_kept_session_codec` and the record atoms; `docs/storage.md` now
  describes the kit (old path at :957 fixed). Figures: 4 agents, 94 tool calls, 6.6M tokens in /
  61k out, max context 117k, $4.73 at API prices. Chunk 14 dispatched.
- 2026-12-04: **chunk 14 merged** (ea7a0c6e; 13c15a87 test, 88df1176 IDs by `documentalist`,
  01702a4b paths by `ux-writer`). `tests/unit/lexicon/shown-text.spec.ts` checks the shown text
  (word, other names, popup, definition, app meaning): before the rewrite it failed on **47**
  entries with an ID and **96** with a source path (the M0 counts), after it passes; 15 pattern
  cases (must catch / must leave alone: D7, 3/4, "S/he", "Done."). 137 entries rewritten, only
  `in_infinite_flow`, meaning kept (mostly a bracketed citation dropped); lexicon e2e 43/43; unit
  10,876; lexicon words file 309,188 B of 458,752 B. Left for the sync: the lexicon header's
  "App-specific meanings cite the repository document or code that defines them" (now false);
  `control-figure-level`'s "The spec's working names for the four are…" (internal, no ID or
  path). Possibly stale app facts, left unchanged (not music-theory errors): chord-extension,
  extended-chord, diatonic and control-collection describe triad-only chords or v3.3 as not built
  → an issue. Figures: see the wave entry. Every wave 4 chunk merged; gate next.
- 2026-12-04: **wave 4 gate passed** at 03a27d07 (armenelos, 11:01–11:52; heavier load from other
  work: 1-min 9.3 at the start, up to 18.8). Three runs, every step rc 0; **0 failed**; flaky 4 /
  1 / 1, all passed on retry, each a failed chunk fetch from the preview server
  (`ERR_NETWORK_CHANGED`, machine-side): e2e `my-instrument-sheet:288`, `your-data:209`,
  `viewports:40` (tablet), `optional-scope-absence:109`; pregeneration `rolling-display-fit:214`,
  `review-played-notes:304`; none traces to chunks 12–14. Whole run 1,083 / 979 / 909 s; unit
  10,876 (714 files), 277 / 255 / 230 s; harness builds 2; no harness open past its bound. **M1
  338,937 B**; M2 409,791 / 162,480 gz; **M3 70 files**, 1,818,526 B raw; **M5** 75.3 MiB end,
  146.0 MiB highest; **M6** 30,385 / 15,498 B (unchanged after chunk 12's moves). Figures:
  /tmp/claude-1001/s/188198475201/scratchpad/w4gate/figures.md (volatile).
- 2026-12-04: **wave 4 sync** (`documentalist`; ef311f51 atoms, 6eec78fa lexicon, a911bf76 issue):
  53 atoms (15 STABLE, path or interface wording only): `module_application_layer` 0.3 and
  `module_record_validation_kit` 0.3 DRAFT→REVIEW; 45 ARCHITECTURE atoms' paths;
  `module_jam_host_seam` 0.2, `module_jam_code_boundary` 0.6, `module_jam_settings` 0.5 ("the
  Jam host's code"), `module_kept_session_codec` 0.12 (binds the kit's `recordChecks`);
  `module_lexicon_single_source` 0.4 and `req_lexicon_page` 0.2 gain the writing rule (D627,
  D630); lexicon header and `control-figure-level` fixed; **ISS-023** (Low): possibly stale app
  facts in chord-extension, extended-chord, diatonic, control-collection. No drift; 29 new tags
  in place; `atd check` 53/53. Owner item still open: STABLE `module_on_device_database`'s
  expectation wording (wave 3). No dependency changed in the wave. `doc-ids compare`: 0
  collisions.
- 2026-12-04: **wave 4 merged into main** (owner's standing word; not pushed). Wave figures: 17
  agents, 474 tool calls, 43.0M tokens in / 296k out, max context **315k** (the driver's own
  session, carrying all four waves: over 300k, so the release gate starts its agents fresh and the
  owner is offered a fresh session after it), $23.17 at API prices; by chunk 12 $8.54, 13 $4.73,
  14 $1.93, outside chunks $7.97. Every v4.1 chunk merged (8b parked, D635). Next: the release
  gate (plan "Release gate"): release notes with master spec §6 rows and an M1–M8 table, quality
  on an idle machine, release sync, `package.json` 4.1.0; the tag only on the owner's go (v4.0.0
  is not tagged yet: order to settle with the owner); DEP on the owner's go; then archive.

## Release

- 2026-12-04: **release gate** on branch `v4.1-release` (worktree
  `/home/bastien/work/infinite_flow-v4.1-release`, from main 0d780da5): 127616c4,
  `docs/release/v4.1-release-notes.md` (master spec §6: 8 of 11 met, items 1 and 2 met with an
  explanation — quality passed on a loaded machine, no idle window; Jam's wiring −16,318 B
  against ~−20 kB as chunk 9 took the overlap, the precache's "−76 kB" is M3's gz-to-br difference,
  not measured on the wire — item 9 met, its deploy is gate DEP), `package.json` 4.1.0 (from
  3.4.0: main never carried 4.0.0), README reformatted (the regenerated issue table failed
  `format:check`). One real `npm run quality`: passed, 912 s, load 7.1 → 14.1; unit 10,876;
  Playwright 1,814 passed, 6 skipped, 0 failed, 0 flaky; M1 338,937 B; `lint:links` passes.
  `atd:check` prints "No atoms found" and passes without checking (known ISS-020). Gate SEC's
  row set to done (it had been left open). Release sync next.
- 2026-12-04: **release sync** (`documentalist`, 0a2126fe): `docs/release/v4.1-intent-change-set.md`
  (record changes wave by wave, STABLE edits and their sign-offs, pending owner items), linked
  from the release notes. Record consistent with the code: `atd lint` passes; `atd check --full`
  560 atoms (19 NO_IMPL, 2 NO_TESTS, all on atoms v4.1 didn't touch); no dangling link; no drift;
  the seven v4.1 captures REVIEW with code and tests linked (semantic check flagged
  `module_application_layer` twice: read as a false positive on the rule's direction). CONTRACT
  21.0.0 and VISION 0.14 need no bump (20 STABLE atoms got path or interface-name edits only).
  **For the owner:** promote the seven captures REVIEW→STABLE (and whether they join the
  contract's surface); confirm STABLE `module_on_device_database` 0.9's wording (wave 3); outside
  v4.1: v4.0's release-sync promotions (47 `release-v4.0` atoms still DRAFT or REVIEW) wait for
  v4.0's own release. Merged into main (owner's standing word); push, tag (order with v4.0.0),
  deploy (DEP) and archive wait for the owner.
- 2026-12-04: **tags** on the owner's "tag both" (spec D636): `v4.1.0` on `main` at a84238f9;
  `v4.0.0` on branch `release-v4.0` at 5a674cb4 (`package.json` 4.0.0 there, no other change),
  marking v4.0 as it stood, its wave 5 (chunk 11b), gates HT, L1, M5, P5 and release gate not
  run; both pushed with `main` and `release-v4.0`. Open: DEP (the owner's deploy); v4.0's open
  work stays on `release-v4.0`. Archive next.
