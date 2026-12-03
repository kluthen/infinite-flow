# Post-v4.0 review: refactoring, boot load and performance

Review of `main` at 3e3ca67f (2026-12-03), done in the worktree `review-post-v4`. It is a review
only. No code, dependency, plan or intent was changed. It feeds the refactoring session planned
after the v4.0 release.

**How it was measured.**

- One production build (`npm run build`, `npm run verify:boundaries`) and one sourcemap build
  analysed with `source-map-explorer` via `npx` (no dependency added).
- One `test:e2e` run with a JSON reporter, plus the logs of earlier `npm run quality` runs.
- `npm outdated`, `npm run lint:health` and `knip` (static, via `npx`).
- Vitest scratch scripts with a CPU profile, plus a heap census of the generation worker's memo.
- `measure:engraving`.
- Official changelogs for the dependency section.

Heavy jobs ran one at a time on a shared machine. Times are quoted only as ratios within one run,
or as figures already recorded in the repo's docs. Byte figures are exact unless marked "est."
"gz" means gzip level 6, which is what the nginx image serves; "br" means brotli level 11.

Every item states whether it touches declared intent (atoms in `docs/*.atom.md`) or the spec. Those
items need `documentalist` (atoms) or `spec-writer` (spec decisions) at refactor time, before any
code changes.

## Executive summary: top opportunities ranked by value for effort

| #   | Opportunity                                                                                                                           | Gain (est.)                                                                            | Effort | Risk   | Intent / spec                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------ | ------ | ------------------------------------------------------------- |
| 1   | Pin `typescript` to `~6.0.3` and replace every `"latest"` specifier with a caret range (§3.1)                                         | A fresh install today would pull TypeScript 7 and break `build` and `lint`             | S      | Low    | No (security-advisor check)                                   |
| 2   | Bounded `openHarness` helper plus `retries: 1` with flaky tests reported. Root cause found: `ERR_NETWORK_CHANGED` (§4.6)              | Removes the main cause of red `quality` gates (each costs about 10 min to rerun)       | S–M    | Low    | No                                                            |
| 3   | Build each test harness once per gate; skip the notation harness outside `test:notation` (§4.5)                                       | 8 harness builds per gate become 2                                                     | S      | Low    | No                                                            |
| 4   | VexFlow without embedded fonts, plus a Bravura subset served as a woff2 file (§1.1)                                                   | About −200 to −225 kB gz on the path to the first staff, and the same off the precache | M      | Medium | Yes: engraving atoms, the 800 kB engraver budget              |
| 5   | Cap the worker's rhythm memo (an LRU by size) (§2.1)                                                                                  | Worker heap bounded (today up to 745 MiB if every setting is visited)                  | S      | Low    | Yes: spec decision relies on "never evicts"                   |
| 6   | Safe dependency batch: vite 8.4, plugin-vue 6.1.1, vue-tsc 3.3.14, vitest 5.1, vite-plugin-pwa 2.0, patches (§3.2)                    | Two security fixes in the toolchain, small build fixes                                 | S      | Low    | No (security-advisor check)                                   |
| 7   | Load the database upgrade steps only when an upgrade is due (§1.2)                                                                    | −25 to −45 kB raw (−8 to −13 kB gz) off the 401 kB startup figure                      | M      | Medium | Yes: `module_kept_session_codec`, `module_on_device_database` |
| 8   | Precompressed `.br`/`.gz` assets (§1.6)                                                                                               | −14% on the first-load transfer, −76 kB on the precache                                | S–M    | Low    | No (VPS image or shared Caddy)                                |
| 9   | Tooling cleanup: e2e lanes as Playwright config instead of a 108-path list; one prettier glob; one vitest config with projects (§4.4) | New specs can't be silently skipped; about 100 lines and 4 root files fewer            | S      | Low    | No                                                            |
| 10  | Move Jam's host wiring out of the entry chunk (§1.3)                                                                                  | −20 kB raw (−6 kB gz) off the startup figure                                           | M–L    | Medium | Yes: possible drift from `rule_jam_code_loaded_on_demand`     |

Other items worth a slot in the session:

- Register the service worker later, and start loading the engraver earlier (§1.4, §1.5).
- Trim the worker's reply, which is about 95% discarded data (§2.2).
- Make `node` the default Vitest environment, since environment setup is 34% of unit-test time
  (§4.6).
- Introduce an application layer: `components/workspace` holds 124 `.ts` files (§4.2).
- One shared validation kit for stored records (§4.3).

**Variant B** (branch `perf-investigation`): **do not adopt.** It changes the phrase every seed
gives, and its useful, output-preserving parts are already on `main`. See §2.0.

## 1. Boot load (first load)

**Today.** The startup JavaScript is **401,018 B** in 18 chunks: the entry and its static imports.
That is 128.7 kB gz or 111.1 kB br, against a 409,600 B budget. The entry alone is 345,771 B.

Breakdown of the entry chunk, from `source-map-explorer`:

