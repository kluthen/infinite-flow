# The repository split — build plan

Status: v2 (2026-12-04): approved; gates N to L ruled at their defaults (D638); gate K done.
Approval: the owner, 2026-12-04, "Approve as proposed" (gate A, D638).
Written from: D637; the [structural review report §5](../v3/structural-review-report.md#5-q4-the-split)
and its evidence (A, C §7, D, F); `scripts/verify-boundaries.mjs` and the code at tag `v4.1.0`
(a84238f9), grounded 2026-12-04.

This plan follows the build-plan model (`~/.local/share/dev_team/references/build-plan-model.md`)
and states only its deltas.
It adds no behaviour to any of the three products: every chunk moves, wires or records what
exists.

## Read first

- **Three repositories, not one** (D637 supersedes D573's "one new repository holding the library
  and the game as npm workspaces"). This app, `kluthen/infinite-flow`, stays public. The library,
  `kluthen/infinite-flow-lib`, and the game, `kluthen/infinite-flow-game`, are private and empty
  today. Names are the driver's; the owner may rename (gate N).
- **This app pauses after v4.x** and keeps its **own frozen copy** of the library code: it does
  not consume the library package, and its ATD record is not re-cut. See
  [This app after the split](#this-app-after-the-split).
- **The seed is tag `v4.1.0`** (a84238f9). Commits on `main` after it are specs only. v4.0's open
  work on branch `release-v4.0` (wave 5, gates HT, L1, M5, P5, D636) is not part of the split and
  touches no library file that matters to the seed; if a v4.0.x fix later changes library code, it
  is ported to the library by decision (rule in chunk 1).
- **Another session works in this repository** (worktree `infinite_flow-issues`). Only chunks 1
  and 4 change this repository: `CLAUDE.md`, `README.md` and two spec registers, no code.
- **Never pushed without the owner's go** (gate P): the driver creates the commits; the owner says
  when each repository is pushed.

## What the library is

The library is the **enforced library set** of `verify:boundaries` (`libraryDirectories` in
`scripts/verify-boundaries.mjs`), nothing more:

| Folder | Files | Imports | Verdict |
| --- | --- | --- | --- |
| `src/domain/` | 141 | itself only, no package | **library** |
| `src/generation-worker/` | 13 | `domain/`, itself, no package | **library**, except `browser-generation-worker.ts` (the `new Worker` call) |
| `src/export/midi/` | 9 | `domain/`, itself, no package | **library** |
| `src/export/musicxml/` | 5 | `domain/`, itself, no package | **library** |
| `src/notation/` | 15 + 2 fonts | `vexflow/core` (10 imports), `domain/`, DOM in 2 files | **not library** (gate V): VexFlow and DOM rendering; the notation *model* is already library, in `src/domain/notation/` |
| `src/session/` | 42 | the library set only | **not library** (gate V): this app's session loop; the review's "session core once R2 holds" is a candidate for later |
| `src/shared/` | 3 | app glue, imported by components, workspace, jam | **not library** |
| `src/lexicon/`, `docs/music/` | — | none to `domain/` | **not library** (D574; gate X) |

Evidence: the four library folders have 0 boundary violations, types included, and import no
package (report §5, evidence E §2.3, A §4); no library file imports `shared/`, `notation/`,
`session/`, `components/` or `workspace/` (grep, 2026-12-04). The review's order of steps applies
(F §1): the app owns `new Worker`, the library exports pure functions (C §1.4); never rename the
hash-domain strings or the `ifk*` prefixes (A §3.2). Separate repositories cost a pipeline each
and private access tokens (C §7.5); this plan keeps that cost to one SSH key (see
[Consuming the library](#consuming-the-library)).

**Tests that move with it:** `tests/unit/domain/` (174 spec files), `tests/unit/generation-worker/`
(23), `tests/unit/export/midi/` and `tests/unit/export/musicxml/`, and the fixtures they read:
`tests/fixtures/replay-keys/`, `tests/fixtures/midi/`, `tests/fixtures/musicxml/`,
`tests/fixtures/vary-settings/`, the cold-generation goldens in
`tests/unit/domain/generation/orchestration/cold-generation-golden/`, and the named-stream and
register-tie goldens. A moved test that imports anything outside the library set (for example a
test of `browser-generation-worker.ts`) is dropped from the library and stays here. The unit
project already runs under `node`, so no jsdom moves.

**Intent that moves with it:** the atoms the four folders link to, 209 distinct
(`@spec-link`: domain 192, generation-worker 21, export/midi 11, export/musicxml 7, overlapping),
out of 560. This app's CONTRACT is `contract_infinite_flow_first_release`, its VISION
`vision_infinite_flow_first_release`.

## Seeding the library

**Recommended: keep the history** (gate H), with `git filter-repo` (installed) on a fresh clone of
tag `v4.1.0`:

1. `git clone --no-local <this repository> ~/work/infinite-flow-lib-seed`, then
   `git checkout -B main v4.1.0`, delete every other branch and **every tag** (the app's tags
   `v1.0` to `v4.1.0` would collide with the library's own semver tags and with
   `#semver:` ranges).
2. `git filter-repo --refs main` with one `--path` per library folder, test folder and fixture
   folder listed above, plus `--path LICENSE`. **No path renames**: `src/domain/…` stays where it
   is, so every `@spec-link`, `@test-link` and atom path stays valid.
3. Tag the seed `seed-app-v4.1.0` (not semver, so no range ever matches it).

What keeping it buys: `git log` and `blame` on every library line, the evidence trail the atoms
and decisions cite by commit. What it costs: a few minutes; history before a file entered a kept
path is cut (acceptable). A fresh copy (one commit) is the fallback if filter-repo misbehaves.

**Its tooling** (chunk 3): its own `package.json` (`"name": "infinite-flow-lib"`, `"private": true`,
`"type": "module"`, an `exports` map, `"prepare": "npm run build"`), a `tsc` build to `dist/` with
declarations, from `tsconfig.domain.json` (`lib: ES2023`, no DOM; `WebWorker` types only for the
worker entry), Vitest in `node`, ESLint and Prettier copied from this app, and a `quality` script:
`format:check`, `lint`, `lint:links`, `typecheck`, `test`, `build`, `verify:boundaries` (the
closed-set and no-package rules and the banned globals, cut down from this app's script), and
`atd:lint`, `atd:check` once chunk 6 lands. Plus `CLAUDE.md`, `.tech`, `LICENSE`, and a
`cve-watch` entry (security-advisor, cold start). The worker: the library keeps
`generation.worker.ts` as a side-effect entry exported at `infinite-flow-lib/worker`; each
consumer owns its `new Worker(...)` over a one-line file importing it.

**Versioning:** semver tags `vX.Y.Z` on `main`. `v1.0.0-rc.1` at wave 1's gate, `v1.0.0` at the
split gate. A change that alters any phrase a seed or a replay key produces is MAJOR.

## Consuming the library

**Recommended: a git-tag dependency over SSH** (gate C). In the game's `package.json`:
`"infinite-flow-lib": "git+ssh://git@github.com/kluthen/infinite-flow-lib.git#semver:^1.0.0"`.
npm clones the tag, installs the library's dev dependencies and runs its `prepare` build; the
lockfile pins the resolved commit. The owner's SSH key is the only credential.

- **While both change together** (local development): `npm link` or a temporary
  `npm install ../infinite-flow-lib`, never committed; the committed dependency is always a tag.
- **Rejected for now: GitHub Packages.** It needs a token with `read:packages` on every machine,
  container and CI that installs, plus a publish workflow: worth it once the game has CI or a
  deploy, not this weekend.
- **Rejected: an npm workspace in one repository** (D573's form): the owner ruled three
  repositories (D637).

## This app after the split

It keeps `src/domain/`, `src/generation-worker/` and the export encoders as they are: a **frozen
copy** of the library at `v4.1.0`. No package consumption, no ATD re-cut, no CONTRACT bump. The
rule (chunk 1): library changes are made in the library repository; this app takes one only for
a v4.x fix it needs, ported by hand and recorded by decision.

- **Trade-off:** the two copies drift as the library grows; this app gets none of the game's
  generator work. Acceptable while it is paused ("for some time", D637).
- **What a later resumption costs**, if this app is to receive library changes again: replace
  the four folders by the package (every import of them rewritten, the worker wired as above),
  re-record the replay-key corpora against the then library, and the ATD re-cut the review priced:
  79–122 two-sided atoms split, 62–84 parents re-rooted, a MAJOR CONTRACT bump, new IDs for the
  split halves, in tension with D557 (evidence D §3.3). About a version's worth of work; to be
  decided when it resumes, not now.

## The game's start

- **Scaffold** (chunk 7): Vite, Vue 3, TypeScript, Vitest, ESLint, Prettier, a `quality` script,
  `CLAUDE.md` (this app's music-theory rule and link-checking rule, the owner's Go-backend
  preference, its own declared-intent line), `.tech`, a `cve-watch` entry. No deploy, no VPS, no
  Caddy file.
- **From the library:** the generator and the replay keys through the package; a game-owned
  worker over `infinite-flow-lib/worker`. One smoke test proves consumption: the game replays the
  `ifk5` corpus cases through the package and gets the recorded phrases.
- **Its spec tree** (chunk 4, `spec-writer`): `specs/README.md`, `open-questions.md`,
  `decisions.md` starting at D1 with the inheritance (D637, D551, D553, D590), and a backlog
  seeded from [v5+](../v5-plus/README.md): the library and snippet seeds, the staff-only view, the
  items D553 moved (whole-file seed, rhythm ratios and editor, wider rhythm mutations), the
  cross-device review candidate; the candidates carried with v5+ (style packs, v3.x learning,
  the Firefox and Safari widening); instrument and sound selection as a highly important feature
  (D590); the [prior prototype's survey](../v5-plus/vue-beat-prototype-survey.md) and
  `~/work/vue_beat` itself (read-only: musical identity and Tone.js timbres to aim for, a source of
  intent, not a design to port); the endgame and far vision as input. The game's personas are
  not written yet: O313 moves there. The questions that follow the items move with them, closed
  here by a pointer: O48, O100–O102, O115, O116, O176, O313.
- **Its intent record** starts with its first master spec (`documentalist`'s spec ingestion), not
  this weekend: the game has no behaviour yet, and its VISION (scored fights) cannot share this
  app's.

## Invariants across the split

1. The hash-domain strings are never renamed: `'infinite-flow/seventh-chord/v1'`,
   `'infinite-flow/figure-draw/v1'`, `'infinite-flow/register-window/v1'`,
   `'infinite-flow/rhythm-change/v1'`, and the `pitch-tie`, `harmony-tie`, `rhythm-tie` templates
   (`src/domain/`). This app's `'infinite-flow/key-suggestion/v1'` (`src/jam/`) stays here.
2. The replay-key prefixes `ifk1.` to `ifk5.` (`src/generation-worker/phrase-replay-key.ts`) are
   never renamed, and a key made by this app replays identically through the library.
3. **The cross-repository corpus check** (chunk 5): in the library, the four replay-key corpora
   (`ifk1-v2.0`, `v3.0-neutral-jazz`, `v3.1-corpus`, `v3.2-corpus`), the cold-generation goldens
   and the MIDI and MusicXML goldens pass; a script compares each fixture file's hash with this
   app's at `v4.1.0` and fails on any difference; a test pins the strings of items 1 and 2.

## Licences, attribution and privacy

- **This public repository keeps** everything it has: its code (frozen library copy included), its
  specs, ATD record, `docs/`, the fonts and `THIRD_PARTY_LICENSES.md`. Nothing from the private
  repositories is copied here; this plan names them, nothing more.
- **The library** needs no third-party runtime code and no font. It carries this app's `LICENSE`
  (MIT; its code is already public under it). Its `.atd` holds a LAN address: acceptable in a
  private repository, never copied to a public one.
- **The game** adds attributions as it adds dependencies: VexFlow (MIT) and the Bravura and
  Academico fonts (SIL OFL 1.1, Reserved Font Names, with their licence texts) if it takes
  `src/notation/`; Tone.js (MIT) if it uses it (this app does not: D608). Its own licence is
  gate L.
- **Privacy:** no personal data in either new repository beyond the commit authors and `LICENSE`'s
  holder; nothing personal in issues, specs or package names; both repositories stay private
  until the owner says otherwise (checked at the split gate).

## Gates

| Gate | What | Cleared by | Blocks | Status |
| --- | --- | --- | --- | --- |
| A | Approve this plan | owner | wave 1 | done 2026-12-04: "Approve as proposed" (D638) |
| N | Repository and package names (O326). Ruled: keep `infinite-flow-lib`, `infinite-flow-game`; package name `infinite-flow-lib` | owner | chunks 2, 7 | done 2026-12-04 (D638) |
| H | Keep the library's history (O327). Ruled: yes, `git filter-repo` from `v4.1.0`, all app tags dropped | owner | chunk 2 | done 2026-12-04 (D638) |
| C | How the game consumes the library (O328). Ruled: git-tag dependency over SSH, `#semver:`; `npm link` locally | owner | chunks 3, 7 | done 2026-12-04 (D638) |
| V | What beyond the enforced set goes to the library (O329). Ruled: nothing; `src/notation/` (VexFlow) and `src/session/` stay out, the game copies them when it needs them | owner | chunk 2 | done 2026-12-04 (D638) |
| X | What of the lexicon and `docs/music/` the game may use (O330). Ruled: anything, read from this public repository at a tag and copied into the game when a feature needs it; not in the library (D574) | owner | chunk 4 | done 2026-12-04 (D638) |
| L | The private repositories' licences (O331). Ruled: the library MIT (its code is MIT already), the game no licence (all rights reserved) while private | owner | chunks 3, 7 | done 2026-12-04 (D638) |
| K | SSH access: `git ls-remote` on both private repositories from the owner's machine | driver, owner | wave 1 | done 2026-12-04: the driver's `git ls-remote` on both succeeded; both still empty |
| P | The owner's go to push each repository (this app's chunk 1, the library, the game) | owner | each wave's merge | done 2026-12-04: "do merge and push, you may proceed up until the split is complete" (covers wave 2 and the split gate) |

Gates N to L were ruled in one message with the plan's approval (D638); the unversioned
candidates' placement with v5+ in the game was confirmed with them.

## Waves

| Wave | Chunks | Waits for | Status |
| --- | --- | --- | --- |
| 1 (Saturday) | 1, 2, 3, 4 | A, N, H, V, X, L, K | merged 2026-12-04 in all three repositories; lib `v1.0.0-rc.1` |
| 2 (Sunday) | 5, 6, 7 | wave 1's gate, lib `v1.0.0-rc.1`, C | merged 2026-12-04; split gate passed, lib `v1.0.0` |

```
2 ──> 3 ──> 5 ──┐
       ├──> 6 ──┼──> split gate
       └──> 7 ──┘
1, 4 (independent)
```

Wave 1's in-wave edge 2 → 3 is allowed: the library's layout (no path renames) is fixed by this
plan, which serves as its capture. Wave 2 has three independent chunks.

## Workflow deltas

- **Three repositories.** Each chunk names its repository. Wave branches `split-w<n>` exist in
  each repository a wave touches; chunk branches `split-c<id>-<slug>`. Checkouts:
  `~/work/infinite-flow-lib`, `~/work/infinite-flow-game`; worktrees beside them
  (`~/work/infinite-flow-lib-w1`, …). Chunk 2's seed is the library's first `main`; chunk 4 and
  chunk 7 make the game's first commits on its wave branch.
- **Intent gating.** This app: wave 1's preflight is a peek for chunk 1 (no code). The library
  has no record until chunk 6; chunks 2, 3 and 5 are governed by this plan and by the copied atoms
  they keep unchanged; the library's wave-2 sync runs after chunk 6. The game has none this
  weekend.
- **Verification.** Chunk checks as the model says. Wave gate per repository: `npm run quality`
  in each repository the wave changed (this app's is the full chain in `package.json`). No
  sweep, no bundle figure (no product changes).
- **Dependencies.** Every new `package.json` goes through `security-advisor` (skill
  `dependency-gating-protocol`), once per repository at its wave gate.
- κ = 1.

## Chunks

### Chunk 1 — This app: the pause and the frozen copy

Status: merged (w1, 2ec71edc)
Wave: 1
Depends on: A
Architecture capture: none
Record: d8599840, merged 2ec71edc; no deviation.

- Goal: this repository says it is paused and that its library code is a frozen copy.
- Scope: a `CLAUDE.md` section "After the split" (the rule: library changes go to the library
  repository; a v4.x fix needing library code is ported by decision; never rename the invariants
  of this plan); a short `README.md` paragraph (no links to the private repositories). Out: any
  code, any atom.
- Files: `CLAUDE.md`, `README.md`.
- Atoms: none.
- Revisions: none.
- Done when: both texts state the pause (D637) and the rule; `npm run lint:links` passes.
- Verification: chunk checks.

### Chunk 2 — Library: the seed with its history

Status: merged (w1, library main 801999be)
Wave: 1
Depends on: N, H, V, K
Architecture capture: the library's layout: the four folders, their tests and fixtures at their
current paths; the worker entry at `src/generation-worker/generation.worker.ts`.

- Goal: the library repository's `main` holds the library code, tests and fixtures with their
  history, from `v4.1.0`.
- Scope: the procedure in [Seeding the library](#seeding-the-library); drop
  `browser-generation-worker.ts` and any moved test importing outside the set, in one commit
  after the filter; the `seed-app-v4.1.0` tag. Out: tooling (chunk 3).
- Files: the library repository (new); nothing here.
- Atoms: the 209 linked from the four folders (unchanged).
- Revisions: none.
- Done when: `git log` shows history for `src/domain/`; no app tag exists; the tree holds only
  the listed paths plus `LICENSE`; a grep finds no import outside the set.
- Verification: chunk checks (no test run yet: no `package.json` until chunk 3).

Record: library `main` 801999be (drop commit) over the filtered v4.1.0 7eb6084b, tagged
`seed-app-v4.1.0`. Paths beyond the plan's list: `tests/fixtures/stray-notes/`,
`tests/sweep/figure-census.ts`. Dropped: `browser-generation-worker.ts`, 12 spec files and 2
v3.2 corpus case helpers that reach outside the set (wave log).

### Chunk 3 — Library: tooling, build and quality

Status: merged (w1, library split-w1 eda60a88)
Wave: 1
Depends on: 2, C, L
Architecture capture: the package's public surface: `exports` (root, `./worker`), `dist/` output.

- Goal: the library builds, tests and checks itself, and can be installed from a tag.
- Scope: as [its tooling](#seeding-the-library) says; `CLAUDE.md` (music-theory rule, link rule,
  invariants, declared-intent line), `.tech` and `cve-watch` (security-advisor, cold start),
  `.gitignore`, `.remarkrc.mjs`. Out: ATD (chunk 6).
- Files: library `package.json`, `package-lock.json`, `tsconfig*.json`, `vitest.config.ts`,
  `eslint.config.js`, `.prettierrc.json`, `scripts/verify-boundaries.mjs`, `CLAUDE.md`, `.tech`,
  `LICENSE`.
- Atoms: none changed.
- Revisions: none.
- Done when: `npm run quality` passes in the library; `npm pack` holds `dist/` with declarations;
  the moved unit tests all pass (count recorded in the wave log against this app's).
- Verification: chunk checks; the unit-test time beside this app's (the review's expected gain,
  E §6) in the wave log.
- Split rule: 3a package, build, tests, quality; 3b `CLAUDE.md`, `.tech`, `verify-boundaries`,
  licences.

Record: 3a 3d03887c, 3b 20857eb4, merged eda60a88 (library). Differs from the plan (wave log,
D1–D5): build lib ES2023 + WebWorker for all of `src/generation-worker/`; root barrel
`src/index.ts`; 18 `@/domain` imports in `src/export/` made relative; a post-`tsc` step adds
`.js` extensions in `dist/`; extra config and script files.

### Chunk 4 — Game: its spec tree

Status: merged (w1, 09d1ce4c; game split-w1 91eeddd)
Wave: 1
Depends on: X
Architecture capture: none

- Goal: the game repository starts with a spec tree a cold session can resume from.
- Scope: as [the game's start](#the-games-start) says; `spec-writer` writes it; the carried
  questions are closed here with a pointer in `decisions.md` (one entry). Out: personas (O313,
  to write with the owner), any master spec.
- Files: game `specs/README.md`, `specs/open-questions.md`, `specs/decisions.md`,
  `specs/backlog.md`, `specs/inputs/` (copied survey); this repository's `specs/open-questions.md`,
  `specs/decisions.md`.
- Atoms: none.
- Revisions: none.
- Done when: every v5+ item and every carried question has one home in the game's tree; this
  register no longer lists them; link lint passes in both.
- Verification: chunk checks.

Record: game 91eeddd; app 48319774, merged 09d1ce4c (D639). Beyond the Files line:
`specs/README.md` here (its snapshot); the game's `inputs/` also holds copies of the endgame and
far vision. Three roadmap candidates (D217, D210, D540) left here pending the owner (wave log).

### Chunk 5 — Library: the invariants and the cross-repository corpus check

Status: merged (w2, library split-w2 52af6e1f)
Wave: 2
Depends on: 3
Architecture capture: none
Record: 2fd40c9a, merged 52af6e1f (library); no deviation.

- Goal: the library proves it replays every seed and key exactly as this app does.
- Scope: invariant 3 (fixture-hash comparison script against this app at `v4.1.0`, part of
  `quality` when the app checkout is present, skipped with a notice otherwise); a test pinning
  the hash-domain strings and `ifk*` prefixes.
- Files: library `scripts/check-corpus-parity.mjs`, `tests/unit/invariants.spec.ts`,
  `package.json`.
- Atoms: the replay-key atoms (unchanged).
- Revisions: none.
- Done when: the four corpora, the cold-generation goldens and the MIDI and MusicXML goldens pass;
  the parity script reports every fixture identical; changing one pinned string fails a test.
- Verification: chunk checks.

### Chunk 6 — Library: its ATD record

Status: merged (w2, library split-w2 0d2d3bad)
Wave: 2
Depends on: 3
Architecture capture: the library's VISION and CONTRACT (`vision_infinite_flow_lib`,
`contract_infinite_flow_lib` 1.0.0).

- Goal: the library has its own intent record, seeded from the atoms its code links to.
- Scope: `documentalist` copies the linked atoms and their parent chains, unchanged in ID; a
  two-sided atom is copied whole and its app-side clauses marked out of scope for the library
  (no re-cut here; this app's record is untouched); writes the library VISION and CONTRACT;
  `.atd`, `atd:lint` and `atd:check` in `quality`.
- Files: library `docs/*.atom.md`, `.atd`, `package.json`.
- Atoms: the 209 and their parents.
- Revisions: in the library only, as above.
- Done when: `atd:lint` and `atd:check` pass; every `@spec-link` in the library resolves.
- Verification: chunk checks; run alone (an audit saturates the machine).

Record: 1dc57dba, merged 0d2d3bad (library). 221 linked atoms (214 by `@spec-link`, not 209)
plus 82 ancestors; 96 two-sided and the ancestors marked "Library scope:" (52 STABLE BUSINESS by
`--force`, as this chunk's revision); VISION and CONTRACT at DRAFT for the owner (wave log).

### Chunk 7 — Game: scaffold and first consumption

Status: merged (w2, game split-w2 effa70b)
Wave: 2
Depends on: 3, C, L, lib `v1.0.0-rc.1`
Architecture capture: the game's worker over `infinite-flow-lib/worker`.

- Goal: the game builds, depends on the library by tag and replays the library's corpus.
- Scope: as [the game's start](#the-games-start) says; the dependency at `#v1.0.0-rc.1`, moved to
  `#semver:^1.0.0` at the split gate; the smoke test. Out: any game feature, deploy, ATD.
- Files: game `package.json`, `package-lock.json`, `vite.config.ts`, `vitest.config.ts`,
  `tsconfig*.json`, `eslint.config.js`, `src/main.ts`, `src/App.vue`,
  `src/generation.worker.ts`, `tests/smoke/replay-corpus.spec.ts`, `CLAUDE.md`, `.tech`.
- Atoms: none.
- Revisions: none.
- Done when: a clean clone runs `npm ci && npm run quality`; the smoke test passes.
- Verification: chunk checks.
- Split rule: 7a tooling and `CLAUDE.md`, `.tech`; 7b the dependency, worker and smoke test.

Record: 7a 3045d8f, 7b e0751e8, merged effa70b (game). The library records no `ifk5` corpus, so
the smoke test replays the newest recorded one, v3.2 (297 ifk4 keys), copied from the library at
`v1.0.0-rc.1` (accepted by the driver, wave log).

## The split gate

After wave 2's gate:

1. Library tagged `v1.0.0`; the game moved to `#semver:^1.0.0`, `npm ci && npm run quality`
   green from a clean clone.
2. `npm run quality` green in all three repositories; chunk 5's parity check green.
3. `gh repo view --json visibility` says PRIVATE for both new repositories; this repository holds
   no file from them.
4. `cve-watch` lists both new repositories.
5. Memory and the resume stack point at the three repositories (the driver).
