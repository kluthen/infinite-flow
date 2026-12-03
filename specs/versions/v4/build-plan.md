# Infinite Flow v4.0 — Build Plan

Status: v13 (2026-12-03): wave 5 and the release gate run from branch `release-v4.0`, cut from
`main` b24f2316 (wave branch `v4.0-w5` cut from it), merged into `main` after the tag; `main`
carries v4.1 (spec D632).
v12 (2026-12-03): wave 4 closes with 11a; 11b moved to wave 5 alone, behind HT, L1 and
gate P5; the release gate follows wave 5; M5 owed at the release gate (spec D620).
v11 (2026-12-03): chunk 11 split into 11a, the lights' off-timing, run now, and 11b,
tuning after HT and L1; gate P4 added; gate HT's device to be settled with the owner (spec D619).
v10 (2026-12-03): Q90 settled by wave 3's gate measurement, its remedy (ux D512) built in
wave 3; gate HT checks only the playing light; chunk 11 loses Q90's remedy (spec D618).
v9 (2026-12-03): wave 3's preflight corrections (gate P3) written in: chunk 9's and
chunk 10's atoms, chunk 9's two watch points, chunk 10's saved review-preference key kept.
v8 (2026-12-03): no playing lights on a phone, chunk 9's scope, design docs and done-when
narrowed (spec D617). v7 (2026-12-03): gate B3 decided for lever E, built on the wave branch before wave 2
merges, the start-up budget kept (spec D616). v6 (2026-12-03): the owner's answers to wave 2's
report: the outdated-tab exception reworded
at wave 2's sync (gate OT, spec D612); M5 at wave 3's gate (spec D613); gate B3, the start-up
budget decided before chunk 9 (spec D614); branch `v4.0-c1-spike` deleted (spec D615). v5
(2026-12-02): wave 2's preflight corrections (gate P2) written in: the captures named,
chunks 6, 7 and 8's atoms, revisions and files; the owner accepted D609 (spec D611). v4 (2026-12-01):
phones gate nothing (spec D607); gate SPK decided for plain Web Audio, so chunk 6 builds its
fallback scope with no dependency, and the library's setup at Start is read (spec D608, D609).
Approved by the owner (spec D601); carries wave 1's preflight corrections (spec D602, D603) and one
chunk open at a time (spec D606).