| Part                    | kB    | Detail                                                                                                  |
| ----------------------- | ----- | ------------------------------------------------------------------------------------------------------- |
| `src/components`        | 123.8 | workspace 88.3, controls 28.2, notation 6.6                                                             |
| Vue runtime             | 61.3  | runtime-core 34.5, reactivity 16.1, runtime-dom 6.9, shared 3.8                                         |
| `src/storage`           | 47.0  | records 31.1                                                                                            |
| `src/domain`            | 23.9  |                                                                                                         |
| `[no source]`           | 22.6  | Compiled template constants (about 19), Vite's preload helper 1.5, the export list 1.3. Not dead weight |
| `src/audio`             | 20.8  |                                                                                                         |
| `src/composables`       | 19.5  |                                                                                                         |
| `src/midi`              | 10.7  |                                                                                                         |
| 17 static-import chunks | 55.2  | carry-in 8.8, built-in-presets 8.8, generation-request 8.3, steering-block 7.9, 13 small                |

**Not counted in the 401 kB but fetched at boot:**

- the session-controller chunk: 57.4 kB (17.3 gz), loaded in `App` setup;
- the VexFlow engraver: 735 kB (392 gz), loaded in `WorkspaceShell.vue:238` `onMounted`;
- the generation worker: 159 kB (45 gz), with prewarm on;
- CSS 55.3 kB (10.5 gz), fonts 63.9 kB, workbox-window 5.6 kB;
- the service-worker precache: 75 files, 2.15 MB raw (887 kB gz, 811 kB br).

**Already clean:**

- no devtools or hydration-detail strings, and the Options API is off;
- no module is duplicated across the 66 main-thread chunks;
- the text fonts are a Latin subset with only the weight axis, using `font-display: swap`;
- the only image is a 357 B SVG icon.

**Offline constraint.**

- `req_lexicon_page` and the precache atoms (`module_lexicon_single_source`,
  `module_jam_code_boundary`, `module_sound_library_loading`) require every asset to be
  precached.
- `verify-boundaries` enforces `runtimeCaching: []`.
- So the recommendation is to **shrink** the precache and **start it later**, not to move files out
  of it. Moving them would be a spec change.

### 1.1 VexFlow notation fonts embedded as base64 (biggest win)

- **Evidence.** `src/notation/vexflow-engraver.ts:17-26` imports from `vexflow/bravura`, which
  embeds three fonts as base64 data:

  | Font           | Base64 bytes | As woff2  |
  | -------------- | ------------ | --------- |
  | Bravura        | 329,600 B    | 247,200 B |
  | Academico      | 30,272 B     | 22,704 B  |
  | Academico bold | 31,328 B     | 23,496 B  |

  The rest of the chunk is 343,824 B of JS (95.6 kB gz), including VexFlow's 84.9 kB glyph table.

- **Change.**
  - Import `vexflow/core` and load the fonts as hashed woff2 assets through `FontFace`.
  - Subset Bravura (the music-symbol font) to the symbols the app actually draws.
  - Check whether Academico bold is used at all.
- **Gain.** The chunk drops to about 344 kB raw. Separate files alone save little on the wire,
  because base64 compresses back to about woff2 size. The real saving is the subset: est. 247 kB
  becomes 20–40 kB, so about **−200 to −225 kB gz** on the path to the first staff and in the
  precache. No effect on the 401 kB figure.
- **Effort** M. **Risk** M: a symbol missing from the subset draws as an empty box, so the subset
  needs a visual pass and the `offline-and-fonts` journey. Check that Bravura's OFL licence allows
  subsetting.
- **Intent.** Yes:
  - `module_notation_layout_preflight` and `module_session_display_fit` say engraving waits for
    the notation fonts;
  - the 800 kB engraver budget in `verify-boundaries`;
  - the README text.

  This needs `documentalist`. Combine it with the vexflow 5.11 upgrade (§3.2), since both need the
  notation baselines redone.

### 1.2 Database upgrade steps pull the kept-session readers into the first load

- **Evidence.** `src/storage/database.ts:14-17` statically imports the four migrations. They bring
  about 24 kB of readers into the entry:

  | Reader                   | kB  |
  | ------------------------ | --- |
  | `kept-intent-parsers`    | 4.7 |
  | `kept-session-body`      | 4.4 |
  | `kept-phrase-parsers`    | 4.3 |
  | `kept-session-summary`   | 4.1 |
  | `kept-record-shape`      | 1.7 |
  | `kept-session-body-read` | 1.6 |

  Through those readers, the `generation-request` and `steering-block` chunks also enter the first
  load.

- **Change.** Read the stored database version first. `import()` the steps only when it is below
  the current version.
- **Gain.** −25 to −45 kB raw (−8 to −13 kB gz) off the 401 kB figure.
- **Effort** M. **Risk** M: the upgrade/`versionchange` race with other tabs (`rule_outdated_tab_*`).
- **Intent.** Yes. `module_kept_session_codec` states that this reader "loads at start-up";
  `module_on_device_database` is also involved. This needs `documentalist`.

### 1.3 Jam's host wiring is in the entry chunk (possible drift)

- **Evidence.** About 20.7 kB of Jam and doodle wiring sits in the entry: `use-jam-host` 4.2,
  `use-kept-doodle-phrase` 2.9, `quantized-doodle` 2.6, `use-jam-idle-cue` 1.3, `use-fresh-jam`
  1.2, `KeptDoodleStaff` 1.1, `use-jam-settings` 1.1, and 9 smaller modules.
- **Why it may be drift.** `rule_jam_code_loaded_on_demand` and `module_jam_code_boundary` say the
  first load "holds the mode switch and nothing else of Jam's". The boundary check only looks at
  `src/jam/`, so this wiring passes it.
