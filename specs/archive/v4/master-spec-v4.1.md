# Infinite Flow v4.1 — Master spec: review and refactoring

> **Archived 2026-12-04.** v4.1 is released: tagged `v4.1.0` on `main` at a84238f9 (spec
> D636). Live summary: [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410).
> Relative links were written from `specs/versions/v4/`.

Status: v1.0 approved (2026-12-03, spec D628; rulings spec D621–D627, D629, D630, D632): written
from the [post-v4.0 review](../../../docs/review/post-v4.0-review.md) and the owner's rulings on
it, approved with the [build plan](build-plan-v4.1.md). Nothing open. Amended 2026-12-04 by spec
D635: VexFlow stays at 5.0, its 5.11 upgrade parked (revises spec D629).

v4.1 is the refactoring session the owner announced on 2026-12-03 ("once current milestone is
concluded, we will have a major review, refactoring session"). It starts beside v4.0's last wave,
which finishes on its own branch so the `v4.0.0` tag carries none of it (spec D632), and it
adds no player-facing feature. It makes the app lighter to load, the generation worker lighter to
run, the test gates cheaper and steadier, and the code easier to change. Music terms: the
[lexicon](../../../docs/music/lexicon.md).

## 1. Scope

- **In:** every item of the review's ranked table except item 1, and the five items it lists
  under "Other items worth a slot", as §3 states them (spec D621).
- **Done before v4.1, not part of it:** the review's item 1, the dependency specifiers (caret
  ranges, `typescript` held at `~6.0.3`, `vexflow` kept exact), on branch `deps-pin-ranges` before
  v4.0's release.
- **Out:** everything §5 lists.

## 2. Behaviour kept

Every item keeps what the player hears, sees and keeps, unless a decision below says otherwise:

1. **Generation.** Every seed gives the same phrase as v4.0: the replay-key corpora
   (`tests/fixtures/replay-keys/`), the cold-generation goldens and the v3.2 backing and file
   corpus stay byte-identical. A cost that only a different phrase could remove stays (§5).
2. **Notation.** The staff draws as in v4.0. Loading the fonts differently changes no glyph;
   VexFlow stays at 5.0 (spec D635), so no baseline moves.
3. **Offline.** Every asset is still precached and `runtimeCaching` stays empty; only the
   precache's size and the moment it starts change.
4. **Stored data.** No data version changes; v4.0 settings, presets and kept sessions load
   unchanged, in every tab state the outdated-tab rules cover.
5. **Budgets.** The start-up budget stays 409,600 B (raised only by the owner, spec D571); the
   engraver's 800 KiB chunk budget stays.
6. **Lexicon.** Only the internal references are removed from player-visible text (spec D627).

## 3. The work