Written from the [v4.0 master spec](master-spec.md) v1.0.6 (approved by the owner on 2026-11-24,
spec D596; its patches by spec D597, D604, D605, D607–D609, D612, D616, D617) and the v4.0 design at the `ui_ux/` root (ux D499–D507, merged on
`main` at ade38c12): the [phrase workspace](../../../ui_ux/screens/phrase-workspace/handoff.md),
the [last session review](../../../ui_ux/screens/last-session-review/handoff.md), and the
[play session](../../../ui_ux/flows/play-session/handoff.md),
[Jam](../../../ui_ux/flows/jam/handoff.md),
[review and export](../../../ui_ux/flows/review-and-export/handoff.md) and
[saved data](../../../ui_ux/flows/saved-data/handoff.md) flows, in their lines marked
`[v4.0 new]` or `[v4.0 changed]`. Declared intent: the
[v4.0 intent change set](../../../docs/release/v4.0-intent-change-set.md) (ingested on `main` at
256031e6: 41 DRAFT atoms tagged `release-v4.0`, 7 atoms tagged `changes-in-v4.0`, part A's STABLE
wordings for the owner's sign-off, part F's captures). Code facts:
[master spec §11](master-spec.md#11-the-existing-system), read on `main` 6d4c33c3 and checked
again on ade38c12 for this plan (gate G0). The plan follows the build-plan model
(`~/.local/share/dev_team/references/build-plan-model.md`) through the project's
[build workflow](../v3/build-workflow.md). Music terms: the
[lexicon](../../../docs/music/lexicon.md).

## Read first

- **The lead does not change.** No chunk touches the generator, `src/domain/events/`, the
  notation, acknowledgement, the replay keys or the guides' notes. The backing's notes and the
  guides' notes stay byte-identical to v3.4 on the recorded corpora; only the backing's sound
  changes (once the sound library is adopted).
- **Wave 1 opened with a spike** whose prototype is never merged. It settled O322 for plain Web
  Audio with a small AudioWorklet (gate SPK, spec D608); chunk 6 builds that, with no dependency.
- **Phones gate nothing** (spec D607): no figure is taken on a phone. The laptop's figures and the
  tablet's hand check HT gate as written. No playing lights on a phone (spec D617): a phone keeps
  what the shared mix gives, nothing phone-only is built or checked, and nothing breaks there.
- **Start-up:** wave 2's chunks left 409,567 B of the 400 KiB (409,600 B) start-up budget
  (394,052 B at v3.4): chunk 7's transport called the arranger, so every part renderer was
  start-up code. Gate B3 chose **lever E** (spec D616), built on the wave branch before wave 2
  merges ([workflow deltas](#workflow-deltas)): measured at 396,337 B, it leaves 13,263 B for wave
  3's controls (estimated 3.3 to 6.8 KB). The budget stays; raising it is the owner's call only
  (spec D571), and an overrun takes a lever. The sound library and the arranger never enter the
  first load.
- **Contract bumps** (spec D600): none at ingestion; one MAJOR per wave sync that applies a part A
  item (the first 20.0.0); a MINOR per promotion at the release sync. `rule_no_recorded_sound`
  goes STABLE in the sync that applies A1, and the first such sync also drops "playback of the
  generated lead line" from `specification_browser_only_operation_verification` (spec D599).

## Gates

| Gate    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Cleared by                       | Blocks                                                                     | Status                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **A0**  | This plan approved by the owner (the master spec is: spec D596).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | The owner                        | Every chunk                                                                | done (2026-11-24, spec D601)                                                           |
| **D0**  | The v4.0 design set approved and merged (ux D499–D507).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The owner, `ux-writer`           | 5, 9, 10                                                                   | done (2026-11-24, ade38c12, spec D601; `ux-writer` records it in `ui_ux/decisions.md`) |
| **G0**  | The master spec's code facts read again on `main`, so the **Files** lines name real code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `spec-writer`                    | Every chunk                                                                | done (2026-11-24, on ade38c12)                                                         |
| **I0**  | `documentalist` ingests the master spec: DRAFT atoms, `changes-in-v4.0` marks, part A's wordings drafted.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `documentalist`                  | P1                                                                         | done (2026-11-24, 256031e6)                                                            |
| **T0**  | The token-source pass ([`ui_ux/todo.md`](../../../ui_ux/todo.md), v4.0's token-source pass): the three `v3.4` comments cleared, then `mix-row`, `mix-parts`, `part-light` (`is-lit`), `mix-volume-panel`, `mix-parts-note`, `--part-light-size`, `--part-light-ring-width` and `--mix-{thirds,counter-melody,fills,drums}-volume-{min,default}` at ux D503's starting values, in `src/styles/`; `ux-critic` checks them against the handoff. On `main` before wave 1, or on the wave branch before chunk 5's branch is cut.                                                                                                                                                                                       | `ux-writer`, `ux-critic`         | 5, 9                                                                       | done (2026-11-24, 1fb4c406, a72daef3; ux D508, D509)                                   |
| **S1**  | `security-advisor` dependency check (skill `dependency-gating-protocol`, preflight) on `tone` 15.1.22 and its runtime dependencies (`standardized-audio-context`, `tslib`), before chunk 1 installs it on the spike branch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `security-advisor`               | 1                                                                          | done (2026-11-24, clear; see the wave log)                                             |
| **C1**  | The owner signs off part A's STABLE wordings (A1–A6), recorded in the change set and in the commit that applies each (build workflow, contract sign-off).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | The owner, `documentalist`       | The merges of 6 (A1), 8 (A5, A6's kept sessions), 9 (A2–A4, A6's settings) | done (2026-11-24, spec D601; recorded in the change set at each applying sync)         |
| **P1**  | Wave 1's preflight: a verdict per chunk; before any code, the captures of chunk 2 (`entity_accompaniment_part`, `module_accompaniment_arranger`); `rule_responding_part_target` and `rule_responding_part_shapes` reworded to master spec v1.0.1 (spec D597: the target's chord, the four-note turn).                                                                                                                                                                                                                                                                                                                                                                                                             | `documentalist`                  | 1–5                                                                        | done (2026-11-24, d00357dd)                                                            |
| **SPK** | The spike's decision (O322): the measure table of [M3](#m3--the-spike) on the reference laptop and **hand check HS**, the owner hearing adapters A and B. Decided by the survey's rule ([master spec §9.1](master-spec.md#91-the-library)) for plain Web Audio with a small AudioWorklet, closing O322; chunk 6's fallback scope stands.                                                                                                                                                                                                                                                                                                                                                                          | The wave driver, the owner       | 6                                                                          | done (2026-12-01, spec D608)                                                           |
| **P2**  | Wave 2's preflight, before chunk 8 starts: a verdict per chunk; before any code, chunk 6's capture (the sound library's loading and sounding, and the recorded-sound boundary), carrying only the fallback scope's items (spec D608: the worklet module and its setup at Start, the default chunk budget, no security policy change; none of Tone.js's lazy-chunk budget or `worker-src`), chunk 7's (a phrase's parts queued and sounded by part) and chunk 8's (the parts a session ends with). Captured as `module_sound_library_loading`, `module_sound_library_voices`, `module_recorded_sound_boundary` (chunk 6), `module_accompaniment_part_playback` (chunk 7) and `module_session_end_parts` (chunk 8). | `documentalist`                  | 6, 7, 8                                                                    | done (2026-12-01, 9cefc883)                                                            |
| **S2**  | `security-advisor` dependency check after chunk 6 merges. Not run: chunk 6 adds no dependency (spec D608).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `security-advisor`               | —                                                                          | not needed (spec D608)                                                                 |
| **OT**  | The outdated-tab exception (spec D612): `rule_outdated_tab_reads_what_it_can` and `rule_outdated_tab_stops_saving` reworded to state that a v3.4 tab reads a session v4.0 kept as damaged and, with saving on, can delete it ([master spec §10.4](master-spec.md#104-keeping-and-replay)). On the wave branch, inside wave 2's 20.0.0 (the contract has not left the wave branch), with the change set's record.                                                                                                                                                                                                                                                                                                  | `documentalist`                  | Wave 2's merge                                                             | done (2026-12-03, 2d9113a4)                                                            |
| **B3**  | The start-up budget decided before chunk 9 (spec D614, spec D571): a lever study (what each lever saves, at what cost, against wave 3's expected share), then the owner's call. Decided: lever E, built on the wave branch before wave 2 merges; no raise (spec D616).                                                                                                                                                                                                                                                                                                                                                                                                                                            | The wave driver, the owner       | Lever E, so wave 2's merge                                                 | done (2026-12-03, spec D616)                                                           |
| **P3**  | Wave 3's preflight: a verdict for chunks 9 and 10. No capture: neither decides an interface.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `documentalist`                  | 9, 10                                                                      | done (2026-12-03, 24b4615d)                                                            |
| **HT**  | **Hand check on the reference tablet on its stand**, right after chunk 9 merges: the playing light's readability at 70 to 100 cm (a filled disc told from a hollow ring). Q90 is settled by wave 3's gate measurement, its remedy (ux D512) built in wave 3 (spec D618). `ux-writer` stands by: a failure gets a token value, built in chunk 11b. The device is not settled (spec D619): the owner's only tablet is an iPad, which v4.0 does not support (WebKit, no Web MIDI), and it is not at hand; which device stands in for the reference tablet is the owner's to settle.                                                                                                                                  | The owner; `ux-writer` on a fail | 11b                                                                        | open: device to be settled with the owner                                              |
| **L1**  | **The listening check** ([master spec §13](master-spec.md#13-definition-of-done) item 11), after wave 3 merges, from the owner's [listening sheet](l1-listening-checklist.md): every timbre (spec D591), the parts' default volumes (ux D503), the lanes' numbers, the floor and the velocities (spec D598), whether the chords' top at E4 moves down, and spec D605's three corpus facts (no Counter-melody in a low instrument's High window, low windows' undoubled lead notes, short fills). Each change is recorded as a decision; chunk 11b builds them.                                                                                                                                                    | The owner                        | 11b                                                                        | open                                                                                   |
| **P4**  | Wave 4's preflight: a verdict for chunk 11a before it starts. No capture: it decides no interface.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `documentalist`                  | 11a                                                                        | done (2026-12-03, PROCEED; `module_accompaniment_part_playback` in the blast radius)   |
| **P5**  | Wave 5's preflight (spec D620): chunk 11b's atoms checked once HT and L1 have decided what it builds. No capture: it decides no interface.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `documentalist`                  | 11b                                                                        | open                                                                                   |
| **DP**  | Data preflight: not run. The repo has no data register, so no chunk carries a **Data** line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | —                                | —                                                                          | not needed                                                                             |
| **DEP** | The VPS's next deploy carrying a security policy change. Not needed: the security policy is unchanged (spec D608).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | —                                | —                                                                          | not needed (spec D608)                                                                 |

## Waves

| Wave | Chunks                                                                                                                                                         | Waits for                                                                                                                                                                                                                                                                                                                                                                                           | Status                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1    | 1 The sound-library spike · 2 The part shape and the arranger · 3 Thirds and Counter-melody · 4 Fills and Drums · 5 The parts' mix channels and saved settings | A0, G0, I0, P1; S1 (1); T0 (5). In-wave 2 → 3 and 2 → 4: P1's captures fix the part shape and the arranger's per-part functions, so 3 and 4 fill files 2 creates. 1, 3, 4 and 5 have no path between them and share no source file.                                                                                                                                                                 | merged (2026-11-25; chunk 1 waits on SPK) |
| 2    | 8 Kept sessions and the MIDI export · 6 The sound library adopted · 7 The parts played                                                                         | Wave 1 merged; P2 (before 8); SPK (6, done); C1 (merges of 6 and 8); OT and lever E (B3, spec D616), with M1 taken again (the wave's merge). Order 8, 6, 7 (spec D606): 8 needs neither SPK nor 6. In-wave 6 → 7: P2's capture of the sounding fixes what 7 calls; 8 → 7: P2's capture of the parts a session ends with fixes what 7 narrows. 8 has no path to 6 and shares no source file with it. | merged (2026-12-03)                       |
| 3    | 9 The part switches, lights and volumes · 10 The accompaniment tracks option                                                                                   | Wave 2 merged (with lever E); T0; P3; C1 (merge of 9). Two chunks: both need wave 2's sounding and records, and nothing else is left before the owner's checks. Hand check HT follows 9's merge; M5 runs at the wave's gate (spec D613); Q90's remedy (ux D512) is built at the wave's gate (spec D618).                                                                                            | merged (2026-12-03)                       |
| 4    | 11a The lights' off-timing                                                                                                                                     | Wave 3 merged; P4. One chunk: 11a, chunk 11's first half (spec D619); its second half, 11b, waits on the owner's checks and moved to wave 5 (spec D620).                                                                                                                                                                                                                                            | gate passed (2026-12-03)                  |
| 5    | 11b Tuning after the owner's checks                                                                                                                            | Wave 4 merged; HT (device still to be settled, spec D619); L1; P5. One chunk: it can only be written from the owner's checks on the built app (spec D620). Dropped by decision if HT and L1 change nothing; the wave sync still runs to reword any atom number L1 moved (spec D598).                                                                                                                | planned                                   |

The [release gate](#release-gate) follows wave 5, or wave 4 if chunk 11b is dropped (spec D620). κ is 1, strictly (spec D606; the rule is in the
[workflow deltas](#workflow-deltas)): exactly one chunk is open at a time, a built chunk waiting
on a merge gate or an owner check still counts, and only gate work runs beside it. Inside wave 1
the order was 1, 2, 3, 4, 5; inside wave 2 it is 8, 6, 7; inside wave 3, 9, then 10.

```mermaid
flowchart LR
  A0{{A0: plan approved}}
  G0{{G0: code facts}}
  I0{{I0: ingestion}}
  T0{{T0: token-source pass}}
  S1{{S1: dependency check, preflight}}
  C1{{C1: part A wordings signed}}
  P1{{P1: wave 1 preflight and captures}}
  SPK{{SPK: spike decided, hand check HS}}
  P2{{P2: wave 2 preflight and captures}}
  P3{{P3: wave 3 preflight}}
  P4{{P4: wave 4 preflight}}
  P5{{P5: wave 5 preflight}}
  OT{{OT: outdated-tab rules reworded}}
  B3{{B3: start-up budget decided}}
  HT{{HT: lights readable}}
  L1{{L1: listening check}}
  subgraph W1[Wave 1]
    K1[1 Spike]
    K2[2 Part shape, arranger]
    K3[3 Thirds, Counter-melody]
    K4[4 Fills, Drums]
    K5[5 Mix channels, settings]
  end
  subgraph W2[Wave 2]
    K6[6 Sound library adopted]
    K7[7 Parts played]
    K8[8 Kept sessions, MIDI export]
  end
  subgraph W3[Wave 3]
    K9[9 Switches, lights, volumes]
    K10[10 Accompaniment tracks option]
  end
  subgraph W4[Wave 4]
    K11a[11a Lights' off-timing]
  end
  subgraph W5[Wave 5]
    K11b[11b Tuning]
  end
  RG[Release gate]
  A0 --> P1
  G0 --> P1
  I0 --> P1
  P1 --> K1
  P1 --> K2
  S1 --> K1
  K2 --> K3
  K2 --> K4
  T0 --> K5
  K1 --> SPK --> K6
  W1 --> P2
  P2 --> K6
  K6 --> K7
  K8 --> K7
  C1 --> K6
  C1 --> K8
  W2 --> OT
  OT --> P3
  W2 --> P3
  P3 --> K9
  B3 --> W2
  P3 --> K10
  C1 --> K9
  K9 --> HT
  W3 --> L1
  W3 --> P4
  P4 --> K11a
  W4 --> P5
  HT --> P5
  L1 --> P5
  P5 --> K11b
  W5 --> RG
```

The critical path runs P2 → 8 → 6 → 7 → wave 2's gate, B3 and lever E, OT and the merge → 9 → HT and L1 →
wave 5's 11b → the release gate (wave 4's 11a ran while HT and L1 wait; spec D620): with one chunk open at a time, wave 2's chunks run one after the other, and
SPK is decided.

## Workflow deltas

The [build workflow](../v3/build-workflow.md) holds for v4.0 with release name `v4.0`: wave
branches `v4.0-w<n>` in `/home/bastien/work/infinite_flow-v4.0-w<n>`, chunk branches
`v4.0-c<id>-<slug>` in `/home/bastien/work/infinite_flow-v4.0-c<id>`. v4.0's own:

- **Wave 5 and the release gate run from branch `release-v4.0`** (spec D632), cut from `main`
  b24f2316 in `/home/bastien/work/infinite_flow-release-v4.0`: wave 5's branch `v4.0-w5` is cut
  from it and merges back into it, the release gate (with HT, L1, M5, P5) runs on it, the
  `v4.0.0` tag is set on it, and it merges into `main` after the tag. `main` carries v4.1 and
  never merges into `release-v4.0`. A fix that matters to both is cherry-picked by decision.
- **One chunk open at a time** (κ = 1, strict, spec D606; for v4.0 it replaces the build
  workflow's κ line, whose exception for a chunk waiting on a sign-off no longer holds). A chunk
  is open from its dispatch until it has merged into the wave branch, or has left the wave by a
  recorded decision. A chunk that is built and waits on a merge gate or an owner check is still
  open: the next chunk starts only once it clears. Gate work that is not a chunk (a preflight, a
  capture, a measurement, the owner's checks) may run before a chunk starts or while one builds;
  a second chunk never runs beside the open one.
- **Chunk 1 is a spike and is not merged.** It runs on `v4.0-c1-spike` and stays there: its
  record is the measure table and the listening result in the wave log (`wave-log.md`, the wave driver's), and gate
  SPK. It is the one-chunk rule's only exception: since it never merges, it closed when it was
  built (b79c5c93), and what was left of it, hand check HS and the decision closing O322, was gate
  SPK's work (spec D608). Its worktree is removed, and branch `v4.0-c1-spike` was deleted on
  2026-12-03 on the owner's word, chunk 6 being merged (spec D615); the wave log keeps its record.
- **Corpus guard** (chunk level) for chunks 2, 4, 7 and 8: the v3.2 backing and file corpus
  (`tests/fixtures/sessions/v3.2-backing-and-files/`), the replay-key corpora
  (`tests/fixtures/replay-keys/`) and the cold-generation goldens run unchanged. Chunk 4's new
  stream must leave every lead draw as it was.
- **The sweep:** `npm run test:sweep` at wave 1's gate (chunks 2 and 4 render parts for every
  phrase of the sweep).
- **Lever E** (gate B3, spec D616), a fix on wave 2's branch in its own commit, traced to chunk 7
  and built before the wave merges; gate work, not a chunk, so it runs with no chunk open. The
  three places a phrase is queued (`workspace-session-start.ts`,
  `workspace-session-phrase-one-entry.ts`, `workspace-session-phrases.ts`) call
  `arrangeAccompaniment(arrangerPhraseOf(phrase), …)` right before `audio.queuePhrase(n, parts,
tempo)`; the transport takes the rendered parts and imports nothing from the arranger;
  `ARRANGER_VERSION` moves to its own module, re-exported by the arranger. No behaviour changes:
  [§10.2](master-spec.md#102-one-pure-arranger-on-the-library-side) and
  [§10.3](master-spec.md#103-playing) hold, and the backing and the guides are still queued from
  the arranger's parts (spec D602). Before its code, `documentalist` rewords
  `module_accompaniment_part_playback`'s interface (and any entry naming the transport as the
  arranger's caller) on the wave branch. Files: the three callers, `src/audio/transport-session.ts`,
  `src/audio/audio-transport.ts`, `src/audio/audio-ports.ts`, the arranger, the new version
  module and the files importing `ARRANGER_VERSION`, `docs/audio-transport.md`, and the tests that queue a phrase (about 65 call sites).
  Checks: chunk checks, the corpus guard, then wave 2's gate again from the full quality command,
  with M1 taken again (the study measured 396,337 B).
- **The start-up budget at every wave gate** (M1): all start-up JavaScript and the entry file
  against 394,052 B and the 409,600 B budget. The figure goes in the wave log and the wave's merge
  commit. The sound library has no named budget (M2).
- **Intent:** **Atoms** lines name the `release-v4.0` DRAFT atoms first, then existing atoms kept
  true; **Revisions** name the `changes-in-v4.0` atoms and the part A items. A part A item applies
  at the sync of the wave whose chunk builds it, with that wave's MAJOR bump (spec D600): wave 2
  applies A1, A5 and A6's kept-session half (20.0.0), with `rule_no_recorded_sound` promoted,
  spec D599's rewording and the two outdated-tab rules' exception (gate OT, spec D612); wave 3 applies A2, A3, A4 and A6's settings half, the eight mix keys chunk
  5 builds (21.0.0, spec D603). Wave 4's sync rewords any number L1 moved (spec D598).
- **The lexicon entries land with the chunks that build what they describe** (ux D501): chunk 9
  adds the four App controls entries (`Thirds`, `Counter-melody`, `Fills`, `Drums`, from the popup
  lines in the [phrase workspace handoff](../../../ui_ux/screens/phrase-workspace/handoff.md)) and
  the app-meaning updates of Accompaniment, Accompaniment role, Counter-melody, Fill, Groove and
  Parallel thirds and sixths; chunk 10 the export option's word if ux D501 lists one. Written by
  the lexicon's owners (`documentalist`, `ux-writer`) on the chunk's branch, never by the chunk
  owner alone; the lexicon page shows the file, so no entry may describe a part before it plays.
- **Area documents:** `docs/audio-transport.md` (chunks 6, 7: the library, the parts on the bus,
  the lights' timing), `docs/export.md` (chunk 8), `docs/storage.md` (chunks 5, 8),
  `docs/phrase-workspace.md` (chunks 9, 10), `docs/testing.md` (every new seam: the library loader's
  fake, the parts' corpus), `README.md` (the quality-gate table: the recorded-sound check).
- **Wave log:** `wave-log.md` beside this plan, the wave driver's (created at wave 1's start).

## Measurements and hand checks

### M1 — The start-up figure

At every wave gate: all start-up JavaScript and the entry file, against 394,052 B (v3.4, wave 3's
gate) and the 409,600 B budget. Waves 1 and 4 expect a delta of about 0; wave 2 only the loader's
few hundred bytes (its chunks took 14,672 B, chunk 7's transport calling the arranger; with lever
E the study measured 396,337 B, spec D616); wave 3 the controls' share, estimated 3.3 to 6.8 KB,
inside the 13,263 B lever E leaves. The library's or the arranger's code in the first load is a
failure.

### M2 — The sound library's chunk

Absent (spec D608): the fallback has no named budget. Its lazy chunk and worklet file keep
`verify:boundaries`' default budget for a JavaScript chunk (100 KiB minified), checked in every
run (the spike: about 4.5 kB for the chunk).

### M3 — The spike

Chunk 1, by the [sound library survey's spike plan](../../../docs/sound-library-survey.md#spike-plan):
chunk size, offline availability, one audio context, onset accuracy, in-graph delay, main thread,
audio thread (5 minutes, every part and the reverb on), playhead, start-up, stop and lifecycle,
sound, on the reference laptop (no phone rows, spec D607). The table is in the wave log with the
machine and the date; it decided gate SPK (spec D608).

### M4 — The arranger's cost

At wave 1's gate, on the reference laptop (no phone figure, spec D607): the longest render of one
phrase's parts at queue time, against 50 ms. It stays well under (the wave log), so the render
stays on the main thread at queue time ([master spec §10.2](master-spec.md#102-one-pure-arranger-on-the-library-side))
and chunk 7's scope is unchanged.

### M5 — Timing with every part on

At wave 3's gate (spec D613: the parts are switched on in the app only from chunk 9), on the
reference laptop (no phone figure, spec D607), the built app with every part and the reverb on at
240 BPM: the playhead within 20 ms of the audio, no main-thread task over 50 ms attributable to
audio, no underrun over 5 minutes ([master spec §13](master-spec.md#13-definition-of-done)
item 7); and, in the same run, the lights against the playhead's tolerance (item 6). Still open:
owed at the release gate (spec D620).

### Hand checks

| Check | What                                                                                              | Who, when                                                            |
| ----- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| HS    | The owner hears the spike's adapters A and B playing the test pattern and accepts one (gate SPK). | The owner, on the reference laptop; done (2026-12-01, spec D608)     |
| HT    | The lights' readability on the reference tablet on its stand (gate HT; spec D618).                | The owner, device to be settled (spec D619); `ux-writer` standing by |
| L1    | The listening check (gate L1).                                                                    | The owner, after wave 3 merges                                       |

## Chunks

### Chunk 1 — The sound-library spike

Status: built (b79c5c93 on `v4.0-c1-spike`, never merged; closed by gate SPK, spec D608)
Record: b79c5c93, never merged (spike). M3 on the laptop and hand check HS in the wave log; O322
closed for B (spec D608). Worktree removed 2026-12-01; branch deleted 2026-12-03 (spec D615).
Wave: 1
Depends on: A0, P1, S1
Architecture capture: none (nothing is merged)

- **Goal:** settle O322 by measurement and by ear: Tone.js 15.1.22 as an instrument and effect
  library, or plain Web Audio with a small AudioWorklet.
- **Scope:** the survey's spike plan on the branch `v4.0-c1-spike`: the seam widened for the spike;
  adapter A (Tone.js, deep imports, dynamic import on the Start click, `setContext(appContext,
true)`, the timbres of [master spec §9.2](master-spec.md#92-timbres)) and adapter B (native
  nodes plus one noise and drum AudioWorklet and one shared reverb) behind the same session bus;
  the fixed test pattern (four phrases, every voice, sixteenth hi-hats as the worst case, at 120
  and 240 BPM, voices joining and leaving at phrase boundaries); M3's measures. Out: anything
  merged, exports, settings, the interface.
- **Files:** on the spike branch only: `src/audio/sound-roles.ts`, `src/audio/web-audio-session-bus.ts`,
  `src/audio/web-audio-voices.ts`, new adapter files under `src/audio/`, a measurement page or
  script, `package.json` and the lockfile.
- **Spec sections:** [§9.1](master-spec.md#91-the-library), [§9.2](master-spec.md#92-timbres),
  [§9.4](master-spec.md#94-loading), [§10.6](master-spec.md#106-budgets-security-policy-and-boundaries); item 7.
- **Atoms:** none (a spike); its outcome informs `rule_voices_keep_lead_clear` and
  `rule_no_recorded_sound` (v4.0).
- **Revisions:** none.
- **Done when:** adapters A and B play the fixed test pattern on the spike branch, and M3's
  laptop rows are in the wave log. HS and the decision closing O322 were gate SPK's (spec D608).
- **Verification:** M3's laptop rows; the branch is not merged.

### Chunk 2 — The part shape and the arranger

Status: merged (w1, 334f9968)
Record: 48010891, merged 334f9968. No deviation. Choices inside the chunk: `AccompanimentSettings`
is `{ arrangerVersion: 1 }` (no setting changes a part's notes); converted parts' velocities 72
(backing, = the MIDI export's) and 64 (guides); roles `foundation` (backing, drums) and `guide`;
mix channel ids `backing`, `melody-guide`, `rhythm-guide`, `thirds`, `counter-melody`, `fills`,
`drums` (chunk 5 uses them).
Wave: 1
Depends on: A0, P1 (its captures; `entity_accompaniment_part`'s TECHNICAL INTERFACE reworded to
spec D602 by `documentalist` before the brief)
Architecture capture: (a) **`entity_accompaniment_part`**: a phrase's accompaniment as a list of
parts beside the unchanged timeline, each with its voice, role, mix channel and notes; a note's
start and length in whole-note fractions from the phrase's start, a concert pitch or a drum sound
(kick, snare, closed hi-hat), and a velocity; the backing's two voices and the two guides in the
same shape, converted from the renderers' unchanged output (spec D602). (b)
**`module_accompaniment_arranger`**: one pure function in `src/domain/backing/`
from the phrase's timeline, harmony, window, scale, seed and the accompaniment settings to the
phrase's parts, with one function per new part in a file of its own, and the lead's facts
(chord tones, long notes, rests) recomputed in a shared helper; inside the library line.

- **Goal:** one shape for every system voice, and the arranger that renders it, with the four new
  parts present and empty (a rest is always legal), so chunks 3 and 4 fill their own files.
- **Scope:** the part and note types, and the conversion of the backing's and guides' rendered
  notes into parts; the arranger, giving a phrase's backing parts, guide parts and the four new
  parts; the lead-facts helper; the four part functions returning no notes. `renderBacking` and
  `renderGuide` stay as they are, output types included (spec D602), so none of their importers
  changes: `src/audio/backing-track.ts`, `guide-track.ts`, `transport-session.ts`,
  `src/export/generated-notes-file.ts` and the test helpers `tests/unit/audio/backing-harmony.ts`,
  `tests/unit/export/backing-and-files-v32-sessions.ts`, `tests/unit/scripts/seventh-endings-plan.ts`.
  Out: any part's notes; the transport reading parts (chunk 7) and the export reading them (chunk
  8); any sound, settings, the interface.
- **Files:** new in `src/domain/backing/`: `accompaniment-part.ts` (the types and the conversion),
  `accompaniment-arranger.ts`, `lead-facts.ts`, and the stubs `thirds-part.ts`,
  `counter-melody-part.ts`, `fills-part.ts`, `drums-part.ts`; their unit tests. Read only:
  `backing-renderer.ts`, `guide-renderer.ts`.
- **Spec sections:** [§6.1](master-spec.md#61-rules-every-part-keeps),
  [§6.2](master-spec.md#62-backing), [§10.1](master-spec.md#101-the-lead-stays-one-voice-the-accompaniment-sits-beside-it),
  [§10.2](master-spec.md#102-one-pure-arranger-on-the-library-side); items 2, 3.
- **Atoms:** `req_accompaniment_parts`, `rule_parts_rendered_from_phrase_alone`,
  `rule_parts_read_chord_as_written`, `rule_part_rests_when_no_note_fits`,
  `rule_parts_deterministic`, `entity_accompaniment_part`, `module_accompaniment_arranger` (v4.0);
  `req_session_backing_track`, `entity_concert_event_timeline`, `req_guide_playback`,
  `rule_melody_guide_notes`, `rule_rhythm_guide_notes` (kept true). Drift check:
  `module_library_code_boundary`, `module_guide_playback_layers`.
- **Revisions:** none: the renderers keep their output types (spec D602), so
  `module_guide_playback_layers` stays true until chunk 7 revises it.
- **Done when:** the renderers' goldens pass untouched; the backing's and guides' parts carry the
  renderers' notes unchanged on the corpora; the arranger returns the four new parts empty for every
  corpus phrase; `src/domain/` still type-checks with no DOM and imports no package.
- **Verification:** chunk checks; the corpus guard; M4's harness placed at wave 1's gate.

### Chunk 3 — Thirds and Counter-melody

Status: merged (w1, d854b945)
Record: 08d8184d, merged d854b945. No deviation. Constants from §6.3, §6.4, §10.5: floor 48, lane
3–15 below the window with floor 48, velocities 64. Readings sent to `spec-writer` (wave log).
Wave: 1
Depends on: 2 (P1's captures fix the per-part function)
Architecture capture: none

- **Goal:** the highlighting and contrasting parts' notes, as §6.3 and §6.4 state them.
- **Scope:** Thirds: which lead notes, the third or sixth by chord tone, the MIDI 48 floor,
  chromatic notes left out, the lead note's timing. Counter-melody: the lane by the phrase's
  window, the guide tones (third and seventh, or third and fifth), nearest-note voice leading with
  the parallels to the bass skipped, held common tones, the timing that moves when the lead holds.
  The numbers as constants, tuned later (gate L1). Out: sound, settings.
- **Files:** `src/domain/backing/thirds-part.ts`, `counter-melody-part.ts`, `lead-facts.ts` (only
  if a fact is missing); their unit tests.
- **Spec sections:** [§6.3](master-spec.md#63-thirds-highlighting),
  [§6.4](master-spec.md#64-counter-melody-contrasting),
  [§6.6](master-spec.md#66-how-many-relation-parts-sound-at-once); items 1, 3, 4.
- **Atoms:** `req_highlighting_part`, `rule_highlighting_part_doubled_notes`,
  `rule_highlighting_part_pitch`, `rule_highlighting_part_floor`, `req_contrasting_part`,
  `rule_contrasting_part_lane`, `rule_contrasting_part_guide_tones`,
  `rule_contrasting_part_voice_leading`, `rule_contrasting_part_timing`,
  `rule_at_most_two_relation_parts`, `module_accompaniment_arranger`, `entity_accompaniment_part`
  (v4.0).
- **Revisions:** none.
- **Done when:** every rule of §6.3 and §6.4 holds as an invariant over a seeded corpus of phrases
  covering every built-in window, My instrument, seventh chords on and off, and chromatic lead
  notes; no Counter-melody note crosses the lead.
- **Verification:** chunk checks.

### Chunk 4 — Fills and Drums

Status: merged (w1, a27079cb)
Record: f2650eba, merged a27079cb. Stopped once on §6.5's reversal reading (WIP 493ce817), built
to spec D604 and D605. `STREAM_REGISTRY_VERSION` 1 → 2 with `fill-shape`; the named-stream golden
regenerated as v2 (label mixing only, no lead stage draws from it). Drum hits an eighth (D605).
Wave: 1
Depends on: 2 (P1's captures fix the per-part function), P1 (the two responding atoms reworded)
Architecture capture: none

- **Goal:** the responding part and the drum part, as §6.5 and §6.7 state them, with the fill
  shape's one named stream.
- **Scope:** Fills: rests of a beat or longer; eighths from one eighth in, at most four; the target
  on the chord sounding at its start; the five four-note shapes, a shorter fill playing a shape's
  last notes; the window, reversing a shape that would leave it; the shape drawn from a new named
  stream of the phrase's seed, its label in the named registry only (`STREAM_LABELS`,
  `STREAM_REGISTRY_VERSION` stepped), the indexed registry and its version untouched. Drums: the
  one groove with its velocities. Out: sound, settings.
- **Files:** `src/domain/backing/fills-part.ts`, `drums-part.ts`; `src/domain/random/streams.ts`;
  their unit tests.
- **Spec sections:** [§6.5](master-spec.md#65-fills-responding), [§6.7](master-spec.md#67-drums-foundation),
  [§6.6](master-spec.md#66-how-many-relation-parts-sound-at-once); items 1, 3, 4.
- **Atoms:** `req_responding_part`, `rule_responding_part_in_long_rests`,
  `rule_responding_part_rhythm`, `rule_responding_part_target`, `rule_responding_part_shapes`,
  `rule_responding_part_register`, `req_drum_part`, `rule_at_most_two_relation_parts`,
  `module_accompaniment_arranger`, `entity_accompaniment_part` (v4.0);
  `module_named_stream_pseudorandomness`, `module_settings_mutation` (kept true).
- **Revisions:** `module_named_stream_pseudorandomness`: the new label and the named registry's
  step; its two sentences the stream makes false go ("no generation stage draws from a named
  stream", and `deriveNamedStream` having no caller outside its file).
- **Done when:** every rule of §6.5 and §6.7 holds over the corpus of chunk 3; Thirds and Fills
  never overlap; the lead's draws are unchanged on every replay-key corpus.
- **Verification:** chunk checks; the corpus guard; the sweep placed at wave 1's gate.

### Chunk 5 — The parts' mix channels and saved settings

Status: merged (w1, 419d1741)
Record: 6973f2ee, merged 419d1741. No deviation. Outside its Files: `audio-transport.ts`'s
`startingMix` checks every channel of `MIX_CHANNELS` (it named four). The guide-off baseline test
filters the parts' eight unlock gains like the guides' and asserts them apart.
Wave: 1
Depends on: A0, P1, T0 (the volume tokens)
Architecture capture: none

- **Goal:** the mix and the saved settings know the four parts: a switch and a volume each, off by
  default, starting volumes from the token source.
- **Scope:** four mix channels in `sound-roles.ts`' channel list and `AudioMix`; their gains;
  eight settings keys with defaults and tolerant loading, so v3.4 settings load with the parts off
  at their default volumes; saving on change through the existing path. Tolerant loading only: no
  new settings data version and no upgrade step, either of which would change STABLE
  `module_settings_upgrade_step` and need the owner's sign-off. Out: the switches on screen (chunk
  9), any sound (chunks 6, 7).
- **Files:** `src/audio/audio-mix.ts`, `src/audio/sound-roles.ts` (the channel list only),
  `src/storage/records/settings-record.ts`, `src/storage/records/setting-defaults.ts`; their unit
  tests.
- **Spec sections:** [§8](master-spec.md#8-controls), [§10.3](master-spec.md#103-playing); item 5.
- **Design docs:** [phrase workspace](../../../ui_ux/screens/phrase-workspace/handoff.md)
  (Saving and automatic changes: The parts in the mix);
  [saved data](../../../ui_ux/flows/saved-data/handoff.md) (What Is Saved, and When).
- **Atoms:** `rule_parts_off_by_default` (v4.0); `req_session_audio_mix`,
  `rule_settings_saved_on_change`, `rule_saved_settings_load_tolerantly` (kept true; A2–A4 apply
  with chunk 9), `module_settings_upgrade_step`, `rule_outdated_tab_reads_what_it_can`,
  `rule_click_volume_never_silent`, `module_guide_playback_layers` (its mix layer) (kept true).
- **Revisions:** none in wave 1: A2–A4 and A6's settings half (the eight mix keys) apply at wave
  3's sync, with chunk 9 (spec D603).
- **Done when:** v3.4 settings records load unchanged with the four parts off; a changed part
  setting saves and reloads.
- **Verification:** chunk checks (storage on `fake-indexeddb`).

### Chunk 6 — The sound library adopted

Status: merged (w2, 48b93fbe)
Record: 560be39d (6a), b2c19f47 (6b), merged 48b93fbe. No deviation. Choices inside the chunk, for
the sync and L1: a note past a voice's polyphony replaces the oldest (5 ms fade); each reverb-fed
channel's send carries its own on/off and volume gain, set with the main one; the reverb's output
fades at Stop and is restored by the next session; the library is chosen at the session's first
scheduled backing note (phrase 1, spec D609); all three drums in the worklet.
Wave: 2
Depends on: SPK (done), P2 (its capture), C1 (merge, A1)
Architecture capture: **the sound library's loading and sounding**: the lazy chunk fetched when
the page is idle after its first paint, kept by the service worker with the worklet file; one
audio context, the library's voices and its worklet module set up on it as the session starts
(master spec §9.4, spec D609); ready, loading and failed states, a failed setup counting as a
failed load; a voice's sound as one data entry behind the sound-roles seam, sounded with an exact
audio time; the backing on oscillators when the library is late; the recorded-sound boundary
(part F's last item), with the default chunk budget and no security policy change. Captured by P2
as `module_sound_library_loading`, `module_sound_library_voices` and
`module_recorded_sound_boundary`, with the fallback scope's items only (spec D608).

- **Goal:** the system voices have their v4.0 sounds, loaded without touching start-up or the
  synchronous Start.
- **Scope (the fallback, spec D608):** no dependency; native-node voices built to §9.2's rows;
  one noise and drum AudioWorklet emitted as a `.js` file from `'self'` (precached, no security
  policy change); one shared convolution reverb with a generated impulse; the voices and the
  reverb as data entries in `sound-roles.ts`; the loader (the lazy chunk's idle fetch; at Start,
  the worklet module added and the reverb's impulse generated without delaying the count-in, as
  §9.4 reads it; ready, loading and failed states); the sounding layer playing library voices
  beside the oscillator voices, the backing on library voices when ready; the fade cutting every
  voice and the reverb's tail. `verify:boundaries`: the recorded-sound rewording (decoding and
  streaming recorded audio, `new Audio(`, `fetch(` and audio files stay banned;
  `createBufferSource` and `new AudioBuffer(` leave the ban; "no recorded sound" in its messages);
  no named budget (the default 100 KiB holds). The spike's branch held the fallback's prototype
  (the [workflow deltas](#workflow-deltas)); the Tone.js scope this chunk once carried is dropped
  (spec D608).
- **Out:** queuing the parts (chunk 7), the switches (chunk 9), the guides' and the click's sounds
  (unchanged).
- **Files:** new `src/audio/sound-library-loader.ts`, the native voices' module and
  `src/audio/worklets/`; `src/audio/sound-roles.ts`, `src/audio/web-audio-session-bus.ts`,
  `src/audio/web-audio-voices.ts`, `src/audio/web-audio-output.ts`;
  `scripts/verify-boundaries.mjs`; `vite.config.ts` only if the precache needs it; their tests.
- **Spec sections:** [§9.1](master-spec.md#91-the-library), [§9.2](master-spec.md#92-timbres),
  [§9.3](master-spec.md#93-sound-as-data-selection-locked), [§9.4](master-spec.md#94-loading),
  [§10.6](master-spec.md#106-budgets-security-policy-and-boundaries); items 7, 8, 9.
- **Atoms:** `rule_voice_sounds_not_chosen`, `rule_voices_keep_lead_clear`, `rule_no_recorded_sound`,
  `rule_session_start_never_waits_for_sound_library`, `rule_parts_unavailable_without_sound_library`
  (v4.0); `rule_audio_unlocked_by_player_click`, `rule_guide_sound_from_oscillators`,
  `rule_stop_ends_session`, `rule_playhead_follows_audio_clock`, `req_session_audio_mix` (kept
  true). Drift check: `module_guide_playback_layers`.
- **Revisions:** A1, `req_session_backing_track` (gate C1); `rule_no_recorded_sound` to STABLE;
  `specification_browser_only_operation_verification` (spec D599).
- **Done when:** one audio context in a Playwright run; the library absent from the first load
  (M1) and within the default chunk budget; a Start while the library is loading starts at once
  with the oscillator backing; a failed load or a failed setup leaves the parts unavailable; the
  boundary check passes with no audio file in the build.
- **Verification:** chunk checks; the Playwright context count; M1 at wave 2's gate.
- **Split rule:** 6a the loader, its setup at Start and the boundary check; 6b the voices, the
  worklet, the reverb and the sounding layer.

### Chunk 7 — The parts played

Status: merged (w2, 06e36efb)
Record: f875f40e (7a), d2c13723 (7b), merged 06e36efb. No deviation from the spec or the design.
Code shape for the sync: `src/audio/guide-track.ts` deleted, one placement function
(`scheduleParts` in `backing-track.ts`) for the backing, guides and parts; `queuePhrase` replaces
`queueBacking`; part sounding in `src/audio/web-audio-part-sound.ts`; within a window the bus
receives notes in time order across kinds. Pitched part notes at their voice's peak; only drums
use velocity. Start-up 409,567 B (33 B left).
Wave: 2
Depends on: 6 (P2's capture fixes the sounding), 8 (P2's capture fixes the parts a session ends
with), wave 1 (2–5)
Architecture capture: **a phrase's parts queued and sounded by part**: the session renders a
phrase's parts with the arranger right before it queues them, and the transport queues the
rendered parts per phrase (lever E, spec D616); the session bus sounds a note by part through the part's channel
gains; each part's notes as heard are available to the interface on the audio clock, corrected
for the output latency as the playhead is (the lights' source). Captured by P2 as
`module_accompaniment_part_playback`.

- **Goal:** in a running session the four parts sound as switched, from phrase 1's first beat, in
  plain sessions and in Jam, and stop with Stop.
- **Scope:** the transport queuing the arranger's output; every part rendered whether on or off;
  a part switched off silent at once, switched on joining at its next note; never in the count-in
  or a fresh Jam's capture, writing or read-in; the parts joining at the next phrase start when the
  library becomes ready mid-session; a part whose sounds failed during the session counted off in
  the parts the session ends with (chunk 8 keeps them); the heard-note signal for the lights; the
  arranger's render on the main thread at queue time (M4); the backing and the guides queued from their parts, no longer
  from the renderers' output (spec D602). Out: the switches and lights on screen (chunk 9).
- **Files:** `src/audio/transport-session.ts`, `src/audio/audio-transport.ts`,
  `src/audio/audio-ports.ts`, `src/audio/backing-track.ts`, `src/audio/guide-track.ts`; the
  workspace session start and phrase wiring (`src/components/workspace/workspace-session-start.ts`,
  `workspace-session-phrases.ts`, and `workspace-session-phrase-one-entry.ts`, the third place a
  phrase is queued: Jam's phrase 1); the parts a session ends with (`workspace-session-ends.ts`);
  their tests.
- **Spec sections:** [§6.1](master-spec.md#61-rules-every-part-keeps),
  [§7](master-spec.md#7-the-playing-lights), [§8](master-spec.md#8-controls),
  [§10.3](master-spec.md#103-playing); items 1, 5, 6.
- **Design docs:** [play session](../../../ui_ux/flows/play-session/handoff.md) (Count-in and
  Session Running: The parts and their lights; Ending and Saving: The parts);
  [Jam](../../../ui_ux/flows/jam/handoff.md) (Routing Rules: Phrase 1 sounds).
- **Atoms:** `req_accompaniment_parts`, `rule_parts_play_from_phrase_one`,
  `rule_parts_change_only_sound`, `rule_part_switch_takes_effect`, `rule_app_writes_every_part_note`,
  `rule_playing_light_follows_heard_sound`, `rule_parts_unavailable_without_sound_library` (v4.0);
  `rule_kept_session_content` (revised with chunk 8); `rule_jam_no_backing_before_phrase_one`,
  `rule_click_volume_never_silent`, `module_session_transport_tempo_map`,
  `module_session_start_without_phrase_one`, `req_guide_playback`, `rule_melody_guide_notes`,
  `rule_rhythm_guide_notes` (kept true).
- **Revisions:** `rule_stop_ends_session`, `rule_playhead_follows_audio_clock`,
  `module_guide_playback_layers` (its seam, sounding and queueing for the parts, deferring to
  `module_accompaniment_part_playback` and `module_sound_library_voices`; its first expectation
  reads "…apart from the mix gains each channel sets at unlock").
- **Done when:** a harness session with every part on plays each part's notes at their audio times;
  a mid-session switch behaves as §8 states; Jam's parts start with phrase 1; Stop fades every
  voice and the reverb's tail; a session whose sounds failed is kept with every part off.
- **Verification:** chunk checks; the corpus guard; M5 at wave 3's gate (spec D613).
- **Split rule:** 7a the transport and the bus (with the backing and guide tracks); 7b the session
  wiring, Jam and the heard-note signal.

### Chunk 8 — Kept sessions and the MIDI export

Status: merged (w2, d905d8ce)
Record: 27634a6e (8a), 615ede64 (8b), merged d905d8ce. No deviation; `saveEndedSession(...)`'s
shape unchanged (the parts reach the save through the session history). Choice inside the chunk,
to confirm at the sync: the pitched parts take the next free channels in order among the parts
present (one-based 3, 4, 5), drums on 10.
Wave: 2
Depends on: wave 1 (2–5), C1 (merge, A5 and A6's kept-session half)
Architecture capture: **the parts a session ends with**: at a session's end its save is handed
the parts on then, read from the mix's switches, beside the arranger's version; chunk 7 narrows
them (a part whose sounds failed counts off). The kept record's and codec's new fields are worded
from the built code at the sync (A6). Captured by P2 as `module_session_end_parts`.

- **Goal:** a kept session remembers which parts were on at its end, and the MIDI export carries
  them as tracks.
- **Scope:** the kept-session record's parts at the end and the arranger's version (1), with its
  codec and tolerant reading (sessions kept before v4.0 have none and render the backing only); the
  parts on at the end read from the mix's switches as the session ends (chunk 7 counts a part
  whose sounds failed off); the MIDI encoder writing the Backing
  track plus one track per part on at the end, rendered again for every exported phrase, drums on
  channel 10 with GM notes 36, 38, 42, the other parts at velocity 64; for the whole session and for
  favorites; the export taking the backing from the arranger's parts, no longer from
  `renderBacking`'s output (spec D602). MusicXML unchanged. Out: the option's wording on screen (chunk 10).
- **Files:** `src/storage/records/kept-session-record.ts`, `kept-session-body.ts`,
  `kept-session-body-read.ts`; `src/session/session-history.ts`; the session's save at its end
  (`src/components/workspace/workspace-session-ends.ts`, `workspace-session-save.ts`);
  `src/export/generated-notes-file.ts`,
  `src/export/midi/midi-encoder.ts`, `src/export/midi/midi-tracks.ts`,
  `src/export/midi/midi-export-input.ts`; their tests.
- **Spec sections:** [§10.4](master-spec.md#104-keeping-and-replay),
  [§10.5](master-spec.md#105-exports); items 5, 10.
- **Design docs:** [last session review](../../../ui_ux/screens/last-session-review/handoff.md)
  (Exports: Generated-notes export).
- **Atoms:** `rule_accompaniment_export_parts`, `rule_accompaniment_export_tracks`,
  `rule_earlier_kept_sessions_export_backing_only` (v4.0); `rule_guide_never_exported`,
  `rule_generated_notes_musicxml_export`, `rule_favorites_only_export`, `req_session_export`,
  `rule_jam_exports_open_with_doodle`, `module_kept_session_save` (kept true).
  `module_kept_session_save` is STABLE and on the CONTRACT: if this chunk changes
  `saveEndedSession(...)`'s shape, the owner's OK is needed at the wave sync (the change would
  ride 20.0.0).
- **Revisions:** A5 `rule_kept_session_content`, A6's kept-session half (the record's and codec's
  shapes, gate C1, spec D603);
  `rule_generated_notes_midi_export`, `module_review_export_pipeline`.
- **Done when:** a v3.4 kept session loads and exports byte-identically; a v4.0 session with parts
  on exports their tracks; the MIDI file of the backing-only case is unchanged.
- **Verification:** chunk checks; the corpus guard.
- **Split rule:** 8a the record and the session's end; 8b the MIDI encoder.

### Chunk 9 — The part switches, lights and volumes

Status: merged (w3, c1858313)
Record: 86a6789d (lexicon, `ux-writer`), b454e6bf (9a), 44f4230e (9b), merged c1858313. No
deviation. Choices inside the chunk: the one-beat hold in `part-lights.ts` (lit while the last
heard note is under one beat at the sounding tempo); the loader's read-only `SoundLibraryStatus`
port passed down to the mix (built once in `create-workspace-session.ts`); the unavailable state
updated only between sessions. Start-up 400,844 B.
Wave: 3
Depends on: wave 2 (with lever E, spec D616), T0, P3, C1 (merge, A2–A4 and A6's settings half)
Architecture capture: none

- **Goal:** the player sees, switches and hears the four parts, and their lights say which one is
  playing.
- **Scope:** the mix's two fixed rows (the parts and `Volume` on the second); the four part switches
  with their state word and the light inside, lit as the heard-note signal says, steady across
  silences under a beat, only while a part can sound, not colour alone, not announced; the
  `Volume` panel's eight sliders in two columns from `bp-tablet-landscape`; sounds still loading
  (nothing shown) and sounds unavailable (switches disabled, reading off, the one line; a failure
  mid-session waiting for the end). Two watch points (P3): the two-column `Volume` panel keeps the
  click's slider unable to reach silence (`rule_click_volume_never_silent`, STABLE, on the
  CONTRACT); "switches disabled, reading off" while sounds are unavailable is a display state only
  and never overwrites the player's saved part choices (`rule_saved_setting_is_players_choice`,
  STABLE, on the CONTRACT). The lexicon entries of the workflow deltas. Out: tuning
  (chunk 11b), the light's remedy (chunk 11b, if HT fails), any light, rule, style or test for a phone
  (below `bp-tablet-landscape`, spec D617).
- **Files:** `src/components/workspace/MixControls.vue`, `MixVolumePanel.vue`, `MixVolumeButton.vue`,
  `mix-volume-popover.ts`, a new part-switch component; `docs/music/lexicon.md` (by its owners);
  their unit and Playwright tests.
- **Spec sections:** [§7](master-spec.md#7-the-playing-lights), [§8](master-spec.md#8-controls),
  [§12](master-spec.md#12-for-the-design); items 5, 6.
- **Design docs:** [phrase workspace](../../../ui_ux/screens/phrase-workspace/handoff.md)
  (Audio mix: Two lines; Audio mix: The part switches; Audio mix: The playing light; Audio mix:
  Sounds unavailable; Audio mix: Sounds still loading; Audio mix: Volume popover; Audio mix: The
  parts' lexicon words; Responsive Behavior: The mix's lines; Volume panel columns; Edge cases: Sounds unavailable).
- **Atoms:** `req_accompaniment_parts` (the parent that scopes the lights, spec D617),
  `req_part_playing_lights`, `rule_playing_light_follows_heard_sound`,
  `rule_playing_light_steady`, `rule_playing_light_only_while_part_can_sound`,
  `rule_playing_light_not_colour_alone`, `rule_parts_never_drawn`, `rule_parts_off_by_default`,
  `rule_part_switch_takes_effect` (the light follows the switch, mid-session too),
  `rule_parts_unavailable_without_sound_library`,
  `rule_session_start_never_waits_for_sound_library` (sounds still loading) (v4.0);
  `rule_click_volume_never_silent`, `rule_saved_setting_is_players_choice` (kept true).
- **Revisions:** A2 `req_session_audio_mix`, A3 `rule_settings_saved_on_change`, A4
  `rule_saved_settings_load_tolerantly`, A6's settings half (the eight mix keys chunk 5 built; gate
  C1, spec D603).
- **Done when:** the handoff's pieces hold in the harness at the breakpoints that show the mix's
  lights (`bp-tablet-landscape` and up); below it the switches and `Volume` still work; the lights
  follow the heard notes within the playhead's tolerance; no new part is drawn on the score.
- **Verification:** chunk checks; the accessibility suite for the mix; hand check HT after merge;
  M5, with the lights, at wave 3's gate (spec D613).
- **Split rule:** 9a the rows, switches and lights; 9b the `Volume` panel and the unavailable state.

### Chunk 10 — The accompaniment tracks option

Status: merged (w3, c312df76)
Record: becb9073, merged c312df76. No deviation. The label lives in
`src/components/review/ReviewPanel.vue` (not on the Files line); the note text in
`accompaniment-tracks-note.ts`; internal names keep `backingTrack`, so `review.backingTrack` carries
over with no upgrade step.
Wave: 3
Depends on: 8, P3
Architecture capture: none

- **Goal:** the review's MIDI option reads `Accompaniment tracks`, with its line naming what it
  holds.
- **Scope:** the option's label and its line ("The backing only." or the parts on at the end); a
  choice saved for `Backing track` carried over: its saved key (`review.backingTrack` in
  `settings-record.ts`) keeps its name, so no settings upgrade step is needed (renaming it would
  need a Revision of `rule_saved_settings_load_tolerantly` and an upgrade step; not planned). Out:
  the encoder (chunk 8).
- **Files:** `src/components/workspace/use-review-exports.ts`, `review-export.ts`,
  `ReviewArea.vue`, `src/storage/records/settings-record.ts` (the review preference only); their
  tests.
- **Spec sections:** [§10.5](master-spec.md#105-exports); item 10.
- **Design docs:** [last session review](../../../ui_ux/screens/last-session-review/handoff.md)
  (Exports: Generated-notes export); [review and export](../../../ui_ux/flows/review-and-export/handoff.md)
  (Export).
- **Atoms:** `rule_accompaniment_export_parts`, `rule_earlier_kept_sessions_export_backing_only`
  (v4.0); `rule_generated_notes_midi_export`, `module_review_export_pipeline` (the saved review
  preference; both revised with chunk 8).
- **Revisions:** none beyond chunk 8's.
- **Done when:** the option and its line read as the handoff says for a backing-only session and
  for one with parts; a saved `Backing track` choice shows as `Accompaniment tracks`.
- **Verification:** chunk checks.

### Chunk 11a — The lights' off-timing

Status: merged (w4, 066e823b)
Record: 829a9556, merged 066e823b. No deviation. The hold now counts from the last heard note's
`until` (notes seen ahead of their start remembered, so a sub-frame note counts); the clock's lead
left as built (lights and playhead read the same heard time); `MixControls.vue` and
`transport-session.ts` untouched; the e2e heard-notes model in `part-lights.spec.ts` moved to the
note's end.
Wave: 4
Depends on: wave 3, P4
Architecture capture: none

- **Goal:** a part's light turns off within the playhead's tolerance of the audio, not up to a
  frame early (spec D619).
- **Scope:** the cause wave 3's headless M5 trial named (lights max 22.0 ms against 20 ms; wave
  log, wave 3's last entry): the hold measured from the last frame that saw the part sounding
  rather than from the end of its last heard note, plus the lead of the heard-notes clock the
  lights read against the playhead's. The light's on-timing, its one-beat hold across silences
  and the switch's immediate dark stay as built. Out: any token or look (chunk 11b, after HT), any
  phone (spec D617), the M5 page's measuring itself unless it misreads the light.
- **Files:** `src/components/workspace/part-lights.ts`, its reading in `MixControls.vue`; the
  heard-notes reading in `src/audio/audio-transport.ts` or `transport-session.ts` only if the
  clock's lead is fixed there, with `tests/unit/audio/audio-transport-heard-parts.spec.ts`;
  `tests/unit/components/workspace/part-lights.spec.ts`, `tests/e2e/audio/part-lights.spec.ts`.
- **Spec sections:** [§7](master-spec.md#7-the-playing-lights); item 6.
- **Atoms:** `req_part_playing_lights`, `rule_playing_light_follows_heard_sound`,
  `rule_playing_light_steady` (v4.0; kept true, no rewording).
- **Revisions:** none.
- **Done when:** a unit test pins the light's off-time to the end of the last heard note plus the
  hold, within the playhead's tolerance, at 240 BPM; the existing lights tests pass unchanged in
  intent.
- **Verification:** chunk checks; the M5 page's headless lights row (`docs/testing.md`, "The M5
  measurement page") as a figure that never gates; the owner's M5 on the reference laptop (still open)
  confirms it.

### Chunk 11b — Tuning after the owner's checks

Status: moved (to w5, spec D620)
Wave: 5
Depends on: wave 4, HT, L1, P5
Architecture capture: none

- **Goal:** the values the owner's checks moved, and the light's remedy if HT failed.
- **Scope:** only what HT and L1 decided: timbre options and effect levels in `sound-roles.ts`;
  the lanes' numbers, the floor and the velocities in the part functions; the default volumes and
  `--part-light-size` in the token source (by `ux-writer`); the chords' top if L1 moves it; the
  token value `ux-writer` chose for the light if HT failed. Dropped by decision if nothing moved.
- **Files:** as decided by HT and L1, among `src/audio/sound-roles.ts`, `src/domain/backing/*-part.ts`,
  `src/domain/backing/backing-renderer.ts`, `src/styles/`, the mix's components; their tests.
- **Spec sections:** [§14](master-spec.md#14-deferred-and-open); item 11.
- **Atoms:** the atoms whose numbers L1 moved (spec D598).
- **Revisions:** the moved numbers, at wave 4's sync.
- **Done when:** each decision of HT and L1 is built and its tests updated; the owner hears or sees
  the change once.
- **Verification:** chunk checks; the corpus guard if the backing's chords move.

## Release gate

After wave 5 (or wave 4, if chunk 11b is dropped by decision; spec D620), on branch `release-v4.0`
(spec D632), on the merged code, as the
[build workflow](../v3/build-workflow.md#release-gate) says: `docs/release/v4.0-release-notes.md`
with one row per item of [master spec §13](master-spec.md#13-definition-of-done) and its evidence,
then M1 and M3 to M5 with their figures (M2 is absent); `npm run quality` on an idle machine and `npm run lint:links`;
the intent change set's promotions with their MINOR bumps and the owner's agreement (spec D600),
`specification_behavioral_quality_gates` revised for v4.0's definition of done; `package.json` at
4.0.0; the tag only on the owner's go. After the tag, `spec-writer` and
`ux-writer` archive v4.0's working records.