- **Change.** Move the host wiring behind `loadJamMode`.
- **Gain.** −20 kB raw (−6 kB gz) off the 401 kB figure.
- **Effort** M–L. **Risk** M.
- **Intent.** `documentalist` must first rule whether this wiring counts as "Jam's" code.

### 1.4 Service worker registered immediately

- **Evidence.** `src/main.ts:10` calls `registerSW({ immediate: true })`. On a first visit, the
  install downloads 887 kB gz while the engraver, the worker and the session controller load.
- **Change.** Register after the first staff is engraved, or on `load`/idle.
- **Gain.** No bytes saved, but less competition for bandwidth on a first visit.
- **Effort** S. **Risk** low: offline becomes ready a few seconds later on the first visit.
- **Intent.** None found. The atoms require precaching, not its timing.

### 1.5 Start the engraver import earlier

- **Change.** Call `loadVexflowEngraver()` in `main.ts` alongside `loadSavedData`, instead of in
  `WorkspaceShell`'s `onMounted`. The first staff then stops waiting for the database read and the
  mount.
- **Effort** S. **Risk** low. **Intent** none.

### 1.6 Server compression

- **Evidence.**
  - `deploy/vps/infinite-flow.caddy` has no `encode`; nginx compresses on the fly at gzip level 6
    (`docker/nginx.conf`).
  - Brotli would save 17.6 kB on the first load (−14%) and 76 kB on the precache.
  - zstd level 19 saves 10% on the entry chunk.
- **Options.**
  - (A) Build-time `.gz`/`.br` files with `gzip_static on`. `brotli_static` needs an nginx image
    with ngx_brotli. Effort M, risk low.
  - (B) Caddy `encode zstd gzip`. This edits the shared Caddy and gains little at Caddy's default
    level.
- **Recommendation.** A.
- **Effort** S–M. **Intent** none. Deployment stays the owner's (runbook on the VPS).

### 1.7 Smaller items

| Item                                                                                                                                                                                                  | Saving (est.)                         | Effort | Risk                  | Intent                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------ | --------------------- | ----------------------------------------------------------------------- |
| MIDI controller built eagerly (`create-workspace-session.ts:446`, 10.7 kB). Lazy-load it right after mount                                                                                            | −10 kB raw / −3.5 kB gz off 401       | M      | M                     | Yes: `rule_optional_midi_privacy`, controller reselection               |
| CSS for lazy features in the global sheet: about 13 kB of the 38.6 kB `@layer components` (lexicon 4.4, review 3.4, sheets 1.9, jam 1.4, …). Move it into per-feature CSS imported by the lazy chunks | −13 kB raw / −3 kB gz render-blocking | M      | Low–M (cascade order) | No                                                                      |
| `MixVolumePanel` imported statically (`MixVolumeButton.vue:12`) but only rendered under `v-if`. Use `defineAsyncComponent`                                                                            | −5 kB raw / −1.5 kB gz off 401        | S      | Low                   | No; re-run `verify:boundaries` (see `create-workspace-session.ts:9-10`) |
| Text fonts: preload Source Sans 3 (needs a small plugin, because the name is hashed); limit the weight axis to 400–700                                                                                | −6 to −12 kB, plus less swap flash    | S      | Low                   | No                                                                      |
| Merge the 17 tiny first-load chunks (`advancedChunks`)                                                                                                                                                | −2 to −3 kB of glue                   | S      | Low                   | No, low priority                                                        |
| `lexicon-words` (314 kB, 92 kB gz, lazy): emit it as `JSON.parse`; drop repeated group strings                                                                                                        | −5 kB, faster parse                   | S      | Low                   | Yes, `module_lexicon_single_source`                                     |

One content point about the lexicon: 45 entries show internal spec references such as "spec
decision D214" in text the player reads. Whether to trim them is for `spec-writer` and
`documentalist`.

**Total for §1.2, §1.3, §1.7 MIDI and MixVolumePanel:** about **−60 to −80 kB** off the 401 kB
startup figure (−18 to −25 kB gz). That leaves comfortable headroom under the budget.

## 2. Runtime performance

### 2.0 Verdict on variant B (`perf-investigation`): do not adopt, keep as an archive

**What it changes.** Today the generator builds the whole list of possible rhythms for a setting
(up to 2,932), then orders that full list with a seeded hash. Variant B
(`scratch-perf/progressive/`) instead walks the rhythm "gestures" in a seeded order and stops after
16 or 32 distinct rhythms.

**Why not adopt it:**

1. **It changes the music each seed gives.** It agrees with today's pick only 0–8% of the time.
   That breaks:
   - `ifk1.` replay keys;
   - the golden fixture of 324 settings × seeds 1–10;
   - `module_ranked_candidate_ordering` and `module_named_stream_pseudorandomness`.
2. **Its samples are biased.** At 16 rhythms they cluster into 3–5 gestures. Its own reports judge
   the variant worse than a random sample.
3. **It is 1,533 commits behind `main`.** Since it branched:
   - the rhythm code was reworked;
   - Jam steering (`rhythm-steering.ts:135`) and the rhythm lock order were added, and both need
     the full list.
4. **Its output-preserving parts are already on `main`** (commits 1863a52f and 4ede7896):
   reject-before-build, incremental tie keys, freezing at publication, and the sliced Worker
   pre-warm.
