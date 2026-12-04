# Infinite Flow v4.1 — Build Plan

> **Archived 2026-12-04.** v4.1 is released: tagged `v4.1.0` on `main` at a84238f9 (spec
> D636). Live summary: [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410).
> Relative links were written from `specs/versions/v4/`; the links to v3's build workflow were
> repaired to resolve from here.

Status: released, v8 (2026-12-04): tagged `v4.1.0` on `main` at a84238f9, on the owner's "tag
both", `v4.0.0` tagged on branch `release-v4.0` at 5a674cb4 (spec D636); gate DEP, the owner's
deploy, is the one gate still open. v7 (2026-12-04): wave 4's preflight (df0a16a4) names chunks 12 and 13's capture
atoms and their open points, corrects chunk 12's counts, completes chunks 12–14's atoms, chunk 13's
files and chunks 12 and 14's revisions (chunk 14's from spec D627, D630). v6 (2026-12-04): chunk 8 is 8a only, VexFlow staying at 5.0; 8b parked, gate NB
done, SEC's 8b part not needed (spec D635). v5 (2026-12-04): wave 3's preflight (178d711d) clears gate JD as drift, names
chunks 8–10's capture atoms, completes chunks 9 and 10's atoms and chunk 10's files, and moves
`quantized-doodle`'s exit from the first load to chunk 9. v4 (2026-12-03): chunk 1's Done when met on precache coverage and start-up
weight, not file counts; new M1 and M3 baselines after chunk 1 (spec D634). v3 (2026-12-03): wave 2's preflight (518e9e69) completes chunk 6's atoms, files
and revisions, names chunks 5 and 6's architecture-capture atoms and tightens chunk 5's revisions.
v2 (2026-12-03): approved by the owner (spec D628); O323 and O324 ruled yes
(spec D629, D630); DP done (spec D631); gate V40 replaced: v4.1 starts before v4.0's release,
which finishes on branch `release-v4.0` (spec D632); M0 at b24f2316, M5–M7 by their chunks
(spec D633). v1 (2026-12-03): first draft, from the owner's rulings on the post-v4.0 review
(spec D621–D627).

Written from the [v4.1 master spec](master-spec-v4.1.md) v1.0 draft and the
[post-v4.0 review](../../../docs/review/post-v4.0-review.md) (main 3e3ca67f). No design set: no
chunk changes an interface. Code facts: the review, checked again on 3e3ca67f for this plan by
`codebase-explorer` (paths, lines, atom IDs). The plan follows the build-plan model
(`~/.local/share/dev_team/references/build-plan-model.md`) through the project's
[build workflow](../../versions/v3/build-workflow.md). No data register: no data preflight.


## Read first

