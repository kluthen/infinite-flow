# Infinite Flow v4.1 — Wave log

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