5. **The remaining gap is small.** The cold worst case is 319–381 ms against a 250 ms goal (a goal,
   not a gate; `docs/generation-latency.md:2098`). After pre-warm it is 95–112 ms, and warm
   generations stay under about 81 ms.

### 2.1 The worker's rhythm memo never frees memory

- **Evidence.**
  - `src/domain/generation/orchestration/canonical-rhythm-domain.ts:1-13` documents it.
  - Measured with all 324 settings loaded: **745 MiB of worker heap**. 22 entries weigh over
    10 MiB. The largest is 48.9 MiB (the densest, most varied sixteenth-note settings), mostly
    identity strings of about 16.8k characters each.
  - A long session whose Vary steps walk that cluster keeps about 250 MiB, which risks a tab crash
    on phones.
- **Change.** An LRU cap by size: the current setting plus about 100 MiB.
- **Gain.** Bounded memory, with identical output. A revisit pays a cold rebuild, which pre-warm
  hides.
- **Effort** S. **Risk** low.
- **Intent.** Yes. `entity_rhythm_candidate_domain`, and
  `specs/archive/v3/decisions-D407-D509.md:265` explicitly relies on "the domain memo never
  evicts" (for the doodle's case with no rhythm). This needs `spec-writer` and `documentalist`.

### 2.2 The worker's reply is mostly discarded

- **Evidence.**
  - The heaviest setting sends about 103 kB of JSON per reply, of which the phrase is 4.8 kB.
  - Two identity strings (about 17k characters each) are sent twice: in `provenance` and in each
    `diagnostics.windows[i]`.
  - The page keeps only the harmony provenance (`session-history.ts:78`,
    `kept-session-body.ts:270`).
  - The reply is cloned, validated and deep-frozen on the main thread
    (`generation-worker-protocol.ts:202`).
- **Change.** Send a candidate index or hash instead of the identities.
- **Gain.** About −65% per reply and less main-thread work. Small in practice: no 50 ms frame was
  seen.
- **Effort** S–M. **Risk** low; check `phrase-replay-report.ts` first.
- **Intent.** Yes: the wire contract and `entity_generation_diagnostics`. Needs `documentalist`.

### 2.3 Warm generation is almost all hashing (note only)

- **Evidence.** A CPU profile of 180 warm generations shows `computeRhythmTieKeys` at **70% self
  time**. It hashes 15.6–22.7M characters per generation. Pitch search is 4.6% and `deepFreeze`
  3.4%.
- **Possible change.** A v2 tie key (a precomputed 32-bit hash per identity) could give a 10× or
  larger gain on warm generations and shrink §2.1.
- **Why not now.** It changes the phrase every seed gives, the same breakage as variant B.
- **Effort** M–L. **Risk** high. **Intent** yes: `module_ranked_candidate_ordering`.
- **Recommendation.** Only bundle it with a planned change that already alters what a seed gives.
  Pre-generation hides the cost today.

### 2.4 Pre-warm the next Vary step (optional)

- **Evidence.** A click right after a settings change still costs 273–295 ms
  (`docs/generation-latency.md`).
- **Change.** While idle, pre-warm the settings one Vary step away.
- **Effort** M. **Risk** low; needs §2.1 first.
- **Intent.** `module_session_pregeneration_plan`.

### 2.5 Areas measured healthy: no action

- **Notation rendering.** `measure:engraving` on the densest phrase (64 notes) at 2560×1440 and
  1920×1080 found **0 long tasks of 50 ms or more** across 12 regenerations and 10 resizes per
  viewport. Re-engraving happens only for a new phrase, or once per frame when the width changes
  (`PhraseScore.vue:330-423`). Overlays redraw without re-engraving.
- **Audio scheduling.** A Worker timer wakes every 25 ms (`audio-ports.ts:153`) with 200 ms of
  lookahead (`look-ahead-scheduler.ts:14`), so background tabs don't throttle it.
  - Each note creates 2 oscillators and 2–4 gains, released on `ended` (`native-voices.ts:146-245`).
    This is correct, since sound sources can't be reused, and voice stealing bounds the count.
  - The part lights write only on change (`MixControls.vue:165-191`).
- **Vue reactivity.** `shallowRef`/`markRaw` are used throughout. There is one `deep: true` watcher,
  on a small object (`PhraseScore.vue:423`). No large phrase sits in a deep `ref`.
  - Hygiene only: add `:key` to the LexiconPage result lists.
- **IndexedDB.** Startup reads settings, presets and summaries only. The recorded figure is
  23–37 ms with 500 sessions (`docs/storage.md:1430,1644`). There is one transaction per change,
  and all access is by key.
- **Memory.** Session history has no limit, but each entry is small (about 5 kB). No leaked
  listeners were found.

### 2.6 Data-version upgrades rewrite every kept session

- **Evidence.** Each data-version upgrade rewrites every kept body: 0.8–1.9 s for 500 sessions,
  up to 94% of the start-up wait (`docs/storage.md:1585,1724`).
- **Change.** For the next data version, upgrade each body lazily when it is read.
- **Effort** M.
- **Intent.** Yes: `entity_kept_session_record`. This is a spec-writer decision.

## 3. Dependency upgrades

Source: `npm outdated` and official release notes. Every upgrade needs the `security-advisor`
dependency check (preflight and post-change) at refactor time.

### 3.1 The `"latest"` specifiers (urgent, owner decision)