Each item names its review section, its expected gain and how the gain is measured (the
[build plan's measurements](build-plan-v4.1.md#measurements-and-hand-checks)).

### 3.1 Test reliability and gate cost

- **The harness opens or fails fast** (review §4.6, P1–P6). One bounded open helper (about 15 s)
  that reports network and page errors and reloads once on `net::ERR_NETWORK_CHANGED`; long
  timeouts only for the tests that need them; the known flaky causes (ISS-016, ISS-017, ISS-018)
  fixed; positive idle signals instead of fixed sleeps. Gain: no hang longer than the bounded wait,
  where today a page that never loads costs 1.5 to 3 min.
- **Retries are reported, never hidden.** Playwright `retries: 1` with a flaky-tests report.
- **Each harness is built once per quality run** (review §4.6): 8 harness builds become 2.
- **Lanes are Playwright projects** (review §4.4, spec D626): the end-to-end suite runs from
  `tests/e2e` with its exclusions written once, so no new spec can be silently skipped; the
  pregeneration lane keeps its coverage as a project in the same run, once per gate, skipping the
  specs that never reach the workspace harness.
- **Unit tests run in `node` by default**, `jsdom` only where the DOM is used (review §4.6):
  environment setup is 34% of unit time today.

### 3.2 Toolchain and configuration

- **The safe dependency batch** (review §3.2): vite 8.4, `@vitejs/plugin-vue` 6.1.1 and vue-tsc
  3.3.14 (both security fixes), vue 3.5.47, vitest and coverage 5.1, vite-plugin-pwa 2.0, prettier
  3.10 and the patch group, each through `security-advisor`.
- **One list per tool** (review §4.4): prettier over `.` with a `.prettierignore`; one Vitest
  config with projects over one shared Vite base, replacing the repeated alias, version define and
  lexicon plugin.

### 3.3 Generation worker

- **The rhythm memo is bounded** (review §2.1, spec D622): a size-bounded LRU keeps the setting in
  use plus about 100 MiB; output identical. Gain: worker heap bounded, against 745 MiB with every
  setting visited.
- **The worker's reply drops what the page discards** (review §2.2): no identity strings repeated
  in the reply; about −65% per reply on the heaviest setting (about 103 kB today). The replay
  report keeps working.
- **Variant B is not adopted** (review §2.0); branch `perf-investigation` is deleted once the
  memo work confirms it (spec D624).

### 3.4 First load

- **Notation fonts as files** (review §1.1): VexFlow without its embedded fonts, the music font
  subset to the symbols the app draws and served as woff2, every font still precached. Gain:
  about −200 to −225 kB gz on the path to the first staff and in the precache.
- **Database upgrade steps load only when an upgrade is due** (review §1.2): −25 to −45 kB raw
  (−8 to −13 kB gz) off the start-up figure.
- **Jam's host wiring leaves the first load** (review §1.3, spec D623): −20 kB raw (−6 kB gz).
- **Boot order** (review §1.4, §1.5): the service worker registers once the first staff is drawn
  or the page is idle; the engraver's import starts beside the saved-data read. No bytes saved;
  less competition on a first visit, and the first staff waits on neither the database read nor
  the mount.

### 3.5 Serving

- **Precompressed assets** (review §1.6, spec D625): the build emits `.br` and `.gz` files and
  this app's own nginx container serves them as they are; the shared Caddy is not changed. Gain:
  about −14% on the first-load transfer, −76 kB on the precache. Deployed only on the owner's go.

### 3.6 Structure

- **An application layer** (review §4.2): the session controller, the session sides,
  pregeneration and the Jam host leave `src/components/workspace` for their own directory; the
  shared types move to a neutral module; one boundary rule keeps storage, Jam, audio, MIDI and
  notation from importing `src/components/`.
- **One validation kit for stored and received records** (review §4.3): one kit with a throwing
  mode and a per-field fallback mode replaces about ten private copies; each parser keeps its
  exact behaviour.

### 3.7 Lexicon text

- **No internal references in what the player reads** (spec D627): the decision, question and
  issue IDs in the lexicon's player-visible text are removed (47 entries by the plan's grounding
  count; the review counted 45), and so are the source-file paths (about 90 entries, spec D630).

## 4. Decisions

The owner's rulings of 2026-12-03 (spec D621–D627, D629, D630, D632) and 2026-12-04 (spec D635,
revising D629) are stated above where they apply. None is open.

## 5. Not in v4.1

- **TypeScript 7** (spec D621): taken once vue-tsc (Vue Language Tools v4, expected with
  TypeScript 7.1) and typescript-eslint support it. It brings faster type checks only, nothing
  for the app at runtime.
- **Vue 3.6:** wait for a stable release.
- **VexFlow 5.11** (spec D635): parked until it brings something the app uses.
- **Changes that alter what a seed gives:** a cheaper rhythm tie key (review §2.3), variant B.
- **Later candidates from the review,** for the owner to add as inserted chunks if wanted:
  pre-warming the next Vary step (§2.4, after the memo cap); lazy per-body data upgrades, for the
  next data version (§2.6); the smaller first-load items (§1.7: the MIDI controller built lazily,
  per-feature CSS, `MixVolumePanel` async, text-font preload, merged tiny chunks,
  `lexicon-words` as `JSON.parse`); the code-health report's tuning (§4.1); the oversized-file
  splits (§4.5), which also relieve the 51 source files at the 10-atom limit; the rest of §4.4
  (one replay-key recorder, the boundary lists written once, stale files, unused exports); the
  `@vue/test-utils` 2.6, jsdom 31 and Playwright 1.65 upgrades (§3.2).

## 6. Definition of done

1. `npm run quality` passes on an idle machine; the corpora and goldens of §2 item 1 are unchanged.
2. Every figure of the build plan's measurements is recorded against its baseline (M0) in the
   release notes, and each gain §3 states is met or its shortfall explained.
3. The start-up figure stays under 409,600 B and is at least 40,000 B below the baseline (the
   review estimates 45 to 65 kB for §3.4's two moves).
4. The notation suite passes on baselines this release did not move; no symbol draws as an empty
   box.
5. The offline journey passes with every asset precached and `runtimeCaching` empty.
6. With every setting visited, the worker's heap stays within the memo's cap plus the setting in
   use.
7. A quality run shows 2 harness builds, the pregeneration lane as one project, and a flaky-tests
   report; no harness open waits beyond its bound.
8. The lexicon page shows no decision, question or issue ID, checked by a test.
9. The production image serves `.br` and `.gz` files for the hashed assets, checked against a
   local container; the shared Caddy is unchanged.
10. The intent record is amended as the build plan's chunks list, through the wave syncs.
11. `package.json` is at 4.1.0 and the release notes exist.