- **Behaviour is kept** ([master spec §2](master-spec-v4.1.md#2-behaviour-kept)): every seed gives
  the same phrase, the staff draws the same, every asset stays precached, no data version moves,
  both byte budgets stay. A chunk that finds it cannot keep one of these stops and reports.
- **v4.1 runs beside v4.0's end** (spec D632). v4.0's wave 5 (chunk 11b), its gates HT, L1, M5
  and P5, its release gate and the `v4.0.0` tag run on branch `release-v4.0`, cut from `main`
  b24f2316, which merges into `main` after the tag. v4.1's waves merge into `main` as usual and
  never into `release-v4.0`; nothing here changes v4.0's records. A fix that matters to both sides
  is cherry-picked by decision.
- **The dependency ranges are already pinned** (gate DP, 75f5a114, merged 2c1b6131); chunk 1
  upgrades from those ranges on purpose.
- **TypeScript 7 is not in v4.1** (spec D621): later, once vue-tsc and typescript-eslint support it.
- **VexFlow stays at 5.0** (spec D635): its 5.11 upgrade is parked until it brings something the
  app uses, on kept branch `v4.1-c8b-vexflow-5.11`.
- **`doc-get` picks this plan by default** once it is on `main` (it takes the highest release).
  For v4.0's wave 5, the driver reads v4.0's plan with `--plan specs/versions/v4/build-plan.md`.

## Gates

| Gate | What | Cleared by | Blocks | Status |
| --- | --- | --- | --- | --- |
| V40 | Replaced (spec D632): v4.1 starts before v4.0's release, which finishes on branch `release-v4.0` | the owner | nothing | replaced (2026-12-03, spec D632) |
| DP | Dependency ranges pinned (caret ranges, `typescript` `~6.0.3`, `vexflow` exact) | the driver, branch `deps-pin-ranges` | chunk 1 | done (2026-12-03, 75f5a114, merged 2c1b6131; spec D631) |
| AP | The owner approves the master spec and this plan | the owner | wave 1 | done (2026-12-03, spec D628) |
| M0 | The baseline figures at b24f2316, the `release-v4.0` branch point (spec D633), in the wave log: M1–M4 and M8 by the driver at wave 1's start; M5, M6 and M7 by chunks 5, 6 and 11 on their base before any change, logged as M0 rows | the driver; chunks 5, 6, 11 | wave 1 (M1–M4, M8); each chunk's Done when | done (2026-12-04: M1–M4, M8 at wave 1; M5, M6, M7 by chunks 5, 6, 11) |
| SEC | `security-advisor` dependency check, before and after: chunk 1's batch, chunk 11's nginx image; chunk 8b's VexFlow not needed (8b parked, spec D635) | `security-advisor` | chunks 1, 11 | done (chunk 1: 2026-12-03, before and after; chunk 11: 2026-12-04, before and after; 8b not needed, spec D635) |
| O323 | VexFlow 5.11 with the font change | the owner | nothing (8b parked) | done (2026-12-03, yes; spec D629); revised by spec D635: 8b parked |
| NB | The notation baselines' diffs reviewed: chunk 8 moves none | the driver | chunk 8's merge | done (2026-12-04, no baseline moved; spec D635) |
| JD | `documentalist` rules at wave 3's preflight whether today's first load breaks `rule_jam_code_loaded_on_demand` (spec D623) | `documentalist` | chunk 10's Revisions line (the chunk runs regardless) | done (2026-12-04, drift; preflight 178d711d) |
| PB | Branch `perf-investigation` deleted, chunk 5 having confirmed variant B is not adopted (spec D624) | the driver | nothing | done (2026-12-03, branch at 11e94120 deleted, local only) |
| O324 | The lexicon's source-file paths | the owner | chunk 14's paths half | done (2026-12-03, yes; spec D630) |
| TAG | `v4.1.0` tagged, ordered with `v4.0.0` | the owner | DEP | done (2026-12-04: `v4.1.0` on `main` a84238f9, `v4.0.0` on `release-v4.0` 5a674cb4, both pushed; spec D636) |
| DEP | The VPS runs the precompressed image (runbook on the VPS; Caddy untouched) | the owner's go | nothing (after the tag) | open |

## Waves

| Wave | Chunks | Waits for | Status |
| --- | --- | --- | --- |
| 1 | 2 The harness opens or fails fast · 3 Playwright lanes and one build per harness · 4 One config per tool | M0 (M1–M4, M8); P1 (wave 1's preflight) | merged (2026-12-03) |
| 2 | 1 The safe dependency batch · 5 The rhythm memo bounded · 6 The worker's reply trimmed · 7 The boot order | Wave 1 merged; SEC (1); M5, M6 taken by chunks 5, 6 | merged (2026-12-04) |
| 3 | 8 Notation fonts as files · 9 Upgrade steps on demand · 10 Jam's host wiring out of the first load · 11 Precompressed assets | Wave 2 merged; SEC (11); JD at the preflight; M7 taken by chunk 11 | merged (2026-12-04) |
| 4 | 12 The application layer · 13 One validation kit · 14 Lexicon text without internal references | Wave 3 merged | merged (2026-12-04) |

The [release gate](#release-gate) follows wave 4. κ = 1, strictly
([workflow deltas](#workflow-deltas)). Order inside each wave is by number. Wave 1 comes first
because it makes every later gate cheaper and steadier; chunk 1 waits for wave 2 because its
formatter upgrade may touch files wave 1 changes; chunk 12 follows chunk 10, which moves the same
Jam host files.

```mermaid
flowchart LR
  M0{{M0: baselines}}
  SEC{{SEC: dependency checks}}
  JD{{JD: Jam drift ruling}}
  PB{{PB: perf-investigation deleted}}
  subgraph W1[Wave 1]
    K2[2 Harness open]
    K3[3 Lanes, builds]
    K4[4 One config per tool]
  end
  subgraph W2[Wave 2]
    K1[1 Dependency batch]
    K5[5 Memo bounded]
    K6[6 Reply trimmed]
    K7[7 Boot order]
  end
  subgraph W3[Wave 3]
    K8[8 Fonts as files]
    K9[9 Upgrade steps on demand]
    K10[10 Jam wiring out]
    K11[11 Precompressed]
  end
  subgraph W4[Wave 4]
    K12[12 Application layer]
    K13[13 Validation kit]
    K14[14 Lexicon text]
  end
  M0 --> W1
  W1 --> W2
  SEC --> K1
  K5 --> PB
  W2 --> W3
  SEC --> K11
  JD --> K10
  W3 --> W4
  K10 --> K12

```

## Workflow deltas

The [build workflow](../../versions/v3/build-workflow.md) holds for v4.1 with release name `v4.1`: wave
branches `v4.1-w<n>` in `/home/bastien/work/infinite_flow-v4.1-w<n>`, chunk branches
`v4.1-c<id>-<slug>` in `/home/bastien/work/infinite_flow-v4.1-c<id>`. v4.1's own:

- **One chunk open at a time** (κ = 1, strict, as v4.0's spec D606): a chunk is open from its
  dispatch until it has merged into the wave branch or left the wave by a recorded decision; a
  built chunk waiting on a gate (NB, an owner check) still counts. Gate work that is not a chunk
  may run beside it; a second chunk never does.
- **Corpus guard** (chunk level) for chunks 5, 6, 12 and 13: the replay-key corpora
  (`tests/fixtures/replay-keys/`), the cold-generation goldens and the v3.2 backing and file corpus
  (`tests/fixtures/sessions/v3.2-backing-and-files/`) run unchanged.
- **Every chunk's gain is measured** by the method its Done when names, against M0; figures go in
  the wave log and the wave's merge commit. Byte and count figures gate; a time figure is recorded
  with machine and date and never gates on its own (the machine is shared).
- **The quality command changes in wave 1.** Chunk 3 rewrites `test:e2e`, the pregeneration lane
  and the harness builds; from wave 1's gate on, `npm run quality` is the command chunk 3 leaves,
  and `docs/testing.md` and the `README.md` quality-gate table say what it runs.
- **Formatting.** Chunk 1's prettier upgrade lands with a `npm run format` pass in its own commit's
  diff; a file it reformats that a later chunk of wave 2 changes is resolved at that chunk's merge,
  like a shared list.
- **Intent.** Every chunk that moves or splits code keeps each `@spec-link` and `@test-link`
  directly above its function or test. Captures before code, at the wave preflight; Revisions at
  the wave sync; CONTRACT bumps as `documentalist`'s sync decides. Tooling, test plumbing and
  deployment chunks (2, 3, 4, 11) carry no atoms (ATD covers business behaviour only).
- **Spec text the chunks move:** chunk 5 makes `spec-writer` reword
  [generative-process.md](../../generative-process.md) §8 ("The memo never evicts") at wave 2's
  sync (spec D622); chunk 5 rewords `docs/phrase-workspace.md` ("never evicts an entry") itself.
- **Dependency changes** (chunks 1, 11) follow skill `dependency-gating-protocol`: gate SEC
  before the change, `security-advisor` again after it, `.tech` updated for the nginx image.
- **Area documents:** `docs/testing.md` (chunks 2, 3, 4), `docs/generation-latency.md` (chunks 5,
  6), `docs/storage.md` (chunks 9, 13), `README.md` (chunks 3, 8, 11, 12: quality table, fonts,
  serving, directory boundaries).
- **Wave log:** `wave-log-v4.1.md` beside this plan, the wave driver's (created at wave 1's start).

## Measurements and hand checks

Every figure is taken at M0 (b24f2316, the `release-v4.0` branch point, spec D633; M5, M6 and M7 by
chunks 5, 6 and 11 on their base before any change) and again at the gate of the wave named.

### M1 — The start-up figure

All start-up JavaScript and the entry file (the existing start-up measurement), against the
review's 401,018 B on 3e3ca67f and the 409,600 B budget. Every wave gate; wave 3 expects at least
−40,000 B (chunks 9 and 10).

### M2 — The path to the first staff

The engraver chunk plus the font files it loads, raw, gz (level 6) and br (level 11), from the
build output. Review: 735 kB raw, 392 kB gz. Wave 3's gate (chunk 8): about −200 to −225 kB gz.

### M3 — The precache

File count and total raw, gz and br size of the service-worker precache list, from the build
output. Review: 75 files, 2.15 MB raw, 887 kB gz, 811 kB br. Every wave gate. From chunk 1 on,
count comparisons use chunk 1's 58 files (Rolldown merges the entry's shared chunks, spec D634);
M0's 75 stays the record.

### M4 — Gate cost

From one `npm run quality` log: harness builds (count; 8 today, 2 after chunk 3), end-to-end tests
run per lane (count), and wall times of the whole run, of each end-to-end lane and of the unit
tests (248 s in the review's logs), on an idle machine. Waves 1 and 2.

### M5 — The worker's heap

Chunk 5's measurement script: the worker's rhythm memo with every one of the 324 settings visited
in turn, its retained size (745 MiB today) and the largest entry. Wave 2's gate.

### M6 — The worker's reply

Bytes of the serialised reply for the heaviest setting (about 103 kB today) and for the median
setting. Wave 2's gate.

### M7 — The wire

The first load's transferred bytes from a local container of the production image, by `curl` with
`Accept-Encoding: br` and with `gzip` over the start-up files, the engraver and the fonts. Wave
3's gate (chunk 11): about −14% on the first load.

### M8 — Flakiness

Over three `npm run quality` runs on the shared machine: tests that failed, tests the flaky report
lists as passed on retry, and harness opens that hit their bound. Wave 1's gate, then every gate.

### Hand checks

- **HN** (chunk 8, the driver): the densest phrase and the notation sheet's symbols at the
  reference laptop's size, compared with v4.0 side by side; no empty box.

## Chunks

### Chunk 1 — The safe dependency batch

Status: merged (w2, a7ff7d81)
Record: b1255b31 (bump), a409307d (`.tech`), merged a7ff7d81. SEC pins exactly; overrides kept;
the format pass changed no file. Rolldown 1.3.4 folds 17 start-up chunks into the entry: M1
399,972 B in 1 chunk, M3 58 files, every asset precached (spec D634).
Wave: 2
Depends on: wave 1, SEC
Architecture capture: none

- **Goal:** the review's safe batch, with the toolchain's two security fixes.
- **Scope:** vite 8.4, `@vitejs/plugin-vue` 6.1.1, vue-tsc 3.3.14, vue 3.5.47, vitest and
  `@vitest/coverage-v8` 5.1, vite-plugin-pwa 2.0 (check `sw.js` once), prettier 3.10 with a
  `format` pass, and the patch group (review §3.2). Out: `@vue/test-utils` 2.6, jsdom 31,
  Playwright 1.65, VexFlow 5.11 (parked, spec D635), TypeScript 7, Vue 3.6.
- **Files:** `package.json`, `package-lock.json`, `.tech`; any file prettier reformats; a config
  line a deprecation forces (`css.devSourcemap`).
- **Spec sections:** [§3.2](master-spec-v4.1.md#32-toolchain-and-configuration); items 1, 2.
- **Atoms:** none.
- **Revisions:** none.
- **Done when:** `npm outdated` shows none of the batch behind; `security-advisor` finds no known
  vulnerability in the resolved versions; the built `sw.js` precaches every emitted asset (the
  file count may drop where chunks merge); M1 not above wave 1's figure (spec D634). Chunk 1's
  figures are the new baselines: M1 399,972 B in 1 start-up chunk, M3 58 files.
- **Verification:** chunk checks; the build and `verify:boundaries`; the full quality run is wave
  2's gate.

### Chunk 2 — The harness opens or fails fast

Status: merged (w1, 415f4149)
Record: 6ddb6ece (2a), 661efed2 (2b), merged 415f4149. No deviation; no product code. New
`tests/e2e/harness-open.ts` (`openHarness`, `reloadUntilReady`) and `harness-open.spec.ts`;
`tests/e2e/storage-idle.ts` (`untilStorageIdle`, `untilWorkspaceSettled`, `untilNextFrame`);
190 long timeouts removed, 48 kept (measured over 5 s), 16 unmeasured listed in
`docs/testing.md`. ISS-016/017/018 resolved, files removed.
Wave: 1
Depends on: M0
Architecture capture: none

- **Goal:** no end-to-end test hangs on a harness that never boots, and the known flaky causes
  are fixed (review §4.6, P1–P6).
- **Scope:** one `openHarness()` helper with a bound of about 15 s that dumps network and page
  errors on timeout and reloads once on `net::ERR_NETWORK_CHANGED`, used by the four open helpers
  and the 20 direct `goto(WORKSPACE_HARNESS_URL)` calls (P1); `failNextGeneration` holds background
  attempts (P2, ISS-016); `reloadHarness` waits until no transaction is open, and ISS-018 closes
  (P3); the real-time note counts tolerate a range or run serially (P4, ISS-017); positive idle
  signals replace the 43 fixed 300 ms sleeps (P5); long timeouts only for the tests over 5 s (P6).
  Out: Playwright's config (`retries`, the report: chunk 3); moving any spec.
- **Files:** `tests/e2e/storage/storage-helpers.ts`, `tests/e2e/release/harness-helpers.ts`,
  `tests/e2e/audio/audio-harness-helpers.ts`, `tests/e2e/controller/controller-helpers.ts`, a new
  shared open helper under `tests/e2e/`, the specs that call them or sleep; the three issue files
  `issues/Ref_20261104_e2e_injected_failure_flaky_under_load.md`,
  `issues/Ref_20261110_e2e_harness_load_timeout_under_load.md`,
  `issues/Ref_20261113_e2e_keep_mine_row_back_after_reload.md`, `issues/README.md`;
  `docs/testing.md`.
- **Spec sections:** [§3.1](master-spec-v4.1.md#31-test-reliability-and-gate-cost); items 1, 7.
- **Atoms:** none (test plumbing; every `@test-link` stays above its test).
- **Revisions:** none.
- **Done when:** a test that points the harness at a dead URL fails within its bound with the
  network log in its output; no fixed `waitForTimeout(300)` is left in the storage specs (grep);
  `test.setTimeout` above 60 s remains only on tests measured over 5 s (grep against M4's
  durations); ISS-016, ISS-017 and ISS-018 are closed with their fix named; M8 at wave 1's gate
  shows no harness open past its bound.
- **Verification:** chunk checks; the specs it changes, each run three times.
- **Split rule:** 2a the open helper and its callers (P1, P6); 2b P2 to P5 and the issues.

### Chunk 3 — Playwright lanes and one build per harness

Status: merged (w1, 2f6909a8)
Record: 5986cfbd, merged 2f6909a8. Projects `e2e` (125 files, 824 tests; a11y, notation and 5
measure specs excluded by name), a11y, notation, `pregeneration` (113 harness-reaching specs, 779
tests, port 4176 serving `pregeneration.html`, Chromium maps 4175 → 4176); `retries: 1`, flaky
tests shown in the summary; `tests/unit/scripts/playwright-lanes.spec.ts` checks the folder against
`--list`. Also touched `vite.workspace-harness.config.ts`; `VITE_HARNESS_PREGENERATION` removed.
Wave: 1
Depends on: M0
Architecture capture: none

- **Goal:** the end-to-end suite runs from its folder with its lanes as Playwright projects, each
  harness built once per quality run, and retries reported rather than hidden.
- **Scope:** `test:e2e` from `tests/e2e` with `testIgnore` for the measure, accessibility and
  notation specs, replacing the 108-path list (review §4.4); the accessibility and notation lanes
  as projects; the pregeneration lane as a project on its own flagged harness port, run once per
  gate, skipping the 11 specs that never reach the workspace harness (spec D626); both harnesses
  built once in `quality`, the webServers only running `vite preview` (review §4.6); `retries: 1`
  with a flaky-tests report that fails the run or is shown in the gate's output. Out: worker count
  changes (a later measurement); any spec's content.
- **Files:** `playwright.config.ts`, `package.json` (scripts), `tests/e2e/workspace-harness/main.ts`
  (only if the flag needs a second entry point), `docs/testing.md`, `README.md` (quality-gate
  table).
- **Spec sections:** [§3.1](master-spec-v4.1.md#31-test-reliability-and-gate-cost); items 1, 7.
- **Atoms:** none.
- **Revisions:** none.
- **Done when:** a quality run's log shows 2 harness builds (M4; 8 at M0); the default lane runs
  every spec file under `tests/e2e` not excluded by name, checked by a test that lists the folder
  against Playwright's `--list`; the pregeneration project runs the harness-reaching specs once
  with the flag on; the end-to-end wall time for both lanes is recorded against M0's 7 to 8.5 min
  (expected about −1 min).
- **Verification:** chunk checks; one full `test:e2e` run with `--list` and one real run (this
  chunk's point).

### Chunk 4 — One config per tool

Status: merged (w1, af76545e)
Record: 530c197f (4a), abd36942 (4b), merged af76545e. Prettier `prettier .` with
`.prettierignore`; one `vitest.config.ts` (projects unit, unit-dom, perf, sweep,
my-instrument-sweep, measure-sweep) over `vite.shared.ts`; builds byte-identical; test counts
unchanged (unit 10,745); unit wall 163 s (M0 248 s). Deviations: unit split into `unit` (node)
and `unit-dom` (jsdom); 14 specs carry `// @vitest-environment jsdom`.
Wave: 1
Depends on: M0
Architecture capture: none

- **Goal:** one prettier list, one Vitest config over one shared Vite base, and unit tests in
  `node` unless they need the DOM.
- **Scope:** `prettier . --check` with a `.prettierignore`; one `vitest.config.ts` with projects
  (unit, perf, sweep, My instrument sweep, measure sweep) over a shared base carrying the `@`
  alias, `appVersionDefine` and `lexiconWordsPlugin` for the three Vite configs; `node` as the
  default environment with `jsdom` per folder (review §4.4, §4.6). Out: the replay-key recorders,
  the boundary lists, stale files (master spec §5).
- **Files:** `vitest.config.ts`, `vitest.perf.config.ts`, `vitest.sweep.config.ts`,
  `vitest.my-instrument-sweep.config.ts`, `vitest.measure-sweep.config.ts`, `vite.config.ts`,
  `vite.notation-harness.config.ts`, `vite.workspace-harness.config.ts`, a shared base module,
  `.prettierignore`, `package.json` (scripts), `docs/testing.md`.
- **Spec sections:** [§3.1](master-spec-v4.1.md#31-test-reliability-and-gate-cost),
  [§3.2](master-spec-v4.1.md#32-toolchain-and-configuration); items 1, 2.
- **Atoms:** none.
- **Revisions:** none.
- **Done when:** `format` and `format:check` name no file list; four Vitest config files are gone
  and every former script runs its project with the same test count (M4 counts before and after);
  the build output is byte-identical to before the chunk; unit-test wall time is recorded against
  M0's 248 s (expected well under, the environment being 34% of it).
- **Verification:** chunk checks; every Vitest project once.
- **Split rule:** 4a prettier and the shared configs; 4b the `node` default environment.

### Chunk 5 — The rhythm memo bounded

Status: merged (w2, 77ad82a7)
Record: 669ce19b (capture), 455e97d9, merged 77ad82a7. Size-estimated LRU, cap = the entry in use
plus 104,857,600 B; M5 916.4 MiB before (this method's M0) → 75.2 MiB at the end, 145.9 MiB peak
(bound 215.8 MiB); outputs identical (corpus guard passes). Gate PB cleared.
Wave: 2
Depends on: wave 1
Architecture capture: DRAFT atom `module_rhythm_domain_memo_bound`: the memo's bound: how an
entry's size is counted, the exact cap (the setting in use plus about 100 MiB), what "the setting
in use" means, the eviction order and whether a hit refreshes recency, and what a prewarm or a
revisit does after an eviction (spec D622). The chunk owner settles its open points and captures
it before code.

- **Goal:** the worker's memory stays bounded with every output unchanged (review §2.1).
- **Scope:** a size-bounded LRU in the canonical rhythm-domain memo; the setting in use is never
  evicted; a revisit rebuilds the entry identically; a measurement script for M5; the variant-B
  check (review §2.0) restated in the wave log, which clears gate PB. Out: the tie key (master spec
  §5), pre-warming the next Vary step.
- **Files:** `src/domain/generation/orchestration/canonical-rhythm-domain.ts`, the worker's prewarm
  call site under `src/generation-worker/`, their unit tests, a script under `scripts/` with its
  `package.json` entry, `docs/generation-latency.md`, `docs/phrase-workspace.md`.
- **Spec sections:** [§3.3](master-spec-v4.1.md#33-generation-worker); items 1, 6.
- **Atoms:** `entity_rhythm_candidate_domain`, `module_generation_prewarm`,
  `module_ranked_candidate_ordering` (kept true).
- **Revisions:** `module_generation_prewarm` drops "The worker's memo keeps every domain it
  builds" (and what it concludes from it about session mode's prewarm);
  `entity_rhythm_candidate_domain`'s "built once per canonical domain" becomes built once per
  canonical domain while that domain stays in the memo; spec D442's premise is superseded by spec
  D622.
- **Done when:** M5 with every setting visited stays within the cap plus the largest entry (745 MiB
  at M0); a unit test fills the memo past the cap and finds the setting in use kept and a rebuilt
  entry identical to the evicted one; the corpus guard passes; warm generation time is recorded
  against `docs/generation-latency.md`'s figures.
- **Verification:** chunk checks; the corpus guard; M5.

### Chunk 6 — The worker's reply trimmed

Status: merged (w2, 82ece29d)
Record: d73a93e4 (capture), 09d20340, merged 82ece29d. Index, not hash; trim at the worker
boundary only (`toGenerationWorkerReply`); harmony identity and the rhythm's bars kept. M6
heaviest 130,214 → 30,385 B (−76.7%), median 63,911 → 15,498 B; replay JSON byte-identical.
Wave: 2
Depends on: wave 1
Architecture capture: DRAFT atom `api_generation_worker_reply`: the worker reply's wire shape:
what replaces the identity strings in `provenance` and `diagnostics.windows[i]` (an index or a
hash), which identities go, whether the trim happens at the worker boundary only or in the domain
types, and how the replay report keeps its JSON. The chunk owner settles these open points and
captures it before code.

- **Goal:** the worker stops sending what the page discards (review §2.2).
- **Scope:** the reply carries a candidate index or hash instead of the two repeated identity
  strings; the page's validation and freezing follow; the replay report gets what it needs. Out:
  what the page keeps (`session-history.ts`, `kept-session-body.ts` keep the harmony provenance as
  now). Constraint: the selected rhythm's bars (`provenance.rhythm.bars`) keep travelling in the
  reply, since the rhythm lock reads them (`src/session/rhythm-lock-session.ts`,
  `lockedBarsOfOutcome`).
- **Files:** `src/generation-worker/generation-worker-protocol.ts`, the worker's reply builder under
  `src/generation-worker/`, `src/generation-worker/phrase-replay-report.ts`,
  `src/session/rhythm-lock-session.ts` (reader of the rhythm's bars), their unit tests,
  `docs/generation-latency.md`.
- **Spec sections:** [§3.3](master-spec-v4.1.md#33-generation-worker); items 1, 2.
- **Atoms:** `entity_generation_diagnostics`, `module_generation_worker_protocol`,
  `service_headless_phrase_replay`, `module_session_rhythm_lock`.
- **Revisions:** `entity_generation_diagnostics` if it states the identities travel in the reply;
  `service_headless_phrase_replay`'s "raw outcome verbatim" wording if replay's JSON changes;
  `service_generation_window_search` only if the domain diagnostics drop identities.
- **Done when:** M6 shows the heaviest setting's reply at about −65% (103 kB at M0) and no identity
  string in it; the selected rhythm's bars still reach the page and the rhythm lock reads them
  unchanged; `npm run replay:phrase` gives the same JSON as before for a recorded key; the corpus
  guard passes.
- **Verification:** chunk checks; the corpus guard; M6.

### Chunk 7 — The boot order

Status: merged (w2, 6e6c399a)
Record: 2f1a77da, merged 6e6c399a. Engraver import in `main.ts` before the saved-data read;
`registerSW` on the first staff, idle or a 10 s fallback (`src/service-worker-registration.ts`,
`src/notation/first-staff-drawn.ts`). M1 400,663 B (+691 B of boot code), M3 58 files.
Wave: 2
Depends on: wave 1
Architecture capture: none

- **Goal:** on a first visit, the first staff stops competing with the precache download and
  stops waiting on the mount (review §1.4, §1.5).
- **Scope:** `registerSW` once the first staff is engraved or on idle, whichever comes first,
  with a fallback timer; `loadVexflowEngraver()` started in `main.ts` beside the saved-data read,
  the shell's call kept as a no-op re-entry. Out: what is precached.
- **Files:** `src/main.ts`, `src/components/workspace/WorkspaceShell.vue`, the service-worker
  registration's unit test, `tests/e2e/release/offline-and-fonts.spec.ts` (if it waits on the
  registration).
- **Spec sections:** [§3.4](master-spec-v4.1.md#34-first-load), [§2](master-spec-v4.1.md#2-behaviour-kept); items 1, 5.
- **Atoms:** none found by the review (the precache atoms require precaching, not its timing);
  the wave preflight confirms.
- **Revisions:** none.
- **Done when:** the offline journey passes; a Playwright trace of a cold first visit shows the
  engraver request starting before the shell mounts and the precache starting after the first
  staff (recorded in the wave log, time to first staff against M0 on the same machine).
- **Verification:** chunk checks; `offline-and-fonts.spec.ts`.

### Chunk 8 — Notation fonts as files

Status: merged (w3, ae234588)
Record: b0b25b87, 4b929625 (capture), e2b2f3ee (8a), merged ae234588. Subset "Infinite Flow
Music" (296 glyphs, 43,408 B) and Academico (22,704 B) as woff2 through `vexflow/core`; M2
409,796 / 162,468 gz / 144,627 br (−230 kB gz); M3 60 files; no baseline moved; HN identical.
8b parked on branch `v4.1-c8b-vexflow-5.11` (spec D635).
Wave: 3
Depends on: wave 2, NB
Architecture capture: DRAFT atom `module_notation_font_loading`: how the engraver loads its fonts:
`vexflow/core`, the woff2 assets through `FontFace`, the music font's subset and how it is
produced, and what "the fonts are loaded" means for the layout preflight. The chunk owner settles
its open points and captures it before code.

- **Goal:** the music font travels as a small woff2 subset instead of base64 inside the engraver
  (review §1.1).
- **Scope:** on VexFlow 5.0, import `vexflow/core`; Bravura subset to the glyphs the app draws (the subset's glyph
  list generated from the engraver's use, with the OFL licence checked), Academico as woff2 (the
  grounding found no bold weight set in the notation code: drop the bold face if unused); fonts
  hashed and precached; the engraving still waits for them. Out: the text fonts; VexFlow 5.11 and
  its re-baseline (8b), parked, spec D635, on kept branch `v4.1-c8b-vexflow-5.11` (4af60deb,
  3eaddbf4).
- **Files:** `src/notation/vexflow-engraver.ts`, the font assets and the subset script under
  `scripts/`, `vite.config.ts` (precache patterns, only if woff2 is not covered), the notation
  unit tests, `tests/e2e/release/offline-and-fonts.spec.ts`, `README.md`.
- **Spec sections:** [§3.4](master-spec-v4.1.md#34-first-load), [§2](master-spec-v4.1.md#2-behaviour-kept); items 2, 4, 5.
- **Atoms:** `module_notation_layout_preflight`, `module_session_display_fit`,
  `module_idle_fit_round`, `module_session_staff_engraving_outcomes`.
- **Revisions:** the four atoms wherever they name the embedded fonts or `vexflow/bravura`; the
  800 KiB engraver budget's wording if an atom states the chunk's content.
- **Done when:** M2 shows −200 kB gz or more against M0 (392 kB gz); M3's precache shrinks by the
  same order; `verify:boundaries` passes with the 800 KiB budget; no notation baseline moves;
  hand check HN finds no empty box; the offline journey passes.
- **Verification:** chunk checks; `npm run test:notation`; HN; M2.
- **Split rule:** 8a only (the fonts and the subset on VexFlow 5.0); 8b parked (spec D635).

### Chunk 9 — Upgrade steps on demand

Status: merged (w3, 15622351)
Record: 4b1f8a90 (capture), 008d7d1c, merged 15622351. Steps imported only for data versions
1–4 (abort, import, retry); fresh install builds the stores directly. M1 354,251 B (−46,767 B
against M0); M3 70 files (+10 lazy chunks, all precached); records and data version unchanged.
Wave: 3
Depends on: wave 2
Architecture capture: DRAFT atom `module_database_upgrade_step_loading`: the database's
upgrade-step loading: the stored version read first, the steps imported only below the current
version, and how that holds against `versionchange` and the outdated-tab rules. The chunk owner
settles its open points and captures it before code.

- **Goal:** the kept-session readers leave the first load (review §1.2).
- **Scope:** `database.ts` reads the stored version and `import()`s the four steps only when an
  upgrade is due; a fresh install and a current database never load them. Out: any data version,
  lazy per-body upgrades (master spec §5). `quantized-doodle` reaches the first load through the
  v5 step's body reader, so it leaves the first load with this chunk, not chunk 10.
- **Files:** `src/storage/database.ts`, `src/storage/migrations/kept-sessions-v2.ts`,
  `kept-sessions-v4.ts`, `presets-and-kept-sessions-v5.ts`, `settings-v3.ts` (only if their export
  shape changes), the storage unit tests, `docs/storage.md`.
- **Spec sections:** [§3.4](master-spec-v4.1.md#34-first-load), [§2](master-spec-v4.1.md#2-behaviour-kept); items 3, 10.
- **Atoms:** `module_kept_session_codec`, `module_on_device_database`, `entity_kept_session_record`,
  `rule_outdated_tab_reads_what_it_can`, `rule_outdated_tab_stops_saving`, the four upgrade-step
  atoms `module_kept_session_upgrade_step` (STABLE), `module_settings_upgrade_step` (STABLE),
  `module_kept_session_jam_upgrade_step`, `module_presets_and_kept_sessions_upgrade_step` (the
  STABLE two name `PRODUCTION_MIGRATIONS`).
- **Revisions:** `module_kept_session_codec` ("loads at start-up" becomes: loads when an upgrade is
  due or a kept session is read); `module_on_device_database` if it names the steps' loading; the
  four upgrade-step atoms where they name `PRODUCTION_MIGRATIONS` or the step list. The STABLE
  atoms in CONTRACT (codec, database) change interface wording only: no CONTRACT bump (the
  preflight's view).
- **Done when:** M1 drops by 25 kB or more against M0, the readers and `quantized-doodle` absent
  from the start-up files (this gain overlaps chunk 10's);
  unit tests open a v2, v3, v4 and v5 database and a current one and find the same records as
  before; the outdated-tab specs pass; startup read time with 500 sessions recorded against
  `docs/storage.md`'s 23–37 ms.
- **Verification:** chunk checks; the storage and outdated-tab end-to-end specs; M1.

### Chunk 10 — Jam's host wiring out of the first load

Status: merged (w3, 555db48d)
Record: 42a69a7a (capture), da14eaa0 (10a), 5c7c6d88 (10b), merged 555db48d. Jam's host behind
`loadJamMode` through a first-load seam (`use-jam-host-seam.ts`); 15 modules checked absent by
`verify-boundaries`. M1 337,933 B (−16,318 B; chunk 9 took the overlap; with chunk 9, −63,085 B).
Wave: 3
Depends on: wave 2, JD (Revisions only)
Architecture capture: DRAFT atom `module_jam_host_seam`: the Jam host's seam: what the shell keeps
(the mode switch) and what moves behind `loadJamMode`. The chunk owner settles its open points
and captures it before code.

- **Goal:** the first load holds the mode switch and nothing else of Jam's (review §1.3, spec
  D623).
- **Scope:** the host and doodle wiring (`use-jam-host`, `use-kept-doodle-phrase`,
  `use-jam-idle-cue`, `use-fresh-jam`, `KeptDoodleStaff`, `use-jam-settings`, and the smaller
  modules the review names) loaded behind `loadJamMode`. Out: `quantized-doodle`, which leaves the
  first load with chunk 9 (the v5 upgrade step's body reader brings it); moving the files to the
  application layer (chunk 12); the boundary check's extension (chunk 12c).
- **Files:** `src/components/workspace/load-jam-mode.ts`, `use-jam-host.ts`,
  `use-kept-doodle-phrase.ts`, `use-jam-idle-cue.ts`, `use-fresh-jam.ts`, `use-jam-settings.ts`,
  `KeptDoodleStaff.vue`, `WorkspaceShell.vue`, `ScorePanel.vue`, `use-workspace-mode.ts`,
  `use-review-jam-code.ts`, `src/components/workspace/ReviewArea.vue` (its `loadJamMode` use), the
  smaller modules the capture rules Jam's (candidates: `use-jam-bar.ts`, `review-jam-ports.ts`,
  `use-jam-pregeneration.ts`, `jam-pregeneration.ts`, `use-kept-doodle-host.ts`,
  `use-kept-doodle-jam.ts`, `use-jam-view-props.ts`, `jam-session-cue.ts`, the tap-in host), their
  unit tests.
- **Spec sections:** [§3.4](master-spec-v4.1.md#34-first-load); items 3, 10.
- **Atoms:** `rule_jam_code_loaded_on_demand`, `module_jam_code_boundary`,
  `module_saved_data_loader` (STABLE, in CONTRACT, names `useJamSettings`), `module_workspace_mode`,
  `module_jam_settings`.
- **Revisions:** none: gate JD found drift, and the chunk restores the atoms' truth. Wording at the
  sync: `module_saved_data_loader`, `module_workspace_mode`, `module_jam_settings`, and
  `module_kept_doodle`, `module_jam_session_end`, `module_jam_idle_notes` where they name
  `use-jam-host` or `use-fresh-jam`.
- **Done when:** M1 drops by 18 kB or more against wave 2's figure, `quantized-doodle` excluded
  (chunk 9's gain; the two overlap); no module of the list is in the
  start-up files (build manifest); the Jam end-to-end specs pass.
- **Verification:** chunk checks; the Jam end-to-end specs; M1.
- **Split rule:** 10a the host composables; 10b the kept doodle's staff and phrase.

### Chunk 11 — Precompressed assets

Status: merged (w3, e3508659)
Record: 1154f542, a9844b03 (`.tech`), merged e3508659. Build-time `.br`/`.gz`; nginx 1.30.8 with
`ngx_http_brotli_static_module` (pinned digests). M7 start-up files −13.4% (br); with the
engraver −15.5%; with the incompressible woff2 fonts −9.6%. Caddy untouched.
Wave: 3
Depends on: wave 2, SEC
Architecture capture: none

- **Goal:** the app's own container serves build-time `.br` and `.gz` files (review §1.6, spec
  D625).
- **Scope:** a build step writing `.gz` (level 9) and `.br` (level 11) beside each compressible
  asset with Node's own zlib (no new package); nginx `gzip_static on` and `brotli_static on` in an
  image with the brotli module (a vetted base image or module, gate SEC), on-the-fly gzip kept as
  the fallback. Out: the shared Caddy (`deploy/vps/infinite-flow.caddy` unchanged); deploying (gate
  DEP).
- **Files:** `Dockerfile`, `docker/nginx.conf`, a script under `scripts/`, `package.json` (the
  build script), `.tech`, `README.md` (serving), `docs/release/` checklist if it names the image.
- **Spec sections:** [§3.5](master-spec-v4.1.md#35-serving); item 9.
- **Atoms:** none.
- **Revisions:** none.
- **Done when:** M7 against a local container: `Content-Encoding: br` on the hashed assets with
  `Accept-Encoding: br`, gzip otherwise, and the first load's transfer −12% or more against M0;
  `security-advisor` finds the image clean; Caddy's file unchanged in the diff.
- **Verification:** chunk checks; a local `docker build` and run with M7.

### Chunk 12 — The application layer

Status: merged (w4, 1e01f917)
Record: 86c279ec (capture), fbfcdcb1 (12a), bfd97fe6 (12b), 92bbc3b5 (12c), merged 1e01f917.
Application layer `src/workspace/` (`session/`, `pregeneration/`, `jam-host/`), neutral module
`src/shared/`; direction rule in `verify-boundaries` (type-only imports count); 27 bound `use-*`
left of 127; M1 337,926 B.
Wave: 4
Depends on: wave 3 (chunk 10)
Architecture capture: DRAFT atom `module_application_layer`: the application layer's directory,
what moves there (session controller, session sides, pregeneration, Jam host), the neutral types
module, and the import direction rule (storage, Jam, audio, MIDI and notation never import
`src/components/`). Open points: the directory's name and layout; the neutral module's place and
whether it holds `control-options`' run-time values; whether type-only imports count; how Jam's
`.vue` files comply; whether Jam and the application layer may import each other, and which way;
whether the loaders and seams count as application code; which `use-*` composables stay. The
chunk owner settles them and captures before code.

- **Goal:** `src/components/workspace` holds components; the application code has its own home
  and an enforced direction (review §4.2).
- **Scope:** the shared types (`workspace-session-controller-types.ts`, `review-types`,
  `control-options`) to a neutral module; Jam's imports from components brought under the rule
  (value imports sit in 6 Jam files, 4 of them `.vue`: shared controls, notation helpers, the
  review's played-notes lane and staff style, `jam-cue-ids`; how they comply is a point the
  capture decides); the rule in `verify-boundaries`; then the moves, the lazy-load fences in
  `eslint.config.js` following them. Out: splitting oversized files (master spec §5); any behaviour.
- **Files:** `src/components/workspace/*.ts` (127 files, moved, not rewritten), the new directory,
  `src/storage/records/setting-defaults.ts`, the Jam files importing components (8 files, 21
  imports),
  `scripts/verify-boundaries.mjs`, `eslint.config.js`, the moved files' tests, `README.md`
  (directory boundaries).
- **Spec sections:** [§3.6](master-spec-v4.1.md#36-structure); items 1, 10.
- **Atoms:** `module_jam_code_boundary`, `module_jam_host_seam`, `module_lexicon_single_source`,
  `module_on_device_database`, `module_session_code_boundary`, `rule_jam_code_loaded_on_demand`.
- **Revisions:** path references in 53 ARCHITECTURE atoms (18 of them STABLE: path-only edits,
  behaviour kept); `module_jam_host_seam`'s host list and its check; `README.md`'s directory
  boundaries; every moved `@spec-link`/`@test-link` checked at the sync.
- **Done when:** `verify:boundaries` fails on a test fixture that imports `src/components/` from
  `src/storage/`, and passes on the tree; no `.ts` file outside `use-*` composables bound to a
  component stays in `src/components/workspace` (count recorded against 127); M1 within ±1 KB of
  wave 3's figure; the corpus guard passes.
- **Verification:** chunk checks; the corpus guard; `verify:boundaries`.
- **Split rule:** three parts: 12a the neutral types and the rule; 12b the controller, session
  sides and pregeneration; 12c the Jam host, with Jam's first-load check widened to it.

### Chunk 13 — One validation kit

Status: merged (w4, 8beec5a8)
Record: 682a775e (capture), ae3cbb5a (13a), dfec2526 (13b), merged 8beec5a8. Kit
`src/domain/validation/record-shape.ts` (no imports; throw and per-field fallback modes); 7 of the
9 further guards migrated (carry-in, quantized-doodle wait); src/ net −159 lines; M1 338,937 B.
Wave: 4
Depends on: wave 3
Architecture capture: DRAFT atom `module_record_validation_kit`: the validation kit's place in
the library set, its two modes (throw; per-field fallback) and its vocabulary. Open points: its
folder and name in the library set; the vocabulary and error types; the fallback mode's shape;
which of the 9 further guards (below) migrate in this version. The chunk owner settles them and
captures before code.

- **Goal:** one kit replaces the private copies of "plain object, exact keys, typed fields"
  (review §4.3).
- **Scope:** the kit, grown from `kept-record-shape.ts`'s; call sites migrated one by one
  (`settings-record.ts`, `preset-record.ts`, `kept-record-shape.ts`, `jam/jam-settings.ts`,
  `my-instrument-record-read.ts`, `request-rhythm-lock.ts`, `steering-block.ts`,
  `midi-export-input.ts`, `musicxml-export-input.ts`, `generation-worker-protocol.ts`), then the
  further private guards the capture keeps in scope. Every parser keeps its exact result. Out: changing
  which parsers throw and which fall back.
- **Files:** the kit's new module, the files above, their record specs; the further guards:
  `src/storage/record-envelope.ts`, `src/generation-worker/phrase-replay-key-decode.ts`,
  `src/domain/generation/carry-in/carry-in.ts`, `src/domain/doodle/quantized-doodle.ts`,
  `src/domain/figures/figure-levels.ts`, `src/domain/generation/generation-request.ts`,
  `src/domain/chords/chord-families.ts`, `src/domain/presets/key-and-mode-restriction.ts`,
  `src/domain/presets/preset-selection.ts`.
- **Spec sections:** [§3.6](master-spec-v4.1.md#36-structure); items 1, 10.
- **Atoms:** `req_on_device_storage`, `entity_kept_session_record`, `module_kept_session_codec`
  (STABLE; names `kept-record-shape.ts`'s checks), `entity_session_option_records`,
  `entity_player_preset_record`, `entity_my_instrument_record`, `module_saved_data_loader`,
  `module_jam_settings`, `entity_request_rhythm_lock`, `entity_steering_block`,
  `module_generation_worker_protocol`, `api_generation_worker_reply`, `module_on_device_database`,
  `rule_presets_load_tolerantly` (STABLE BUSINESS: the per-field fallback must hold),
  `module_library_code_boundary`.
- **Revisions:** none expected (same behaviour); file references at the sync.
- **Done when:** no private plain-object guard is left in the migrated parsers (grep); the record specs pass unchanged;
  lines removed recorded against the review's −150 to −250; the corpus guard passes.
- **Verification:** chunk checks; the corpus guard.
- **Split rule:** 13a the kit and the storage records; 13b the Jam, worker, export and request
  parsers.

### Chunk 14 — Lexicon text without internal references

Status: merged (w4, ea7a0c6e)
Record: 13c15a87 (test), 88df1176 (IDs, documentalist), 01702a4b (paths, ux-writer), merged
ea7a0c6e. 137 entries' `in_infinite_flow` rewritten, meaning kept; `shown-text.spec.ts` failed
on 47 + 96 entries before, passes after.
Wave: 4
Depends on: wave 3
Architecture capture: none

- **Goal:** the lexicon page shows the player no decision, question or issue ID (spec D627).
- **Scope:** the entries' player-visible text (the `in_infinite_flow` field) rewritten by the
  lexicon's owners (`documentalist`, `ux-writer`) on the chunk's branch; a unit test that fails on
  an ID or a source-file path in any non-Internal entry's shown text (spec D630). Only
  `in_infinite_flow` holds IDs (47 entries) and paths (96); each entry's meaning stays the same.
  The atoms fix structure (template fields and order, related IDs, the 200-character popup), not
  wording. Out: Internal entries; the meaning of any entry.
- **Files:** `docs/music/lexicon.md`, a unit test beside the lexicon parser
  (`parse-lexicon.ts`/`shown-entries.ts`).
- **Spec sections:** [§3.7](master-spec-v4.1.md#37-lexicon-text); item 8.
- **Atoms:** `module_lexicon_single_source`, `req_lexicon_page`.
- **Revisions:** `module_lexicon_single_source` gains the writing rule (no decision, question or
  issue ID and no source path in player-visible text) and its test; `req_lexicon_page` gains the
  matching line (spec D627; O324, D630 for paths). The sync applies them.
- **Done when:** the test finds no match of `\b(?:[DOS]\d{2,4}|ISS-\d+)\b|[Ss]pec decision` in
  shown text (47 entries at M0), nor of source-file paths (96 entries at M0); the lexicon end-to-end specs
  pass.
- **Verification:** chunk checks; the lexicon specs.

## Release gate

After wave 4's gate, on the merged code, as the
[build workflow](../../versions/v3/build-workflow.md#release-gate) says: `docs/release/v4.1-release-notes.md`
with one row per item of [master spec §6](master-spec-v4.1.md#6-definition-of-done) and its
evidence, and a figures table M1 to M8 against M0; `npm run quality` on an idle machine and
`npm run lint:links`; the release sync; `package.json` at 4.1.0; the tag only on the owner's go.
Gate PB is cleared by then. Deploying is gate DEP, on the owner's go. After the tag, `spec-writer`
archives v4.1's working records.

**State (2026-12-04):** release notes, `npm run quality`, `lint:links`, the release sync and
`package.json` 4.1.0 done (wave log, Release); tagged `v4.1.0` on `main` a84238f9 (spec D636);
DEP open.

## Archiving-pass addendum (2026-12-04)

New text, written when this plan was archived. "Read first" says `doc-get` picks this plan by
default once it is on `main`. Archived, it no longer does: `doc-get` now defaults to v4.0's
[build plan](../../versions/v4/build-plan.md) (the highest-versioned live plan), its wave log and
master spec beside it. This plan is read with
`--plan specs/archive/v4/build-plan-v4.1.md`.