Every entry in `package.json` is `"latest"`, so only `package-lock.json` pins the versions. Any
lockfile regeneration or added package silently upgrades everything. Today that would pull
**TypeScript 7.0.2**, which has no classic JS API:

- typescript-eslint 8.74 requires `<6.1.0`;
- vue-tsc 3.x needs the TypeScript 6 API until Vue Language Tools v4, which arrives with
  TypeScript 7.1 ([vuejs/language-tools#5381](https://github.com/vuejs/language-tools/issues/5381)).

So `npm run build` and `lint` would break.

**Change.**

- Use caret ranges (`^x.y.z`) everywhere.
- Use `~6.0.3` for `typescript`.
- Keep the exact pin on `vexflow`.
- Keep using `npm ci` from the committed lockfile, and upgrade on purpose with `npm outdated`.

**Effort** S. **Risk** low.

### 3.2 Per package

| Package                     | Current → latest | What it brings                                                                                                                                                                                               | Breaking risk                                                                                                                                                                               | Effort | Recommendation                          |
| --------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------- |
| vite                        | 8.3.5 → 8.4.1    | Skips empty CSS files, retries failed CSS preloads, worker chunks in the manifest                                                                                                                            | Low (`css.devSourcemap` deprecated)                                                                                                                                                         | S      | Adopt                                   |
| @vitejs/plugin-vue          | 6.0.9 → 6.1.1    | **Security:** checks `server.fs` before loading a file                                                                                                                                                       | Low                                                                                                                                                                                         | S      | Adopt with vite                         |
| vue-tsc                     | 3.3.11 → 3.3.14  | **Security** (3.3.12): handling of untrusted `.vue` files                                                                                                                                                    | Low                                                                                                                                                                                         | S      | Adopt                                   |
| vue                         | 3.5.43 → 3.5.47  | Bug fixes                                                                                                                                                                                                    | Low                                                                                                                                                                                         | S      | Adopt                                   |
| vitest, @vitest/coverage-v8 | 5.0.3 → 5.1.2    | `--last-failed`, `--since-last-run`, mock fixes                                                                                                                                                              | Low                                                                                                                                                                                         | S      | Adopt                                   |
| vite-plugin-pwa             | 1.3.0 → 2.0.0    | Only Node ≥ 20.19 (already met); Workbox 7.4 unchanged                                                                                                                                                       | Very low; check `sw.js` once                                                                                                                                                                | S      | Adopt                                   |
| prettier                    | 3.9.8 → 3.10.2   | New syntax support                                                                                                                                                                                           | May reformat; run `format:check`                                                                                                                                                            | S      | Adopt                                   |
| Patch group                 | —                | @axe-core/playwright 4.14.1, source-sans-3 5.3.1, @tailwindcss/vite 4.3.5, @types/node, eslint 10.16, eslint-plugin-vue 10.13, eslint-config-prettier, typescript-eslint 8.74, fake-indexeddb 6.2.8, globals | Low                                                                                                                                                                                         | S      | Adopt                                   |
| @vue/test-utils             | 2.5.1 → 2.6.0    | Typed `emitted()`, `TeleportStub`                                                                                                                                                                            | **Breaking in a minor version:** object and array props are no longer deeply reactive                                                                                                       | S–M    | Refactor session                        |
| jsdom                       | 30.1.1 → 31.0.1  | A new, faster CSS engine                                                                                                                                                                                     | Computed-style, focus and serialization output can change                                                                                                                                   | S–M    | Refactor session                        |
| @playwright/test            | 1.63 → 1.65.2    | Dependency security updates; a `failures` reporter                                                                                                                                                           | 1.64: `Desktop Chrome` now sets `screen` (viewport, portrait and phone specs). 1.65: actions wait for non-`inert` elements, and the app uses `inert`; accessible names drop unrendered text | M      | Refactor session, full e2e + a11y       |
| vexflow                     | 5.0.0 → 5.11.0   | ESM fixes, a bounded text-measure cache, safer SVG output                                                                                                                                                    | **"Layout fixes can change existing renderings"**, tuplet API changes, text-font changes                                                                                                    | M–L    | With §1.1; re-baseline `test:notation`  |
| typescript                  | 6.0.3 → 7.0.2    | A native compiler                                                                                                                                                                                            | **Blocked**: see §3.1                                                                                                                                                                       | L      | Wait for TS 7.1 + Vue Language Tools v4 |
| Vue 3.6                     | rc.17            | Reactivity rebuilt on alien-signals (speed and memory); opt-in Vapor mode                                                                                                                                    | Not stable. Mixed apps keep the virtual DOM, so the size gain is small                                                                                                                      | —      | Wait for stable                         |

Release notes: [vite](https://github.com/vitejs/vite/blob/main/packages/vite/CHANGELOG.md),
[plugin-vue](https://github.com/vitejs/vite-plugin-vue/blob/main/packages/plugin-vue/CHANGELOG.md),
[language-tools](https://github.com/vuejs/language-tools/releases),
[vitest 5.1](https://github.com/vitest-dev/vitest/releases/tag/v5.1.0),
[vite-plugin-pwa 2.0](https://github.com/vite-pwa/vite-plugin-pwa/releases/tag/v2.0.0),
[test-utils 2.6](https://github.com/vuejs/test-utils/releases/tag/v2.6.0),
[jsdom 31](https://github.com/jsdom/jsdom/releases/tag/v31.0.0),
[Playwright](https://github.com/microsoft/playwright/releases),
[vexflow](https://github.com/vexflow/vexflow/releases),
[Vue 3.6 rc](https://github.com/vuejs/core/releases/tag/v3.6.0-rc.1).

**Intent.** None for the toolchain. The vexflow upgrade can change the drawn notation, which the
notation atoms and tests cover.

## 4. Refactoring opportunities

### 4.1 The code-health backlog by theme

`npm run lint:health` reports 1,022 warnings and 0 errors:

| Rule                                       | Total | In `tests/` | In `src/` + `scripts/` | Notes                                                                                                                                                                      |
| ------------------------------------------ | ----- | ----------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| docs (missing doc comment)                 | 615   | 539         | 76                     | Tests: closures inside specs (`reach` 34, `mutate` 32, `apply` 27). src: `domain/rhythm` 16, `components/workspace` 15, `domain/harmony` 14                                |
| atd (more than 5 distinct atoms in a file) | 362   | 214         | 148                    | Test warnings are by design. **51 src files sit at exactly 10 atoms, the error limit**: the next link breaks `quality` (`components/workspace` 52, `session` 20, `jam` 12) |
| size (more than 400 effective lines)       | 45    | 41          | 4                      | `pitch-candidates.ts` 561, `ReviewPanel.vue` 515, `WorkspaceShell.vue` 478, `scripts/verify-boundaries.mjs` 477                                                            |
| nesting                                    | 0     | —           | —                      |                                                                                                                                                                            |

- **Change.** In `scripts/code-health/config.mjs`, stop reporting docs warnings for functions
  nested inside test files, and mute or raise the atd threshold for tests, writing the reason in
  the config as `CODING_RULE.md` allows. The real backlog then becomes about 230 items.
- **Effort** S. **Intent** none.

### 4.2 `components/workspace` is the real application layer

- **Evidence.**
  - `src/components/workspace` holds 148 files and 24.6k lines. Only 24 are `.vue`.
  - Its 124 `.ts` files include 40 `use-*.ts`, 23 `workspace-session-*.ts`, the session
    controller, the pregeneration queue and 14 Jam host/bridge files.
  - `src/composables/` holds only 16 files.
  - Imports point upwards:
    - `jam/fresh-jam.ts:17` and `jam/use-kept-doodle.ts:14` import from `components/workspace`;
    - `jam/review/use-key-suggestion.ts:15` imports values from `components/controls`;
    - in total, 19 imports go from `src/jam` into components;
    - `storage/records/setting-defaults.ts:21-22` imports types from components and composables.
  - No rule enforces a general import direction.
- **Change.**
  - Create `src/workspace/` (or `src/app/`) for the controller, the session sides, pregeneration
    and the Jam host.
  - Move the shared types (`workspace-session-controller-types.ts`, 569 lines, `review-types`,
    `control-options`) to a neutral module.
  - Add one `verify-boundaries` rule: storage, jam, audio, midi and notation never import
    `components/`.
  - Do it in waves.
- **Gain.** A readable architecture with an enforced direction.
- **Effort** L, but mostly mechanical. **Risk** low for behaviour. It moves the lazy-load fences
  named in `eslint.config.js:124,143,287-310`.
- **Intent.** Yes: `module_jam_code_boundary`, `module_lexicon_single_source`,
  `module_on_device_database`, plus many `@spec-link` moves. Needs a `documentalist` architecture
  capture.

### 4.3 One shared kit for validating stored and received records

- **Evidence.** The "plain object, exact keys, typed fields" check is hand-written about 9 times:

  | Helper                                 | Where                                                                                                  |
  | -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
  | `isPlainRecord`                        | `settings-record.ts:289`, `preset-record.ts:169`, `kept-record-shape.ts:19`, `jam/jam-settings.ts:130` |
  | `isObject`                             | `my-instrument-record-read.ts:32`                                                                      |
  | `exactRecord` / `requireObject`        | `request-rhythm-lock.ts:86,208`, `steering-block.ts:109,191`                                           |
  | `assertExactKeys`                      | `midi-export-input.ts:150`, `musicxml-export-input.ts:72`                                              |
  | `asPlainRecord` / `requireAllowedKeys` | `generation-worker-protocol.ts:77,88`                                                                  |

  `kept-record-shape.ts` already has a good small kit that `settings-record` and `preset-record`
  don't use. Two behaviours coexist: some parsers throw, others fall back per field.

- **Change.** Move a two-mode kit into the library set (allowed by `verify-boundaries.mjs:229`),
  then migrate the call sites one by one.
- **Gain.** −150 to −250 lines and one consistent vocabulary.
- **Effort** M. **Risk** M: the per-field fallbacks are specified behaviour and must stay
  byte-identical. The existing record specs are the safety net.
- **Intent.** Yes: `req_on_device_storage` and the record atoms. Needs a `documentalist`
  preflight.

### 4.4 Tooling simplifications

| Item                         | Evidence                                                                                                                                                                       | Change                                                                                                       | Gain                                                         | Effort | Intent                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ------ | ------------------------------------------------- |
| e2e list hard-coded          | `package.json` `test:e2e` names 108 paths. All 153 spec files are covered today, but a new spec missing from the list silently never runs                                      | `tests/e2e` by default, with `testIgnore` for the measure, a11y and notation specs, or Playwright `projects` | The silent-skip hazard is gone; about 9 kB of script removed | S      | No; update `docs/testing.md`                      |
| prettier list                | `format` and `format:check` repeat the same 27-path list                                                                                                                       | `prettier . --check` with `.prettierignore`                                                                  | One list                                                     | S      | No                                                |
| Repeated configs             | 5 vitest and 3 vite configs repeat the `@` alias, `appVersionDefine` and `lexiconWordsPlugin`                                                                                  | One shared base, plus vitest `projects` in a single `vitest.config.ts`                                       | About 100 lines and 4 root files fewer                       | S      | No                                                |
| Replay-key recorders         | `record-replay-key-corpus-v30/v31/v32.mjs` plus the base, about 620 lines, near-duplicates (v30 and v31 differ by 28 lines)                                                    | One script with a `--version` option                                                                         | About −350 lines                                             | S      | No (`docs/testing.md:2237-2379`)                  |
| Boundary rules written twice | `eslint.config.js:12-98` and `verify-boundaries.mjs:15-100` both carry the forbidden-API lists                                                                                 | One shared module, if the duplication isn't deliberate                                                       | One source                                                   | M      | Yes: both carry `@spec-link`. Ask `documentalist` |
| Stale files                  | `.gitkeep` in the non-empty `src/composables`, `src/domain` and `src/public`; `precusor.md` (the original pre-spec, cited in `docs/music/generation-breadth-review.md:55,209`) | Delete the `.gitkeep` files; move `precusor.md` to `specs/archive/` and fix its links                        | Tidier root                                                  | S      | `spec-writer` for the move                        |
| Unused exports               | knip: 72 in src, mostly symbols used only inside their own file; `vexflow-engraver.ts` re-exports 8 symbols nobody imports                                                     | Drop the extra `export` keywords                                                                             | A narrower API                                               | S      | No                                                |

### 4.5 Oversized files and functions

- **Largest src files by raw lines:**

  | File                               | Lines                             |
  | ---------------------------------- | --------------------------------- |
  | `styles/components.css`            | 3,046 (outside the checker)       |
  | `domain/pitch/pitch-candidates.ts` | 830                               |
  | `ReviewPanel.vue`                  | 811                               |
  | `WorkspaceShell.vue`               | 741 (566-line script, 44 imports) |
  | `settings-record.ts`               | 718                               |
  | `vexflow-engraver.ts`              | 657                               |
  | `midi-controller.ts`               | 647                               |
  | `session-history.ts`               | 642                               |

- **Longest functions:** whole-module closure factories, with no rule for function length.

  | Function                  | Location                              | Lines |
  | ------------------------- | ------------------------------------- | ----- |
  | `createMidiController`    | `midi-controller.ts:82`               | 534   |
  | `createStaffPositions`    | `session-staff-positions.ts:137`      | 369   |
  | `createFitRunner`         | `generation-session-fit-round.ts:147` | 329   |
  | `createGenerationSession` | —                                     | 325   |
  | `createKeptSessionEdits`  | —                                     | 321   |

- **Proposed splits:**
  - `midi-controller.ts` into connection and permission (lines about 181–445), reattachment
    (445–550) and the message clock (550 onwards);
  - `pitch-candidates.ts` into its figure-path builders, as `pitch-figure-paths.ts`;
  - `WorkspaceShell.vue` into `useWorkspaceSheets()` and `useWorkspaceModeHost()`;
  - `ReviewPanel.vue` into an export/played-notes composable and a session-list child component;
  - `settings-record.ts` into its parser tables (lines 222–462) and encode/decode (494 onwards).
- **Gain.** These splits also relieve the files sitting at the 10-atom limit.
- **Effort** M each.
- **Intent.** Yes. Every split moves `@spec-link` tags, which must stay directly above their
  function. Each one needs a `documentalist` post-task sync.

### 4.6 Test-suite cost and flakiness

**Cost.**

- One `test:e2e` pass: 818 tests, 1,283 s of test time and about 3.8 min of wall time on 6 workers.
  The run is limited by CPU and worker count, not by a long chain of steps.
- `quality` runs the e2e suite twice (about 7–8.5 min), plus unit tests (248 s), a11y (58 s) and
  notation (38 s).
- The pregeneration flag only changes the workspace harness's default
  (`tests/e2e/workspace-harness/main.ts:273-283`), and 113 of the 124 specs reach that harness. So
  trimming the second pass to "affected" specs saves little: 11 specs (about 75 s) never touch the
  harness.

**Slowest tests:**

| Test                                   | Duration                                 | Note                                        |
| -------------------------------------- | ---------------------------------------- | ------------------------------------------- |
| `review-favorites.spec.ts:169`         | 120 s                                    | Hung on harness load and failed in this run |
| `audio-guide.spec.ts:359`              | 18.6 s ×3 at 90 BPM, 8.4 s ×3 at 240 BPM | Real-clock audio                            |
| `offline-and-fonts.spec.ts:50`         | 15.6 s                                   |                                             |
| `parts-played.spec.ts:344`             | 12.5 s                                   |                                             |
| `rolling-display-barlines.spec.ts:125` | 8.6 s                                    |                                             |
| `rhythm-lock-controls.spec.ts:382`     | 7.3 s                                    |                                             |

**Patterns:**

- 43 fixed 300 ms sleeps, mostly "nothing gets written" checks in the storage specs;
- 135 reloads in 49 files, most of them already guarded by `untilStored`/`expect.poll`;
- 204 `test.setTimeout` calls of 90–240 s;
- 86 `waitForFunction` calls with no timeout of their own.

So a page that never loads burns a worker for 1.5–3 min.

**Failures on record:**

- `review-favorites:169` (this run);
- `review-navigation` :101, :191 and :293;
- `parts-played:256`;
- `jam-mode-switch:306`;
- `review-suggestion:158` (ISS-018);
- `my-instrument:183`, `presets-choose:131`, `preset-management:526`, `rhythm-lock-controls:221`;
- `audio-transport-mix` :44 and :103, `accessibility:770`, and `audio-guide:359` at 240 BPM
  (ISS-017);
- `session-start-conditions:114` and `session-midi-start:392` (ISS-016).

**Patterns behind the failures, with fixes:**

| #   | Pattern                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Fix                                                                                                                                                                                                                                                                                                                                                                                                                           | Effort | Risk           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------- |
| P1  | **The harness never boots, then the wait hangs until the test timeout.** This is most of the failures. Open helpers: `storage-helpers.ts:89`, `release/harness-helpers.ts:16`, `audio-harness-helpers.ts:71`, `controller-helpers.ts:75`, plus 20 direct `goto(WORKSPACE_HARNESS_URL)` calls. **New finding: the main cause is `net::ERR_NETWORK_CHANGED`, not CPU load.** It shows 24 times in this run's log and 88 + 44 times in the wave 4 quality logs, with failures clustered by test number. Chromium cancels requests in flight when the host's network interfaces change, for example when Docker bridges come or go on the shared machine. | (a) One `openHarness()` helper with a bounded wait of about 15 s that dumps network and page errors on timeout and reloads once on `ERR_NETWORK_CHANGED`. (b) `retries: 1` together with `--fail-on-flaky-tests` or a flaky-tests report, so retries can't hide real flakes; today `trace: 'on-first-retry'` never fires because retries are 0. (c) Optionally run Playwright with only the loopback network (`unshare -rn`). | S–M    | Low            |
| P2  | An injected generation failure is taken by a background attempt (ISS-016)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Have `failNextGeneration` hold background attempts by itself; audit `errors-and-retry` and `idle-fit-retries`                                                                                                                                                                                                                                                                                                                 | S–M    | Low            |
| P3  | A reload happens before the IndexedDB write commits (ISS-018)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Fixed by 5b411116, but ISS-018 is still Open, so close it. Harden `reloadHarness` to wait until no transaction is open (the `transactionsIn` seam exists)                                                                                                                                                                                                                                                                     | S      | Low            |
| P4  | Real-time audio note counts drift under load (`audio-guide.spec.ts:400`, 19 vs 15)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Tolerate a range, or give these tests a serial project                                                                                                                                                                                                                                                                                                                                                                        | S      | A looser check |
| P5  | 300 ms "nothing happens" sleeps can pass wrongly under load                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Wait for a positive idle signal (queue settled, no open transaction), then assert                                                                                                                                                                                                                                                                                                                                             | M      | Low            |
| P6  | Blanket 90–240 s timeouts turn every hang into a loss of 1.5–3 min                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Keep long timeouts only for the 18 tests over 5 s                                                                                                                                                                                                                                                                                                                                                                             | S–M    | Low            |

**Ways to cut gate time:**

| Change                                                                                                                                                                                                               | Gain                                                                                 | Effort | Note                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------- |
| Each Playwright start rebuilds two harnesses, so a gate does 8 builds. The notation harness serves only `tests/e2e/notation`. Build both harnesses once in `quality` and have the webServers only run `vite preview` | 6 builds fewer per gate                                                              | S      |                                                                 |
| Run the pregeneration lane as a second project in the same Playwright run (a flagged harness on port 4176), skipping the 11 specs that never touch the harness                                                       | About 0.5–1 min and 6% of test time                                                  | M      | Keeping the lane at all is a testing decision for `spec-writer` |
| Make `node` the default Vitest environment, with jsdom per folder                                                                                                                                                    | A large part of the 34% environment share. 452 of 699 unit files never touch the DOM | M      | Low risk                                                        |
| Try 8–10 workers out of 12                                                                                                                                                                                           | —                                                                                    | S      | Measure together with P1, because the machine is shared         |

**Intent.** None of the items above moves a test. Merging, splitting or moving specs (for example,
pure-logic e2e checks moved into unit tests) must carry their `@test-link` tags, which needs a
`documentalist` sync.

## Decisions for the owner

1. **Dependency specifiers:** replace `"latest"` with caret ranges and pin TypeScript to `~6.0.3`
   (§3.1). This is urgent, independent of the refactor session, and goes through
   `security-advisor`.
2. **The rhythm memo cap** (§2.1) reverses a recorded spec decision, "the domain memo never
   evicts".
3. **The Jam wiring in the entry chunk** (§1.3): is it drift from "nothing else of Jam's"?
   `documentalist` to rule.
4. **Variant B:** drop it. Keep or delete the `perf-investigation` branch as an archive?
5. **Compression on the VPS:** an nginx image with precompressed files (recommended) or Caddy
   `encode` (§1.6).
6. **The pregeneration e2e lane:** keep it whole, or merge it into one run (§4.6).
7. **Lexicon text:** 45 entries show internal spec references to the player (§1.7).
