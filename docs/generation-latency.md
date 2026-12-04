# Generation Latency

This document records `generatePhrase` latency across every rhythm setting in the current
`rhythm-mvp-v2` control catalog (ISS-004: rhythmic variety replaces Mixed density), cold (fresh
canonical-rhythm-domain memo) versus warm (memo hit), and the signed-off latency budget those
numbers are checked against. It also records the first generation after a change to one setting,
and the longest main-thread task while a phrase is engraved. The timing of a running session's
rolling display (the playhead band against the heard barline, and the main thread at 240 BPM) is in
[Rolling display (chunk 16)](#rolling-display-chunk-16); the v2.0 release gate's re-run of those
two checks, the engraving and the browser generation latency is in
[2026-10-06 run (v2.0 gate)](#2026-10-06-run-v20-gate). The constants of the failure ladder's
standalone reserve are measured in
[Failure-ladder reserve constants (2026-10-07)](#failure-ladder-reserve-constants-2026-10-07). A
2 000-phrase last-session Review's opening and closing in [Last-session Review (chunk 20)](#last-session-review-chunk-20). The first
generation after each step a settings mutation can take is in
[Settings-mutation transitions (chunk 24, 2026-10-03)](#settings-mutation-transitions-chunk-24-2026-10-03).
How often phrase 2 joins phrase 1 with a carry-in at 240 BPM once phrases are pre-generated at
Idle is in [Phrase 2 after pre-generation (M4, 2026-10-12)](#phrase-2-after-pre-generation-m4-2026-10-12).
How often each embellishment figure appears (M1) is in [Embellishment figures](#embellishment-figures),
and what the figures cost the pitch search (M2) in
[Embellishment figures: the cost guard](#embellishment-figures-the-cost-guard).
v3.2's Jam sweep, session sweep and lock census (M1, M5, M2) are in
[Jam and the rhythm lock (v3.2)](#jam-and-the-rhythm-lock-v32).
How often harmony events take their seventh form (v3.3 M1) is in [Seventh chords](#seventh-chords),
and what seventh chords cost the generator (v3.3 M2) in
[Seventh chords: the cost guard](#seventh-chords-the-cost-guard).
The newest whole-catalog generation figures are in
[Validator-free fast enumeration on the reference machine (2026-09-30)](#validator-free-fast-enumeration-on-the-reference-machine-2026-09-30),
after the [cold-generation speed-up](#cold-generation-speed-up-on-the-reference-machine-2026-09-30);
the verdicts that gate the build plan were set in
[v2 re-run on the reference machine (2026-09-30)](#v2-re-run-on-the-reference-machine-2026-09-30).
The [v2 baseline (chunk 1, 2026-09-29)](#v2-baseline-chunk-1-2026-09-29) below it came from a cloud
virtual machine and is kept for reference; the older tables below that were measured on the
product owner's reference machine and are labelled with their provenance. The historical `rhythm-mvp-v1` measurements (144-setting catalog,
Mixed density) are kept at the bottom for record only — see
[Historical: rhythm-mvp-v1 measurements](#historical-rhythm-mvp-v1-measurements). They no longer
describe the current catalog and are not re-checked against the budget.

## Method

`npm run measure:latency` runs `tests/perf/generation-latency.perf.ts` as a Node Vitest harness
(no browser, no Worker). For each of the 324 rhythm settings in the `rhythm-mvp-v2` catalog — every
combination of note density (Quarter/Eighth/Sixteenth), rhythmic variety (Strict/Slightly varied/
Heavily varied), silence density, and syncopation, × 4 tension arcs — it holds every other control
fixed at:

- tonal center C, collection Major, harmonic motion Gentle diatonic
- register Middle, instrument profile B-flat tenor saxophone (`bb-tenor`)
- contour Arch, leapiness Shaped, arpeggio chaos Predictable
- tempo 90 BPM

For each setting it creates one fresh, empty `CanonicalRhythmDomainMemo` and measures:

- **Cold** — one `generatePhrase` call with seed 1 against that fresh memo (materializes the
  rhythm domain for this setting for the first time).
- **Warm** — one `generatePhrase` call with seed 2 against the _same_ memo instance right after
  (a memo hit: the rhythm domain is already materialized, only re-ranked for the new seed).

The rhythm-domain memo is keyed by the five rhythm controls only (note density, rhythmic variety,
silence density, syncopation, tension arc). A generation is **cold** when its rhythm setting is not
yet in the memo, so the memo first builds that setting's whole rhythm domain; that is the expensive
step. No other control (tonal center, register, contour and so on) enters the key.

**First generation after a settings mutation.** From v2.1 a settings mutation can move one
setting by one grade in the middle of a session (see
[Settings mutation](session-engine.md#settings-mutation-and-changes-at-a-phrase-boundary)), and
the next phrase is then generated with the new setting. The same harness measures that case in a
second test, run after the first in the same process. It models the generation Worker, which
keeps one memo for the whole page and so for the whole session:

- **Starting settings.** Each of the 324 rhythm settings is one starting setting. Since chunk 24 its
  other controls are not fixed: tonal center, collection, harmonic motion, contour, register
  (Low, Middle or High), leapiness, arpeggio chaos and musical profile are drawn for it from a
  fixed seed (mulberry32, seed 24). Each control's catalog is dealt out in order over a seeded
  shuffle of the 324 starting settings, so every value starts equally often (to within one), and
  no two controls, nor a control and the rhythm order, move together. The profile is always
  marked customized, as after any mutation. Tempo stays 90 BPM and the instrument `bb-tenor`.
- **Warm-up.** For each starting setting the harness creates one fresh memo and warms it with one
  generation (seed 1). A starting setting that is blocked, or cannot generate, is skipped, since a
  session can never be playing it: 284 starting settings remain.
- **Transitions.** Against that same memo it then generates once (seed 2) for every step a
  mutation could take from the starting setting, and times that call. The steps are the session's
  own: `mutationCandidates` (`src/session/settings-mutation.ts`), which reads the scales in
  `MUTATION_SCALES`, for a wide window and a session that has not stepped down. So every mutable
  setting is covered: tonal center a fifth up or down around the circle of fifths, collection
  within Major/Minor or along the modes, harmonic motion, contour (every other contour), register,
  leapiness, arpeggio chaos, the profile flip, and the five rhythm settings. No sampling is needed:
  about 20 steps per starting setting, 5,544 transitions in all.
- **Memo.** Every step differs from the starting setting and from every other step, so each
  rhythm-setting step is a memo miss (the harness checks this by the memo's size) and every other
  step keeps the rhythm memo key and is a memo hit.
- **Unsupported steps.** A step that lands on an unsupported setting is counted but not generated:
  a mutation re-rolls it, never applies it.
- **Not measured.** The harness passes no carry-in, so the cold phrase after a key or collection
  change, whose carry-in has its harmony dropped, is timed only as a generation without carry-in.
  Nor does it model the deadline of a regeneration with one measure left.

`LATENCY_OUT` and `LATENCY_TRANSITIONS_OUT` name JSON files for the full per-setting and
per-transition results.

**Browser timing.** `npm run measure:latency:browser` times each generation from the click on the
primary action to the `generation-status` live region reading "Phrase ready", so its figures
include the Worker round trip and the engraving. Its second test measures the first generation
after a one-control change in the browser: in a fresh page it generates a one-step neighbour of the
worst-case setting, changes that one control through the UI to reach the worst case, and times the
next generation; it does the same for a register change and a written-key change that keep the
worst-case rhythm setting. Since chunk 1 every cycle is reported two ways. The **in-page** figure is
exact: a click listener in the page stamps the click and a `MutationObserver` stamps the moment the
live region's text changes. The **wall-clock** figure is what the harness reported before: the time
the test runner waited for Playwright's text assertion. Playwright polls that assertion at growing
intervals, ending at one check every 500 ms, so the wall-clock figure can overstate a cycle longer
than about 300 ms by up to half a second. The v2 baseline uses the in-page figures.
`LATENCY_BROWSER_OUT` and `LATENCY_BROWSER_CHANGE_OUT` name JSON files for the two tests' reports.

The page pre-warms the current rhythm setting's domain in its Worker when it starts and after every
rhythm-setting change (see [Pre-warm](phrase-workspace.md#pre-warm)), so the environment variable
`LATENCY_PREWARM` picks one of three modes, recorded as `prewarmMode` in both JSON reports (any
other value throws):

- **`off`**: every page load uses `?prewarm=off`, so every first generation on a setting is truly
  cold. This is the fair comparison with the figures measured before pre-warm existed.
- **`on`** (the default, since it is what the production page does): each generation is clicked
  right after the rhythm-control change that reaches its setting, so pre-warm has only just
  started.
- **`settled`**: as `on`, but after reaching each setting the test waits 3 s before clicking, so
  pre-warm has finished. The page exposes no completion signal, so this is a fixed wait, well above
  the worst full domain build (under 1 s in Chromium).

**Main-thread engraving.** `npm run measure:engraving` runs
`tests/e2e/workspace/engraving-main-thread.spec.ts` (Playwright, Chromium, production preview
build). Generation runs in the Worker, off the main thread. What runs on the main thread per phrase
is the click handler, the Worker's reply (decoding the result, checking it again, turning it into
written notation) and the animation-frame callback that engraves the phrase with VexFlow and swaps
it onto the screen, followed by that frame's style, layout and paint. The spec installs three
probes in the page before the app loads:

- a buffered `longtask` `PerformanceObserver`, which reports every main-thread task of 50 ms or
  more;
- a buffered `long-animation-frame` observer, which reports long frames with the scripts that ran
  in them, so the engraving callback (`FrameRequestCallback`) is told apart from the Worker's reply
  (`Worker.onmessage`);
- a heartbeat of chained zero-delay timers during each cycle. The longest gap between two beats is
  the longest a main-thread timer callback had to wait, measured below 50 ms too.

It uses the setting that puts the most notes on the staff. Over seeds 1-12, Sixteenth / Strict /
Sparse / Straight / Edge fills all 64 sixteenth-note slots of the four bars, about 58 of them notes
and the rest rests; no other setting has more notes or more glyphs. Every other control keeps the
workspace default. It runs at two large desktop viewports, 2560 × 1440 and 1920 × 1080 CSS pixels:
one fresh page each, one first generation, then 12 regenerations (each with a new random seed),
then 10 re-engravings of the last phrase caused by a 16-pixel width change alone, with no
generation. `ENGRAVING_OUT` names a JSON file for the full report.

## The rhythm memo bounded (M5, v4.1 chunk 5, 2026-12-03)

The canonical rhythm-domain memo became a size-bounded LRU: it keeps the setting in use plus
100 MiB of estimated size for the other entries (1.5 bytes per character of the candidates'
identity strings), and an evicted setting is rebuilt identically on its next lookup or pre-warm
(see [phrase-workspace.md](phrase-workspace.md)). Output is unchanged: the replay-key corpora, the
cold-generation goldens and the v3.2 backing and file corpus pass as they are.

**M5** (`npm run measure:memo-heap`, Node 22, one memo, every one of the 324 rhythm settings
visited in turn through `generatePhrase`, heap after a forced garbage collection):

| M5 (MiB)                               | Before (unbounded) | After (bounded) |
| -------------------------------------- | ------------------ | --------------- |
| Retained at the end                    | 916.4              | 75.2            |
| Highest retained during the visit      | 916.4              | 145.9           |
| Largest single entry                   | 57.9               | 57.9            |
| Cap plus the largest entry (the limit) | —                  | 215.8           |

The post-v4.0 review measured 745 MiB by another method; M5 also holds the per-domain caches
`generatePhrase` builds beside each list (the domain keyed by bars, the tie-key plans), which
leave with their entry, and becomes the baseline for this figure. The
largest entry is Sixteenth / Heavily varied / Sparse / Straight / Edge (2,932 candidates).

**Warm and cold generation** (`npm run measure:latency`, Node, one run on the shared development
machine under load, 2026-12-03; times never gate on one run). The harness uses a fresh memo per
setting, so the bound does not enter these figures; they check that nothing else moved, against
the [cold-generation speed-up](#cold-generation-speed-up-on-the-reference-machine-2026-09-30).

| Node (ms), 284 settings | median | p90  | p95   | max   | speed-up figures (median, p90, p95, max) |
| ----------------------- | ------ | ---- | ----- | ----- | ---------------------------------------- |
| Cold                    | 13.9   | 89.2 | 143.6 | 366.1 | 14.7, 116.3, 174.1, 522.0                |
| Warm                    | 2.2    | 11.4 | 14.8  | 50.3  | 1.6, 9.3, 12.4, 42.2                     |

## The worker's reply trimmed (M6, v4.1 chunk 6, 2026-12-03)

The generation Worker's reply no longer carries the long candidate identity strings the page
discards: the selected rhythm candidate's and tension binding's identities in the provenance, and
the harmony, rhythm and binding identities of every window's diagnostics. Their candidate indices
still travel. The harmony candidate's identity stays, because the session history and kept
sessions keep the harmony provenance, and so do the selected rhythm's bars, from which the rhythm
lock takes its locked bars. The Worker drops the fields only as it posts (`toGenerationWorkerReply`
in `generation-worker-protocol.ts`), so the domain outcome inside the Worker is unchanged and
`npm run replay:phrase` prints the same JSON as before. The page refuses a reply that still holds
an identity.

**M6** (`npm run measure:worker-reply`, Node 22, seed 1, one memo, every one of the 324 rhythm
settings through the Worker's request handler, the posted reply's JSON in bytes; bytes do not
depend on the machine):

| M6 (bytes)                                                         | Before  | After  | Change  |
| ------------------------------------------------------------------ | ------- | ------ | ------- |
| Heaviest: Sixteenth / Strict / Sparse / Occasional offbeats / Settled | 130,214 | 30,385 | −76.7 % |
| Median: Eighth / Strict / Breath-heavy / Straight / Settled        | 63,911  | 15,498 | −75.8 % |
| Identity characters in the heaviest reply                          | 87,920  | 505    |         |

The 505 characters left are the harmony candidate's identity. The post-v4.0 review's 103 kB was
taken on another setting and seed; this script is the baseline from now on.

## Phrase 2 after pre-generation (M4, 2026-10-12)

Measurement M4 (v3.0 build plan, chunk 24): the share of 240 BPM sessions whose phrase 2 joins
phrase 1 with a carry-in once pre-generation at Idle runs. Without pre-generation the share is
0 %: at 240 BPM phrase 2's deadline (one measure, 1 s) is inside the standalone reserve
(1.075 s, see [Failure-ladder reserve constants](#failure-ladder-reserve-constants-2026-10-07)),
so phrase 2 is always requested standalone first.

**Method.** `tests/sweep/session-pregeneration-sweep.spec.ts`, part of the real-cost sweep
(`npm run test:sweep`, Vitest project `sweep`, outside `test:unit` and `quality`), takes the
deadline sweep's 568 cases (every supported rhythm setting with seeds 7 and 13, the other
controls and both session flags assigned round-robin) at 240 BPM. For each case it first plays
the Idle phase: the pre-generation plan (`src/session/session-pregeneration.ts`) run to
completion with the real `generatePhrase`, no deadline, each success checked with the fit check
the sweep's session uses for its own attempts, and charged nothing. It then plays the session
exactly as the deadline sweep does, its start carrying the ready phrases, each session attempt
charged its measured `generatePhrase` time plus 100 ms. It counts the cases whose phrase 2 has
origin `carry-in`, the cases by number of ready phrases (0 to 4), the ready phrases the session
refused, and every missed deadline or repeat, which fails the spec. Each note density prints one
`SWEEP-M4` line and the total one more. To run M4 alone:
`npx vitest run --project sweep --reporter=default tests/sweep/session-pregeneration-sweep.spec.ts`.

**Machine and date.** Run by Claude on 2026-10-12, 21:50 CEST, on branch
`v3.0-c24-pre-generation` (`main` at `aebd29c` plus chunk 24's uncommitted work), on the
reference machine: AMD Ryzen 5 PRO 8640HS (6 cores, 12 threads), 11 GiB RAM, not a VM
(`systemd-detect-virt` answers `none`), Debian 13 (Linux 6.12), Node through Vitest 5.0.1. The
owner's desktop session stayed open; 1-minute load average 0.91 before the sweep and 1.38 after
it. The whole sweep took 114 s, M4 42 s of it. The product owner confirmed on 2026-10-12 that
this machine is the reference machine, so this run is M4's recorded figure: 568 of 568 cases
(100 %) join phrase 2 to phrase 1 with a carry-in at 240 BPM.

| Note density | Cases | Phrase 2 carry-in | Share   | Cases by ready phrases (0/1/2/3/4) | Ready phrases refused | Missed deadlines, repeats |
| ------------ | ----- | ----------------- | ------- | ---------------------------------- | --------------------- | ------------------------- |
| Quarter      | 184   | 184               | 100.0 % | 0/0/0/0/184                        | 0                     | 0                         |
| Eighth       | 216   | 216               | 100.0 % | 0/0/0/0/216                        | 0                     | 0                         |
| Sixteenth    | 168   | 168               | 100.0 % | 0/0/0/0/168                        | 0                     | 0                         |
| **Total**    | 568   | 568               | 100.0 % | 0/0/0/0/568                        | 0                     | 0                         |

Against v2's 0 %, every case's phrase 2 is a carry-in phrase: with no deadline, phrase 2 climbs
the carry-in rungs first, and in every case one of them succeeded. Every case had its four
phrases ready (phrases 2 to 5); the session re-derived each one identically and spent it, then
requested phrase 6 itself, which still met its deadline with no repeat. In the same run, the
existing deadline sweep passed at 60, 120 and 240 BPM for every density, with no repeat; at
240 BPM, with no ready phrase, phrase 2 was still requested standalone first in all 568 cases, as
before chunk 24.

**Left for a hand check.** The cost of up to four background generations after each change, on
the tablet on battery, is not measured here: it is hand check H6 (start several 240 BPM sessions
right after phrase 1 appears and after waiting a few seconds, and note the tablet's battery
cost), for information.

## Embellishment figures

Measurement M1 (v3.1 build plan, chunk 3): for each embellishment figure of master spec B5.1, the
share of phrases holding it as a free figure and its count per phrase. This section holds the
baseline on v3.0, before any figure level exists, so it is per profile (Neutral and Jazz, whose
v3.1 defaults are As today or Off: master spec B5.3). The chunks that add the levels add their
rows here.

**Method.** `npm run measure:figures` (Vitest project `measure-sweep`, outside `test:unit`,
`test:sweep` and `quality`) first runs the census's own tests, then
`tests/sweep/figure-census.measure.ts`: one standalone phrase (no carry-in, tempo 120) for each of
the deadline sweep's 568 cases (every supported rhythm setting with seeds 7 and 13, the other
controls assigned round-robin) in each of the nine collections (Major, Minor and the seven modes),
with the case's profile replaced by the measured one: 5,112 phrases per profile. The census
(`tests/sweep/figure-census.ts`) labels every non-chord note: Tension's scheduled figure from the
generator's own record of it (the outcome's `provenance.tensionBinding`), every other one from
B5.1's definitions (beats 1 and 3 strong, steps in the collection, half steps, back to back under
one chord), kept equal to the result validator's figure rules. The search's own figure state
(free obligations, written figure paths) is not kept on the outcome, so it is not read. A note no
rule explains is counted as unexplained. "Share" is the share of generated phrases holding the
figure at least once; "per phrase" is its mean count over all generated phrases.

**Machine and date.** Run by Claude on 2026-10-19 at 15:51 CEST on branch
`v3.1-c3-measurement-tools` (`src/` identical to `v3.0.0`), on the reference machine: AMD Ryzen 5
PRO 8640HS (6 cores, 12 threads), 11 GiB RAM, not a VM (`systemd-detect-virt` answers `none`),
Debian 13 (Linux 6.12.111), Node 22.23.3. 1-minute load average 0.18 before, 1.12 after. The run
took 90 s. The census's figures do not depend on the machine.

| Figure (B5.1)              | Neutral: share | Neutral: per phrase | Jazz: share | Jazz: per phrase |
| -------------------------- | -------------- | ------------------- | ----------- | ---------------- |
| 1 Passing tone             | 2.3 %          | 0.023               | 1.9 %       | 0.019            |
| 2 Accented passing tone    | 5.3 %          | 0.057               | 4.0 %       | 0.043            |
| 3 Neighbor tone            | 22.7 %         | 0.258               | 16.7 %      | 0.184            |
| 4 Appoggiatura (free)      | 0.0 %          | 0                   | 0.0 %       | 0                |
| 5 Diatonic enclosure       | 0.0 %          | 0                   | 0.0 %       | 0                |
| 6 Chromatic approach       | 0.0 %          | 0                   | 10.6 %      | 0.119            |
| 7 Chromatic enclosure      | 0.0 %          | 0                   | 7.9 %       | 0.083            |
| Tension's scheduled figure | 50.0 %         | 0.500               | 49.9 %      | 0.499            |
| Unexplained                | 0              | 0                   | 0           | 0                |

Phrases generated: Neutral 5,111 of 5,112 (one `search_limit_exceeded`), Jazz 5,106 of 5,112 (six
`search_limit_exceeded`). A phrase holding a figure holds it 1.03 to 1.13 times on average.
Tension's scheduled figures, Neutral and Jazz: 1,277 two-note diatonic approaches (Build), 1,147
and 1,142 diatonic passing or neighbor tones, 131 appoggiaturas.

These make master spec B12's estimates exact for v3.0: free passing tones are in 2.3 % of Neutral
phrases (1.9 % in Jazz), accented ones in 5.3 % (4.0 %), Jazz's chromatic approaches in 10.6 % and
its chromatic enclosures in 7.9 %, and the free appoggiatura and the diatonic enclosure in none.
The free neighbor tone, which B12 does not count, is the one common free figure: 22.7 % of Neutral
phrases. To re-run: `FIGURES_OUT=<file.json> npm run measure:figures` (`FIGURES_LIMIT=n` keeps the
first n cases for a quick check).

### Each figure Off (v3.1 chunk 5)

Chunk 5 makes each figure's level decide whether the search may write it as a free figure and the
validator accept it. The same sweep now also runs a base setting, every figure As today, then each
of the seven figures Off in turn from that base, then every figure Off (`FIGURE_OFF_SETTINGS`,
`tests/sweep/figure-census-sweep.ts`). The run fails if a setting holds an unexplained note or a
phrase the result validator refused, if a figure Off is found as a free figure, or if, with every
figure Off, a Build or Edge phrase lacks Tension's scheduled figure.

**Machine and date.** Run by Claude on 2026-10-19 at 18:28 CEST on branch
`v3.1-c5-levels-gate-figures`, on the reference machine (AMD Ryzen 5 PRO 8640HS, 12 threads,
Node 22.23.3, Linux 6.12.111), shared with two other chunk builds: 1-minute load average 1.21
before, 1.71 after. The run took 518 s. Shares do not depend on the load.

Neutral's and Jazz's rows are the v3.0 baseline above, digit for digit. The base equals Jazz's
(the two new figures are not written yet, whatever their level). Share of phrases holding each
free figure, and Tension's scheduled figure:

| Setting                   | Passing | Accented | Neighbor | Chr. approach | Chr. enclosure | Tension's | Generated |
| ------------------------- | ------- | -------- | -------- | ------------- | -------------- | --------- | --------- |
| Every figure As today     | 1.9 %   | 4.0 %    | 16.7 %   | 10.6 %        | 7.9 %          | 49.9 %    | 5,106     |
| Passing tone Off          | 0       | 5.3 %    | 16.7 %   | 10.7 %        | 8.0 %          | 49.9 %    | 5,106     |
| Accented passing tone Off | 2.8 %   | 0        | 16.4 %   | 10.5 %        | 8.0 %          | 49.9 %    | 5,104     |
| Neighbor tone Off         | 0.6 %   | 3.8 %    | 0        | 14.3 %        | 10.6 %         | 49.8 %    | 5,096     |
| Appoggiatura Off          | 1.9 %   | 4.0 %    | 16.7 %   | 10.6 %        | 7.9 %          | 49.9 %    | 5,106     |
| Diatonic enclosure Off    | 1.9 %   | 4.0 %    | 16.7 %   | 10.6 %        | 7.9 %          | 49.9 %    | 5,106     |
| Chromatic approach Off    | 1.9 %   | 4.4 %    | 19.7 %   | 0             | 11.9 %         | 50.0 %    | 5,110     |
| Chromatic enclosure Off   | 2.1 %   | 4.8 %    | 18.2 %   | 12.6 %        | 0              | 49.9 %    | 5,106     |
| Every figure Off          | 0       | 0        | 0        | 0             | 0              | 50.1 %    | 5,104     |

The free appoggiatura and the diatonic enclosure are 0 in every row. Unexplained notes: 0 in every
setting; no phrase was refused by the result validator. The phrases not generated (of 5,112) are
`search_limit_exceeded`, except with every figure Off: 6 `no_legal_pitch_plan`, all Lift, and 2
`search_limit_exceeded`. With every figure Off, all 1,278 Build and 1,278 Edge phrases hold
Tension's scheduled figure; in this sweep no Settled or Lift phrase holds one, at any setting.
Turning a figure Off moves the search's fallbacks to the others (with the neighbor tone Off, the
chromatic approach rises from 10.6 % to 14.3 %).

### Each figure Favored and Strongly favored (v3.1 chunk 6)

Chunk 6 makes Favored and Strongly favored order the search: at a note where the figure is drawn
(`isFigureDrawn`, at the starting shares `FAVORED_SHARE` 1 in 4 and `STRONGLY_FAVORED_SHARE` 1 in
2 of the notes where it could start), its candidates are tried before the chord tones
([pitch-planner-validation.md](music/pitch-planner-validation.md#favored-levels-order-the-search-v31)).
The sweep now also runs each of the seven figures Favored, then Strongly favored, every other figure
As today (`FIGURE_FAVORED_SETTINGS`). It prints, per figure, the ladder Off / As today / Favored /
Strongly favored, and fails if a figure's share ever falls along it, if one of the five figures
written today does not rise from As today to Strongly favored, or if the free appoggiatura or the
diatonic enclosure appear (they are not written yet).

**Machine and date.** Run by Claude on 2026-10-19 from 20:54 to 21:17 CEST on branch
`v3.1-c6-favored-order`, on the reference machine (AMD Ryzen 5 PRO 8640HS, 12 threads, Node
22.23.3, Linux 6.12.111), shared with another chunk build: 1-minute load average 10.30 before, 4.22
after. The run took 1,365 s. Shares do not depend on the load.

Every row of the chunk 5 table above is unchanged, digit for digit. Share of phrases holding each
figure along its own ladder, and its mean count per phrase at Strongly favored:

| Figure                | Off | As today | Favored | Strongly favored | Per phrase, Strongly favored |
| --------------------- | --- | -------- | ------- | ---------------- | ---------------------------- |
| Passing tone          | 0   | 1.9 %    | 67.8 %  | 84.0 %           | 4.152                        |
| Accented passing tone | 0   | 4.0 %    | 55.2 %  | 67.7 %           | 1.278                        |
| Neighbor tone         | 0   | 16.7 %   | 92.0 %  | 97.0 %           | 6.776                        |
| Appoggiatura          | 0   | 0        | 0       | 0                | 0                            |
| Diatonic enclosure    | 0   | 0        | 0       | 0                | 0                            |
| Chromatic approach    | 0   | 10.6 %   | 75.1 %  | 88.4 %           | 4.663                        |
| Chromatic enclosure   | 0   | 7.9 %    | 60.2 %  | 70.0 %           | 2.705                        |

The share is of phrases holding the figure at least once; a phrase has many notes where a figure
could start, so 1 note in 4 already puts it in most phrases. Favoring one figure also moves the
others (with the neighbor tone Strongly favored, the chromatic approach falls from 10.6 % to 6.6 %
and the accented passing tone rises from 4.0 % to 18.2 %). Unexplained notes: 0 in every setting;
no phrase was refused by the result validator. Phrases generated (of 5,112, against 5,106 with
every figure As today), every one not generated being `search_limit_exceeded`: 5,101 and 5,097
with the neighbor tone Favored and Strongly favored, 5,101 with the passing tone Strongly favored,
5,105 with the chromatic enclosure Strongly favored, 5,106 in every other favored setting. The
extra cut-offs (at most 9, 0.18 points) are the cost master spec B5.6 expects of levels as
ordering, a favored tone's dead end spending search work; the cost guard (M2) measures it at the
wave gate.

### The free appoggiatura and the diatonic enclosure (v3.1 chunk 7)

Chunk 7 writes the two new figures as free figures when their level is not Off
([pitch-planner-validation.md](music/pitch-planner-validation.md#figure-levels-gate-the-free-figures-v31)),
and the validator accepts them only then. The sweep's settings are unchanged; it now fails if
either new figure does not rise from As today to Favored, and from As today to Strongly favored,
like the other five (the earlier "appear in no setting" check is gone).

**Machine and date.** Run by Claude on 2026-10-19 from 22:02 to 22:20 CEST on branch
`v3.1-c7-new-free-figures`, on the reference machine (AMD Ryzen 5 PRO 8640HS, 12 threads, Node
22.23.3, Linux 6.12.111), shared with other builds: 1-minute load average 4.87 before, 1.45 after.
The run took 1,056 s. Shares do not depend on the load.

Neutral's and Jazz's rows are the v3.0 baseline above, digit for digit: both hold the two new
figures at Off. Every other setting moves, as master spec B5.3 says it must once the new figures
are As today or above: they are now candidates the search tries when it backs up past the chord
tones. With every figure As today the free appoggiatura is in 10.4 % of phrases and the diatonic
enclosure in 7.5 %, and the five older figures fall (the neighbor tone from 16.7 % to 13.1 %).
Share of phrases holding each figure along its own ladder, and its mean count per phrase at
Strongly favored:

| Figure                | Off | As today | Favored | Strongly favored | Per phrase, Strongly favored |
| --------------------- | --- | -------- | ------- | ---------------- | ---------------------------- |
| Passing tone          | 0   | 1.3 %    | 67.1 %  | 83.6 %           | 4.100                        |
| Accented passing tone | 0   | 2.0 %    | 53.3 %  | 65.9 %           | 1.247                        |
| Neighbor tone         | 0   | 13.1 %   | 91.7 %  | 96.7 %           | 6.682                        |
| Appoggiatura          | 0   | 10.4 %   | 47.3 %  | 61.2 %           | 0.873                        |
| Diatonic enclosure    | 0   | 7.5 %    | 67.0 %  | 77.2 %           | 2.943                        |
| Chromatic approach    | 0   | 9.0 %    | 74.5 %  | 88.1 %           | 4.616                        |
| Chromatic enclosure   | 0   | 4.5 %    | 59.1 %  | 69.2 %           | 2.674                        |

Unexplained notes: 0 in every setting; no phrase was refused by the result validator. Phrases
generated (of 5,112), every one not generated being `search_limit_exceeded` except with every
figure Off (unchanged: 6 `no_legal_pitch_plan`, 2 `search_limit_exceeded`): 5,106 with every
figure As today, 5,097 with the diatonic enclosure Favored and with it Strongly favored (the most
cut-offs of any setting, 9 more than the base, 0.18 points), 5,104 to 5,111 everywhere else.
Turning the appoggiatura or the diatonic enclosure Off gives 5,107 and 5,111. With every figure
Off, Tension's scheduled figure is still in every Build and Edge phrase. The cost guard (M2)
measures the search work at the wave gate.

### At the shares in force (v3.1 chunk 11)

The census re-run on the complete generator of v3.1 wave 3 (presets, Vary settings' figure step and
the levels on the device merged), at the shares in force: `FAVORED_SHARE` 0x4000 (1 in 4) and
`STRONGLY_FAVORED_SHARE` 0x8000 (1 in 2), `src/domain/pitch/figure-draw.ts`, not tuned (the cost
guard below passes).

**Machine and date.** Run by Claude on 2026-10-20 from 11:33 to 11:51 CEST on branch
`v3.1-c11-cost-guard-first-run` (from `v3.1-w3` at 6c0af77), on the reference machine (AMD Ryzen 5
PRO 8640HS, 12 threads, not a VM, Node 22.23.3, Linux 6.12.111), nothing else running: 1-minute
load average 1.19 before, 1.38 after. The run took 1,064 s.

Every figure's ladder (Off, As today, Favored, Strongly favored) and its count per phrase at
Strongly favored equal the [chunk 7 table](#the-free-appoggiatura-and-the-diatonic-enclosure-v31-chunk-7)
digit for digit, and so do the phrases generated per setting; Neutral's and Jazz's rows are still
the v3.0 baseline. Unexplained notes: 0 in every setting; no phrase was refused by the result
validator. With both new figures written, each figure Off now gives, as a share of phrases holding
each free figure:

| Setting                   | Passing | Accented | Neighbor | Appoggiatura | Dia. enclosure | Chr. approach | Chr. enclosure | Tension's | Generated |
| ------------------------- | ------- | -------- | -------- | ------------ | -------------- | ------------- | -------------- | --------- | --------- |
| Every figure As today     | 1.3 %   | 2.0 %    | 13.1 %   | 10.4 %       | 7.5 %          | 9.0 %         | 4.5 %          | 49.9 %    | 5,106     |
| Passing tone Off          | 0       | 2.2 %    | 12.8 %   | 10.6 %       | 7.9 %          | 9.0 %         | 4.6 %          | 49.9 %    | 5,106     |
| Accented passing tone Off | 1.9 %   | 0        | 14.1 %   | 10.6 %       | 7.8 %          | 8.9 %         | 4.6 %          | 49.9 %    | 5,106     |
| Neighbor tone Off         | 0.6 %   | 2.3 %    | 0        | 12.8 %       | 9.7 %          | 11.3 %        | 5.8 %          | 49.9 %    | 5,104     |
| Appoggiatura Off          | 1.3 %   | 2.8 %    | 14.8 %   | 0            | 9.4 %          | 9.6 %         | 5.9 %          | 50.0 %    | 5,107     |
| Diatonic enclosure Off    | 1.9 %   | 2.4 %    | 14.8 %   | 12.8 %       | 0              | 9.4 %         | 5.7 %          | 50.0 %    | 5,111     |
| Chromatic approach Off    | 1.3 %   | 2.0 %    | 15.3 %   | 11.4 %       | 8.0 %          | 0             | 7.8 %          | 50.0 %    | 5,111     |
| Chromatic enclosure Off   | 1.3 %   | 2.1 %    | 13.7 %   | 11.1 %       | 8.4 %          | 10.7 %        | 0              | 50.0 %    | 5,111     |
| Every figure Off          | 0       | 0        | 0        | 0            | 0              | 0             | 0              | 50.1 %    | 5,104     |

With every figure Off, the 8 phrases not generated (of 5,112) are all Lift: 6
`no_legal_pitch_plan` and 2 `search_limit_exceeded` (1,270 of the 1,278 Lift phrases generated);
every Settled, Build and Edge phrase is generated, and every Build and Edge phrase holds Tension's
scheduled figure.

### Final census at the release gate (v3.1 chunk 21)

The census re-run on the v3.1 release candidate (wave 5 merged), at the same shares in force:
`FAVORED_SHARE` 0x4000 (1 in 4) and `STRONGLY_FAVORED_SHARE` 0x8000 (1 in 2), not tuned (H1 passed
with no tuning, spec D391).

**Machine and date.** Run by Claude on 2026-10-21 from 15:30 to 15:47 CEST on branch
`v3.1-c21-release-gate` at 60aff5a (`src/` identical to `v3.1-release`), on the reference machine
(AMD Ryzen 5 PRO 8640HS, 12 threads, 11 GiB RAM, not a VM, Node 22.23.3, Linux 6.12.113), nothing
else running: 1-minute load average 1.18 before, 1.34 after. The run took 1,058 s; its tests
passed (5 of 5).

Every figure's ladder (Off, As today, Favored, Strongly favored) and its count per phrase at
Strongly favored equal the [chunk 7 table](#the-free-appoggiatura-and-the-diatonic-enclosure-v31-chunk-7)
and chunk 11's run digit for digit, and so do the phrases generated per setting. Each row of the
[each figure Off table](#at-the-shares-in-force-v31-chunk-11) is unchanged, with every figure Off
still 5,104 phrases generated (6 `no_legal_pitch_plan` and 2 `search_limit_exceeded`, all Lift),
and Neutral's and Jazz's rows are still the v3.0 baseline. Unexplained notes: 0 in every setting;
no phrase was refused by the result validator. The final shares, as B14 item 3 asks to record them
(share of phrases holding each figure along its own ladder, and its mean count per phrase at
Strongly favored):

| Figure                | Off | As today | Favored | Strongly favored | Per phrase, Strongly favored |
| --------------------- | --- | -------- | ------- | ---------------- | ---------------------------- |
| Passing tone          | 0   | 1.3 %    | 67.1 %  | 83.6 %           | 4.100                        |
| Accented passing tone | 0   | 2.0 %    | 53.3 %  | 65.9 %           | 1.247                        |
| Neighbor tone         | 0   | 13.1 %   | 91.7 %  | 96.7 %           | 6.682                        |
| Appoggiatura          | 0   | 10.4 %   | 47.3 %  | 61.2 %           | 0.873                        |
| Diatonic enclosure    | 0   | 7.5 %    | 67.0 %  | 77.2 %           | 2.943                        |
| Chromatic approach    | 0   | 9.0 %    | 74.5 %  | 88.1 %           | 4.616                        |
| Chromatic enclosure   | 0   | 4.5 %    | 59.1 %  | 69.2 %           | 2.674                        |

## Embellishment figures: the cost guard

Measurement M2 (v3.1 build plan, chunk 3; master spec B5.6): the pitch search's cost at three
figure settings, against B5.6's acceptance (against the baseline, at most 2 percentage points more
fallbacks at 240 BPM and at most 2 points fewer phrases generated at any swept setting). The search
allowance stays `DEFAULT_WINDOW_SEARCH_FUEL` and `CARRY_IN_WINDOW_SEARCH_FUEL`
(`src/domain/generation/orchestration/search-ledger.ts`). This section holds the baseline on v3.0,
per profile (Neutral and Jazz); the "every figure Strongly favored" and "every diatonic figure Off"
runs, and the built-in presets, are in
[First run on the complete generator](#first-run-on-the-complete-generator-v31-chunk-11) and the
[release gate's final run](#final-run-at-the-release-gate-v31-chunk-21).

**Method.** `npm run measure:cost` runs `tests/sweep/cost-guard.measure.ts`: the deadline sweep of
`npm run test:sweep` (568 six-phrase sessions at 60, 120 and 240 BPM through the real session
runner, each attempt charged its measured `generatePhrase` time plus 100 ms), with every case's
profile replaced by the measured one, one outcome cache per note density as in the sweep's specs.
"Generated" is the share of phrases 2 to 6 that the generator produced, with or without carry-in
(a repeat is not generated). The times are `generatePhrase` wall times without the 100 ms, over
the distinct intents generated (each timed once) and over the attempts the sessions made; the
95th percentile is the nearest rank. "Fallback" is the share of phrases generated without the
join (any standalone production) at 240 BPM; without pre-generation, phrase 2 at 240 BPM is always
requested standalone first (see [Phrase 2 after pre-generation](#phrase-2-after-pre-generation-m4-2026-10-12)),
so the share over phrases 3 to 6 is given too. The 240 BPM session figures are the sweep's 240 BPM
sessions.

**Machine and date.** Run by Claude on 2026-10-19 at 16:26 CEST, same branch and reference
machine as [Embellishment figures](#embellishment-figures), nothing else running; 1-minute load
average 0.31 before, 1.36 after. The run took 133 s (Neutral 67 s, Jazz 66 s). These are a
baseline for comparison on the same machine; the owner runs the deciding runs.

| Figure                                      | Neutral                 | Jazz                    |
| ------------------------------------------- | ----------------------- | ----------------------- |
| Phrases 2 to 6 generated, 60 and 120 BPM    | 100.0 % (2,840 / 2,840) | 99.96 % (2,839 / 2,840) |
| Phrases 2 to 6 generated, 240 BPM           | 100.0 % (2,840 / 2,840) | 100.0 % (2,840 / 2,840) |
| Attempts succeeded, 60 and 120 BPM          | 98.9 % (3,408 / 3,447)  | 98.7 % (3,407 / 3,452)  |
| Attempts succeeded, 240 BPM                 | 99.1 % (3,408 / 3,438)  | 99.0 % (3,408 / 3,442)  |
| Distinct intents (failed)                   | 7,439 (68)              | 7,450 (77)              |
| Slowest generation, distinct intents        | 1.307 s (a failure)     | 0.980 s (a failure)     |
| 95th percentile, distinct intents           | 0.022 s                 | 0.019 s                 |
| 95th percentile, successes / failures       | 0.019 s / 0.789 s       | 0.017 s / 0.570 s       |
| Slowest success                             | 0.408 s                 | 0.570 s                 |
| 95th percentile, attempts at 60 and 120 BPM | 0.024 s                 | 0.020 s                 |
| 95th percentile, attempts at 240 BPM        | 0.017 s                 | 0.019 s                 |
| Fallback at 240 BPM, phrases 2 to 6         | 21.2 % (602 / 2,840)    | 21.0 % (596 / 2,840)    |
| Fallback at 240 BPM, phrases 3 to 6         | 1.5 % (34 / 2,272)      | 1.2 % (28 / 2,272)      |
| Missed deadlines (60 / 120 / 240 BPM)       | 0 / 0 / 0               | 1 / 1 / 0               |

Failures by code over the distinct intents: Neutral 50 `no_legal_pitch_plan` and 18
`search_limit_exceeded`, Jazz 40 and 37. The fallbacks at 240 BPM after phrase 2, Neutral and
Jazz: 21 and 17 standalone after a `no_legal_pitch_plan`, 12 and 10 because the carry-in could not
be used, 1 and 0 after a cutover cancel, 0 and 1 after three retries.

Every phrase was generated in every case with every profile but one: case #542 (Sixteenth, Heavily
varied, Conversational, Active displacement, Edge; seed 7; E♭ alto, Low register, B Lydian),
which the sweep plays as Neutral, repeats phrase 5 at its deadline at 60 and 120 BPM when played
as Jazz, after 5 attempts. `npm run test:sweep` never meets it, because its cases keep their
round-robin profile. Per rhythm setting, the generated counts are in the run's JSON
(`generatedByRhythmSetting`). To re-run: `COST_OUT=<file.json> npm run measure:cost`
(`COST_LIMIT=n` keeps the first n cases); run it idle.

### First run on the complete generator (v3.1 chunk 11)

B5.6's three settings and the eight built-in presets, on the complete generator of v3.1 wave 3, at
the shares in force (`FAVORED_SHARE` 1 in 4, `STRONGLY_FAVORED_SHARE` 1 in 2). This is the run gate
DP is decided from (v3.1 build plan, "Decision point: the passing-and-neighbor rule").

**What the runner measures now.** `COST_SETTINGS` names the settings to measure, comma-separated
(`all` for every one; unset, the two profiles, as before), each a label of
`tests/sweep/cost-guard.ts`:

- `Neutral`, `Jazz`: the baseline, every case with that profile's B5.3 levels, as above.
- `every figure strongly favored`: all seven figures Strongly favored.
- `every diatonic figure off`: B5.6's setting, figures 1 to 5 Off and the chromatic approach and
  chromatic enclosure As today (Jazz's levels with figures 1 to 5 Off).
- `every figure off`: stricter, all seven Off (Neutral's levels with figures 1 to 5 Off), the
  setting of the [chunk 5 census](#each-figure-off-v31-chunk-5).
- `built-in <name>`: the built-in as the player gets it, chosen on every case: its ten controls
  (so its own rhythm setting, on all 568 cases), its seven levels, the selection that preset, the
  case's mode moved into the preset's modes (the allowed modes in turn over the case index, so each
  gets an even share), and its restriction in force for the session, which keeps Vary settings
  inside it. The case keeps its seeds, key, instrument and session flags.
- `<name> levels`: a built-in's levels and modes on the sweep's own rhythm settings and controls
  (the six built-ins other than Neutral and Jazz).

A built-in puts all 568 cases at one note density. One outcome cache for all of them ran out of
Node's default heap (the first Speed drill run), so a density of more than 216 cases (the sweep's
largest, Eighth) is now measured in even parts, one cache each; an intent measured by an earlier
part is not counted again as distinct. The sweep's own settings keep one cache per density. Per
tempo, the runner now also records the phrases generated per mode and per Tension value (of the
phrase's last request), the phrases left ungenerated per Tension value with what their attempts
became, and the distinct intents' failures per Tension value.

**Machine and date.** Run by Claude on 2026-10-20 from 11:07 to 11:33 CEST on branch
`v3.1-c11-cost-guard-first-run` (from `v3.1-w3` at 6c0af77: the generator and the presets
complete), on the reference machine (AMD Ryzen 5 PRO 8640HS, 12 threads, 11 GiB RAM, not a VM,
Node 22.23.3, Linux 6.12.111), nothing else running. Speed drill ran first. Each setting started
once the 1-minute load average was under 1.5: 0.91 to 1.48 at the starts (Neutral 1.46, Jazz 1.27,
every figure Strongly favored 1.30, every diatonic figure Off 1.23, every figure Off 1.44, Speed
drill 1.28). A setting took 7 s (Gentle) to 143 s (Speed drill).

| Figure                                      | Neutral                 | Jazz                    | Every figure Strongly favored | Every diatonic figure Off | Every figure Off        |
| ------------------------------------------- | ----------------------- | ----------------------- | ----------------------------- | ------------------------- | ----------------------- |
| Phrases 2 to 6 generated, 60 and 120 BPM    | 100.0 % (2,840 / 2,840) | 99.96 % (2,839 / 2,840) | 100.0 % (2,840 / 2,840)       | 100.0 % (2,840 / 2,840)   | 100.0 % (2,840 / 2,840) |
| Phrases 2 to 6 generated, 240 BPM           | 100.0 % (2,840 / 2,840) | 100.0 % (2,840 / 2,840) | 100.0 % (2,840 / 2,840)       | 100.0 % (2,840 / 2,840)   | 100.0 % (2,840 / 2,840) |
| Attempts succeeded, 60 and 120 BPM          | 98.8 % (3,408 / 3,448)  | 98.7 % (3,407 / 3,452)  | 99.2 % (3,408 / 3,436)        | 100.0 % (3,408 / 3,408)   | 99.9 % (3,408 / 3,411)  |
| Attempts succeeded, 240 BPM                 | 99.1 % (3,408 / 3,439)  | 99.0 % (3,408 / 3,442)  | 99.3 % (3,408 / 3,431)        | 100.0 % (3,408 / 3,408)   | 99.9 % (3,408 / 3,412)  |
| Distinct intents (failed)                   | 7,440 (69)              | 7,450 (77)              | 7,418 (51)                    | 7,384 (0)                 | 7,391 (7)               |
| Slowest generation, distinct intents        | 1.469 s (a failure)     | 1.073 s (a failure)     | 1.234 s (a failure)           | 0.349 s                   | 1.506 s (a failure)     |
| 95th percentile, distinct intents           | 0.023 s                 | 0.024 s                 | 0.023 s                       | 0.018 s                   | 0.016 s                 |
| 95th percentile, successes / failures       | 0.020 s / 0.852 s       | 0.021 s / 0.574 s       | 0.021 s / 0.448 s             | 0.018 s / -               | 0.016 s / 1.506 s       |
| Slowest success                             | 0.429 s                 | 0.555 s                 | 0.328 s                       | 0.349 s                   | 0.530 s                 |
| 95th percentile, attempts at 60 and 120 BPM | 0.025 s                 | 0.027 s                 | 0.025 s                       | 0.019 s                   | 0.018 s                 |
| 95th percentile, attempts at 240 BPM        | 0.018 s                 | 0.019 s                 | 0.020 s                       | 0.014 s                   | 0.013 s                 |
| Fallback at 240 BPM, phrases 2 to 6         | 21.2 % (602 / 2,840)    | 21.0 % (596 / 2,840)    | 20.8 % (591 / 2,840)          | 20.4 % (578 / 2,840)      | 20.5 % (581 / 2,840)    |
| Fallback at 240 BPM, phrases 3 to 6         | 1.5 % (34 / 2,272)      | 1.2 % (28 / 2,272)      | 1.0 % (23 / 2,272)            | 0.4 % (10 / 2,272)        | 0.6 % (13 / 2,272)      |
| Missed deadlines (60 / 120 / 240 BPM)       | 0 / 0 / 0               | 1 / 1 / 0               | 0 / 0 / 0                     | 0 / 0 / 0                 | 0 / 0 / 0               |

The baseline repeats chunk 3's: Jazz's counts are the same, and Neutral's generated and fallback
counts too; Neutral has one attempt more at 60 and 120 BPM (3,448 against 3,447) and one more
failed intent, because each attempt is charged its measured time and one ladder decision went the
other way.

**Acceptance (B5.6): met by all three settings.** Against the baseline (each setting against the
profile whose levels it starts from, and every figure Strongly favored against both):

- **Fallbacks at 240 BPM** (at most 2 points more): every figure Strongly favored 20.8 % against
  21.2 % and 21.0 % (0.4 and 0.2 points fewer); every diatonic figure Off 20.4 % against Jazz's
  21.0 % (0.6 fewer); every figure Off 20.5 % against Neutral's 21.2 % (0.7 fewer). After phrase 2
  (phrase 2 at 240 BPM is always requested standalone first without pre-generation) the shares fall
  from 1.5 % and 1.2 % to between 0.4 % and 1.0 %.
- **Phrases generated** (at most 2 points fewer at any swept setting): 100.0 % at every tempo,
  note density, rhythm setting and mode in all three, against the baseline's 100.0 % (Neutral) and
  99.96 % (Jazz).

So no share is tuned down. Spec D368 (the tense note a joined phrase may end on, offered only when
the passing, accented passing or neighbor tone allows a free scale note there) adds no failed join:
with every diatonic figure Off no joined phrase ends on a tense note, and the fallbacks fall rather
than rise.

**Phrases left ungenerated, per Tension value.** In the three settings: none, at any tempo and in
any Tension value. In the baseline: Jazz, Edge only, one phrase at 60 and one at 120 BPM (case
#542's phrase 5, as chunk 3 found), a repeat after four carry-in attempts and one standalone
attempt, each `search_limit_exceeded`; none at 240 BPM. The failed attempts a retry or the
standalone step recovered, counted over the distinct intents:

| Setting                       | Settled                 | Lift                                               | Build                                                | Edge                                                 |
| ----------------------------- | ----------------------- | -------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| Neutral                       | 5 `no_legal_pitch_plan` | 8 `no_legal_pitch_plan`, 8 `search_limit_exceeded` | 19 `no_legal_pitch_plan`, 10 `search_limit_exceeded` | 19 `no_legal_pitch_plan`                             |
| Jazz                          | 6 `no_legal_pitch_plan` | 8 `no_legal_pitch_plan`, 4 `search_limit_exceeded` | 7 `no_legal_pitch_plan`, 4 `search_limit_exceeded`   | 19 `no_legal_pitch_plan`, 29 `search_limit_exceeded` |
| Every figure Strongly favored | 9 `no_legal_pitch_plan` | 11 `no_legal_pitch_plan`                           | 1 `no_legal_pitch_plan`, 10 `search_limit_exceeded`  | 6 `no_legal_pitch_plan`, 14 `search_limit_exceeded`  |
| Every diatonic figure Off     | 0                       | 0                                                  | 0                                                    | 0                                                    |
| Every figure Off              | 0                       | 3 `no_legal_pitch_plan`                            | 4 `no_legal_pitch_plan`                              | 0                                                    |

The census's 6 Lift phrases with no pitch plan under every figure Off
([above](#at-the-shares-in-force-v31-chunk-11)) are single standalone phrases with no retry; in a
session, every failed intent of that setting was followed by one that generated.

**The built-in presets.** Each built-in as the player gets it (`built-in <name>`, above), in every
mode its restriction allows: every phrase 2 to 6 generated, at every tempo and in every mode. The
mode column counts the phrases 2 to 6 of one tempo in each mode (Vary settings may move an "any"
preset's mode during a session).

| Built-in       | Modes (phrases per tempo)      | Generated, every tempo and mode | Distinct intents (failed, by Tension value) | Slowest / 95th percentile | Fallback at 240 BPM, phrases 2 to 6 / 3 to 6 | Missed deadlines |
| -------------- | ------------------------------ | ------------------------------- | ------------------------------------------- | ------------------------- | -------------------------------------------- | ---------------- |
| Speed drill    | all nine (301 to 328 each)     | 2,840 of 2,840                  | 7,222 (2: Build 2 `search_limit_exceeded`)  | 0.332 s / 0.030 s         | 20.5 % / 0.6 %                               | 0 / 0 / 0        |
| Neutral        | all nine (301 to 328 each)     | 2,840 of 2,840                  | 7,255 (50: Settled 4, Lift 38, Build 8)     | 0.165 s / 0.001 s         | 21.1 % / 1.3 %                               | 0 / 0 / 0        |
| Jazz           | all nine (299 to 330 each)     | 2,840 of 2,840                  | 7,224 (4: Lift 4)                           | 0.520 s / 0.006 s         | 20.6 % / 0.7 %                               | 0 / 0 / 0        |
| Gentle         | all nine (301 to 328 each)     | 2,840 of 2,840                  | 7,235 (15: Settled 13, Lift 2)              | 0.029 s / 0.001 s         | 20.8 % / 1.0 %                               | 0 / 0 / 0        |
| Reel           | Mixolydian 1,427, Dorian 1,413 | 2,840 of 2,840                  | 6,928 (76: Settled 65, Lift 7, Build 4)     | 0.341 s / 0.003 s         | 21.2 % / 1.5 %                               | 0 / 0 / 0        |
| Bebop          | Major 2,840                    | 2,840 of 2,840                  | 6,888 (0)                                   | 0.134 s / 0.007 s         | 20.5 % / 0.7 %                               | 0 / 0 / 0        |
| Pop song       | Major 2,840                    | 2,840 of 2,840                  | 6,889 (3: Lift 3)                           | 1.341 s / 0.007 s         | 20.3 % / 0.4 %                               | 0 / 0 / 0        |
| Modal (Dorian) | Dorian 2,840                   | 2,840 of 2,840                  | 6,890 (2: Lift 2)                           | 0.354 s / 0.005 s         | 20.7 % / 0.9 %                               | 0 / 0 / 0        |

The built-ins' failed intents are all `no_legal_pitch_plan` except Speed drill's two. The Tension
values are the phrases' own (Tension across phrases moves them during a session), so a Settled
preset still has Lift and Build phrases. Speed drill, the most expensive setting B6.5 names, is the
slowest at the 95th percentile (0.030 s, every phrase at Sixteenth) but needs no more than any
other setting at the slowest.

Each built-in's levels on the sweep's own rhythm settings (`<name> levels`), in its modes: every
phrase 2 to 6 generated at every tempo and in every mode too.

| Levels of      | Distinct intents (failed) | Slowest / 95th percentile | Fallback at 240 BPM, phrases 2 to 6 / 3 to 6 | Missed deadlines |
| -------------- | ------------------------- | ------------------------- | -------------------------------------------- | ---------------- |
| Gentle         | 7,432 (64)                | 1.665 s / 0.025 s         | 21.2 % / 1.5 %                               | 0 / 0 / 0        |
| Speed drill    | 7,424 (54)                | 1.271 s / 0.023 s         | 20.8 % / 1.1 %                               | 0 / 0 / 0        |
| Reel           | 7,437 (63)                | 1.295 s / 0.022 s         | 21.1 % / 1.4 %                               | 0 / 0 / 0        |
| Bebop          | 7,417 (36)                | 0.720 s / 0.021 s         | 20.6 % / 0.7 %                               | 0 / 0 / 0        |
| Pop song       | 7,422 (67)                | 0.789 s / 0.019 s         | 21.3 % / 1.7 %                               | 0 / 0 / 0        |
| Modal (Dorian) | 7,435 (57)                | 1.382 s / 0.023 s         | 21.1 % / 1.3 %                               | 0 / 0 / 0        |

Their failures, by Tension value and code, are in each run's JSON
(`distinctIntents.failuresByTension`). To re-run:
`COST_SETTINGS=all COST_OUT=<file.json> npm run measure:cost`, idle (about 25 minutes), or one
setting at a time by its label.

**Decision point (DP), as measured.** Every diatonic figure Off meets the acceptance, so by B5.6
the passing-and-neighbor rule is not needed. The owner decides; `spec-writer` records the
decision.

### Final run at the release gate (v3.1 chunk 21)

B5.6's three settings and the eight built-in presets again, on the v3.1 release candidate (wave 5
merged), at the same shares in force (`FAVORED_SHARE` 1 in 4, `STRONGLY_FAVORED_SHARE` 1 in 2,
not tuned).

**Machine and date.** Run by Claude on 2026-10-21 from 15:11 to 15:27 CEST on branch
`v3.1-c21-release-gate` at 60aff5a (`src/` identical to `v3.1-release`), on the reference machine
(AMD Ryzen 5 PRO 8640HS, 12 threads, 11 GiB RAM, not a VM, Node 22.23.3, Linux 6.12.113), nothing
else running: 1-minute load average 0.72 before, 1.11 after. `COST_SETTINGS=all`, Speed drill
first; the run took 975 s. A setting took 7.2 s (built-in Gentle) to 143.1 s (built-in Speed
drill): Neutral 71.9 s, Jazz 74.0 s, every figure Strongly favored 67.1 s, every diatonic figure
Off 41.3 s, every figure Off 42.3 s.

| Figure                                      | Neutral                 | Jazz                    | Every figure Strongly favored | Every diatonic figure Off | Every figure Off        |
| ------------------------------------------- | ----------------------- | ----------------------- | ----------------------------- | ------------------------- | ----------------------- |
| Phrases 2 to 6 generated, 60 and 120 BPM    | 100.0 % (2,840 / 2,840) | 99.96 % (2,839 / 2,840) | 100.0 % (2,840 / 2,840)       | 100.0 % (2,840 / 2,840)   | 100.0 % (2,840 / 2,840) |
| Phrases 2 to 6 generated, 240 BPM           | 100.0 % (2,840 / 2,840) | 100.0 % (2,840 / 2,840) | 100.0 % (2,840 / 2,840)       | 100.0 % (2,840 / 2,840)   | 100.0 % (2,840 / 2,840) |
| Attempts succeeded, 60 and 120 BPM          | 98.8 % (3,408 / 3,448)  | 98.7 % (3,407 / 3,452)  | 99.2 % (3,408 / 3,436)        | 100.0 % (3,408 / 3,408)   | 99.9 % (3,408 / 3,411)  |
| Attempts succeeded, 240 BPM                 | 99.1 % (3,408 / 3,439)  | 99.0 % (3,408 / 3,442)  | 99.3 % (3,408 / 3,431)        | 100.0 % (3,408 / 3,408)   | 99.9 % (3,408 / 3,412)  |
| Distinct intents (failed)                   | 7,440 (69)              | 7,450 (77)              | 7,418 (51)                    | 7,384 (0)                 | 7,391 (7)               |
| Slowest generation, distinct intents        | 1.702 s (a failure)     | 1.110 s (a failure)     | 1.361 s (a failure)           | 0.365 s                   | 1.733 s (a failure)     |
| 95th percentile, distinct intents           | 0.022 s                 | 0.021 s                 | 0.020 s                       | 0.014 s                   | 0.013 s                 |
| 95th percentile, successes / failures       | 0.020 s / 0.818 s       | 0.019 s / 0.641 s       | 0.020 s / 0.519 s             | 0.014 s / -               | 0.012 s / 1.733 s       |
| Slowest success                             | 0.463 s                 | 0.750 s                 | 0.487 s                       | 0.365 s                   | 0.507 s                 |
| 95th percentile, attempts at 60 and 120 BPM | 0.024 s                 | 0.021 s                 | 0.020 s                       | 0.014 s                   | 0.013 s                 |
| 95th percentile, attempts at 240 BPM        | 0.019 s                 | 0.020 s                 | 0.020 s                       | 0.014 s                   | 0.012 s                 |
| Fallback at 240 BPM, phrases 2 to 6         | 21.2 % (602 / 2,840)    | 21.0 % (596 / 2,840)    | 20.8 % (591 / 2,840)          | 20.4 % (578 / 2,840)      | 20.5 % (581 / 2,840)    |
| Fallback at 240 BPM, phrases 3 to 6         | 1.5 % (34 / 2,272)      | 1.2 % (28 / 2,272)      | 1.0 % (23 / 2,272)            | 0.4 % (10 / 2,272)        | 0.6 % (13 / 2,272)      |
| Missed deadlines (60 / 120 / 240 BPM)       | 0 / 0 / 0               | 1 / 1 / 0               | 0 / 0 / 0                     | 0 / 0 / 0                 | 0 / 0 / 0               |

The slowest success is from the run's JSON (`distinctIntents.seconds.successes`). Every count
equals [chunk 11's run](#first-run-on-the-complete-generator-v31-chunk-11): the phrases generated,
the attempts, the distinct intents and their failures (by code and by Tension value), the fallbacks
and the missed deadlines (Jazz's one at 60 and one at 120 BPM is still case #542's phrase 5, a
repeat after four carry-in attempts and one standalone attempt, each `search_limit_exceeded`). Only
the times differ.

**Acceptance (B5.6): met by all three settings.** Against the baseline (each setting against the
profile whose levels it starts from, and every figure Strongly favored against both):

- **Fallbacks at 240 BPM** (at most 2 points more): every figure Strongly favored 20.8 % against
  21.2 % and 21.0 % (0.4 and 0.2 points fewer); every diatonic figure Off 20.4 % against Jazz's
  21.0 % (0.6 fewer); every figure Off 20.5 % against Neutral's 21.2 % (0.7 fewer).
- **Phrases generated** (at most 2 points fewer at any swept setting): 100.0 % at every tempo,
  note density, rhythm setting and mode in all three, against the baseline's 100.0 % (Neutral) and
  99.96 % (Jazz).

**The built-in presets.** Each built-in as the player gets it, in every mode its restriction
allows: every phrase 2 to 6 generated, at every tempo and in every mode. The mode column counts the
phrases 2 to 6 of one tempo in each mode, the same at each tempo.

| Built-in       | Modes (phrases per tempo)      | Generated, every tempo and mode | Distinct intents (failed, by Tension value) | Slowest / 95th percentile | Fallback at 240 BPM, phrases 2 to 6 / 3 to 6 | Missed deadlines |
| -------------- | ------------------------------ | ------------------------------- | ------------------------------------------- | ------------------------- | -------------------------------------------- | ---------------- |
| Speed drill    | all nine (301 to 328 each)     | 2,840 of 2,840                  | 7,222 (2: Build 2 `search_limit_exceeded`)  | 0.354 s / 0.030 s         | 20.5 % / 0.6 %                               | 0 / 0 / 0        |
| Neutral        | all nine (301 to 328 each)     | 2,840 of 2,840                  | 7,255 (50: Settled 4, Lift 38, Build 8)     | 0.169 s / 0.001 s         | 21.1 % / 1.3 %                               | 0 / 0 / 0        |
| Jazz           | all nine (299 to 330 each)     | 2,840 of 2,840                  | 7,224 (4: Lift 4)                           | 0.602 s / 0.006 s         | 20.6 % / 0.7 %                               | 0 / 0 / 0        |
| Gentle         | all nine (301 to 328 each)     | 2,840 of 2,840                  | 7,235 (15: Settled 13, Lift 2)              | 0.040 s / 0.001 s         | 20.8 % / 1.0 %                               | 0 / 0 / 0        |
| Reel           | Mixolydian 1,427, Dorian 1,413 | 2,840 of 2,840                  | 6,928 (76: Settled 65, Lift 7, Build 4)     | 0.439 s / 0.002 s         | 21.2 % / 1.5 %                               | 0 / 0 / 0        |
| Bebop          | Major 2,840                    | 2,840 of 2,840                  | 6,888 (0)                                   | 0.144 s / 0.007 s         | 20.5 % / 0.7 %                               | 0 / 0 / 0        |
| Pop song       | Major 2,840                    | 2,840 of 2,840                  | 6,889 (3: Lift 3)                           | 1.514 s / 0.006 s         | 20.3 % / 0.4 %                               | 0 / 0 / 0        |
| Modal (Dorian) | Dorian 2,840                   | 2,840 of 2,840                  | 6,890 (2: Lift 2)                           | 0.405 s / 0.004 s         | 20.7 % / 0.9 %                               | 0 / 0 / 0        |

The built-ins' failed intents are all `no_legal_pitch_plan` except Speed drill's two. Every count
equals chunk 11's; only the times differ.

Each built-in's levels on the sweep's own rhythm settings (`<name> levels`), in its modes: every
phrase 2 to 6 generated at every tempo and in every mode, and every count equal to chunk 11's.

| Levels of      | Distinct intents (failed) | Slowest / 95th percentile | Fallback at 240 BPM, phrases 2 to 6 / 3 to 6 | Missed deadlines |
| -------------- | ------------------------- | ------------------------- | -------------------------------------------- | ---------------- |
| Gentle         | 7,432 (64)                | 1.725 s / 0.020 s         | 21.2 % / 1.5 %                               | 0 / 0 / 0        |
| Speed drill    | 7,424 (54)                | 1.918 s / 0.020 s         | 20.8 % / 1.1 %                               | 0 / 0 / 0        |
| Reel           | 7,437 (63)                | 1.338 s / 0.019 s         | 21.1 % / 1.4 %                               | 0 / 0 / 0        |
| Bebop          | 7,417 (36)                | 0.582 s / 0.019 s         | 20.6 % / 0.7 %                               | 0 / 0 / 0        |
| Pop song       | 7,422 (67)                | 0.801 s / 0.015 s         | 21.3 % / 1.7 %                               | 0 / 0 / 0        |
| Modal (Dorian) | 7,435 (57)                | 1.243 s / 0.019 s         | 21.1 % / 1.3 %                               | 0 / 0 / 0        |

**Decision point (DP) at the release gate.** Every diatonic figure Off still meets the acceptance,
so the rejection of the passing-and-neighbor rule (spec D378) stands and no share is tuned.

**The deadline sweep.** Run by Claude on 2026-10-21 from 15:27:59 to 15:29:56 CEST, same branch,
commit and machine (1-minute load average 0.94 before, 1.52 after): `npm run test:sweep`, 5 files,
16 tests passed in 116 s. Every phrase after the first was generated before its deadline at 60, 120
and 240 BPM at each note density, and the `SWEEP-SKIPS` lines show 0 repeats and 0 undecided at
every density and tempo. The pre-generation sweep (M4): at 240 BPM, all 568 cases (Quarter 184,
Eighth 216, Sixteenth 168) played phrase 2 by carry-in (100.0 %), each with 4 phrases ready, 0
ready phrases refused, 0 shortfalls (every deadline met, no repeat).

### Carry-in attempts before the 2026-10-07 fix

Moved from the record of the slow failed carry-in attempts
([issue](../issues/Ref_20261006_failed_carry_in_attempts_slow.md), "Extra Data"), measured on
2026-10-06, before the fix, in Node with the real generator, load average about 1.5; kept here as
the history the cost guard guards against.

- Every attempt of the 568 cases in six-phrase sessions at 60 BPM: 2,612 attempts, 2,520 succeeded
  and 92 failed (80 `window_exhausted`, 12 `window_search_limit_exceeded`). Successes took 280 ms
  at most (p99 68 ms) and used at most 71,551 fuel units (p99 5,606). Failures took p50 83 ms; 16
  took more than 1 s, four attempts in each of four sequences: #344 (4 × 12.8 s,
  `search_limit_exceeded`), #349 (4 × 5.9 s `exhausted`, and 4 × 12.8 s `search_limit_exceeded`),
  #354 (4 × 6.8 s, `exhausted`). #205 and #407 took about 0.5 s per attempt and met every deadline.
  The four attempts of a sequence took the same time to within about 2 %.
- The same day's real-cost sweep (each attempt charged its measured time plus 0.1 s, load average
  2 to 4): seven of the 568 cases missed at least one deadline, all at Eighth or Sixteenth density
  (#344, #349, #354, #498, #527, #466, #474), the slowest attempt taking 27.96 s
  (`search_limit_exceeded`). Every Quarter case met every deadline. The case-by-case table is
  below.

The real-cost sweep, case by case:

| Case | Tempos       | Phrase numbers repeated at their deadline | Slow attempts                                                                      |
| ---- | ------------ | ----------------------------------------- | ---------------------------------------------------------------------------------- |
| #344 | 60, 120, 240 | 6                                         | 12.25 s, `search_limit_exceeded`                                                   |
| #349 | 60, 120, 240 | 3 to 6                                    | 5.8 s and 2.7 s `no_legal_pitch_plan`, then 12.3 to 14.6 s `search_limit_exceeded` |
| #354 | 60, 120, 240 | 6                                         | 5.8 to 6.7 s, `no_legal_pitch_plan`                                                |
| #498 | 60; 120, 240 | 3 and 4; 3 to 6                           | one attempt of 27.96 s, `search_limit_exceeded`                                    |
| #527 | 60, 120, 240 | 5 and 6                                   | 6.2 to 6.5 s, `no_legal_pitch_plan`                                                |
| #466 | 120, 240     | 4 to 6                                    | 2.1 to 6.1 s, `no_legal_pitch_plan`                                                |
| #474 | 240          | 4                                         | three of 0.84 to 0.92 s, `search_limit_exceeded`, over the 3 s window              |

The settings of #344, #349 and #354:

- #344: Eighth, Heavily varied, Sparse, Active displacement, Settled tension; seed 7; E♭ alto; Low
  register; C Mixolydian; Neutral profile; no session flags.
- #349: Eighth, Heavily varied, Sparse, Active displacement, Build; seed 13; C keyboard; Varying
  register; F♯ Ionian; Jazz; Vary settings and Tension across phrases on.
- #354: Eighth, Heavily varied, Conversational, Straight, Lift; seed 7; B♭ tenor; High register; B
  Major; Neutral; both flags on.

## Jam and the rhythm lock (v3.2)

Measurements M1 (the Jam sweep), M5 (the session sweep with the lock) and M2 (the lock census) of
the [v3.2 build plan](../specs/versions/v3/build-plan-v3.2.md#measurements-and-hand-checks), written
by its chunk 3 and run once on the code as it stood for their baseline: v3.1's generator, with no
steering block, no doodle-to-controls mapping, no phrase-1 ladder and no lock (the request carries
the lock group and the steering block, but the generator reads neither yet). Later chunks re-run
them unchanged as those parts land (chunks 13 and 29, wave 5's gate, chunk 33, the release gate).
The scripts are described in [Testing: Scripts](testing.md#scripts).

**Machine and date.** Run by Claude on 2026-10-23 between 10:55 and 11:00 CEST (the census's preset
groups at 10:40–10:47), branch `v3.2-c3-measurement-tools` cut from `v3.2-w2`, on the reference
machine: AMD Ryzen 5 PRO 8640HS (6 cores, 12 threads), 11 GiB RAM, not a VM, Node 22.23.3. Nothing
else of the project ran; the desktop stayed open (1-minute load average 1.2 before, 2.2 after).
These are a baseline for comparison on the same machine; the owner runs the deciding runs.

### M1 and M5: the Jam sweep and the session sweep, baseline

**Method.** `npm run measure:jam` runs `tests/sweep/jam-sweep.measure.ts` over the deadline sweep's
568 cases (every supported rhythm setting with seeds 7 and 13). Jam mode: phrase 1 is generated on
the clock through the baseline ladder (rung 3 only, v2's standalone phrase, built exactly as the
sweep builds phrase 1 at Idle) against the three-measure deadline with the standalone reserve, then
phrases 2 to 8 play through the real session runner; warm (the rhythm domain memo filled first) and
cold (a fresh memo for phrase 1's first attempt). Session mode: v3.1's six-phrase sessions. Each
attempt is charged its measured `generatePhrase` time plus 100 ms; times below are `generatePhrase`
wall times (the charged time only where named), the 95th percentile by nearest rank. With no block
and the lock off, a Jam plays exactly v3.1's session (`tests/sweep/jam-sweep.spec.ts` compares the
outputs byte for byte). The run took 189 s.

| Configuration             | Phrase 1                                        | Repeats | Shortfalls | Attempts: p95 / slowest | Standalone: count, p95 / slowest (charged) |
| ------------------------- | ----------------------------------------------- | ------- | ---------- | ----------------------- | ------------------------------------------ |
| Jam 60 BPM, warm          | rung 3 100 %, never came 0 %, extended wait 0 % | 0       | 0          | 0.024 / 1.633 s         | 630, 0.022 / 0.613 s (0.713 s)             |
| Jam 60 BPM, cold          | rung 3 100 %, never came 0 %, extended wait 0 % | 0       | 0          | 0.048 / 1.633 s         | 630, 0.161 / 0.771 s (0.871 s)             |
| Jam 120 BPM, warm         | rung 3 100 %, never came 0 %, extended wait 0 % | 0       | 0          | 0.024 / 1.633 s         | 630, 0.020 / 0.613 s (0.713 s)             |
| Jam 120 BPM, cold         | rung 3 100 %, never came 0 %, extended wait 0 % | 0       | 0          | 0.050 / 1.633 s         | 630, 0.156 / 0.688 s (0.788 s)             |
| Jam 180 BPM, warm         | rung 3 100 %, never came 0 %, extended wait 0 % | 0       | 0          | 0.024 / 1.633 s         | 637, 0.021 / 0.613 s (0.713 s)             |
| Jam 180 BPM, cold         | rung 3 100 %, never came 0 %, extended wait 0 % | 0       | 0          | 0.050 / 1.633 s         | 637, 0.166 / 0.920 s (1.020 s)             |
| Session 60 BPM, lock off  | —                                               | 0       | 0          | 0.024 / 1.633 s         | 42, 0.013 / 0.019 s (0.119 s)              |
| Session 120 BPM, lock off | —                                               | 0       | 0          | 0.024 / 1.633 s         | 42, 0.013 / 0.019 s (0.119 s)              |
| Session 240 BPM, lock off | —                                               | 0       | 0          | 0.019 / 1.639 s         | 603, 0.021 / 0.313 s (0.413 s)             |

- **Rungs.** With no steering block and no join, every phrase 1 comes from rung 3; the join and the
  block rungs read 0 % until chunks 18 and 29. No Jam missed its deadline or needed an extended wait.
- **Orderings.** Their share of attempt time is not measured yet: v3.1's generator orders nothing
  (`orderingsShare` is `null`). Chunks 10 and 11 add the lock's orderings, chunk 8 the steering
  order; chunk 13 has the generator's diagnostics report their time and the sweeps read it.
- **Standalone reserve.** No standalone attempt went past the 1.075 s reserve. The slowest, a cold
  phrase 1 at 180 BPM, was charged 1.020 s: a cold domain leaves little margin, which is what
  C5.8 accepts (D410). The slowest attempt overall, 1.633 s, is a carry-in attempt (every standalone one
  is listed apart); v3.1's final run had failed attempts up to about 1.9 s.
- **Session mode with the lock off** matches v3.1's deadline sweep: every phrase 2 to 6 generated,
  no repeat, no missed deadline.

### M2: the lock census, baseline

**Method.** `npm run measure:lock` runs `tests/sweep/lock-census.measure.ts`: an eight-phrase seeded
session per case at 120 BPM, Tension across phrases on and off, each phrase's written bars classified
against phrase 1's (kept; one change of an allowed kind; otherwise a forced bend) for each kind
alone and all five, and per draw (phrases 2 to 8, repeats skipped) whether the phrase's own rhythm
domain (the domain the generator searched) offers a candidate one change away, per kind. Two
populations: the sweep's 568 cases (seeds 7 and 13; 381 distinct locked rhythms), and each built-in
preset's rhythm settings applied to every case, with a seed per case. The sweep group took 87 s, the
eight preset groups 419 s.

Since the generator ignores the lock today, the kept, changed and bent shares only say how often an
unlocked phrase happens to keep phrase 1's rhythm or lie one change from it (about 14 % and 5 %).
They are the "lock off" reference; chunk 13 re-runs the census with the lock. The availability
shares are already the lock's: they say how often a drawn change could find a candidate.

| Population (Tension across phrases on)                 | Move a note start | Move a rest | Split a note | Merge two notes | Add or remove a rest | Any of the five |
| ------------------------------------------------------ | ----------------- | ----------- | ------------ | --------------- | -------------------- | --------------- |
| Sweep cases (off: 35.2, 12.9, 17.4, 6.3, 4.6, 60.7 %)  | 35.8 %            | 12.7 %      | 17.3 %       | 6.2 %           | 4.6 %                | 61.3 %          |
| Pop song                                               | 36.8 %            | 52.2 %      | 22.5 %       | 17.8 %          | 25.0 %               | 82.9 %          |
| Speed drill (off: move a note start 5.8 %, any 55.6 %) | 27.6 %            | 22.9 %      | 0 %          | 0 %             | 32.2 %               | 64.7 %          |
| Jazz, Modal (Dorian)                                   | 0 %               | 31.0 %      | 0 %          | 0 %             | 24.8 %               | 55.8 %          |
| Neutral                                                | 0 %               | 0 %         | 78.5 %       | 21.5 %          | 0 %                  | 100 %           |
| Gentle, Reel, Bebop                                    | 0 %               | 0 %         | 0 %          | 0 %             | 0 %                  | 0 %             |

- **Against spec D424.** At Pop song's settings, D424 found 28 % of locked rhythms offering a moved
  note, 51 % a moved rest, 22 % a split, 15 % a merge, 28 % a rest added or removed and 82 % at least
  one; the census finds 37, 52, 23, 18, 25 and 83 % of draws. D424's pooled shares are per candidate
  over every domain, the census's per draw from the rhythm phrase 1 actually took, so the sweep-case
  row is not expected to match them.
- **Few locked rhythms at some presets.** With a seed per case, Gentle's sessions all locked the same
  rhythm, Neutral and Reel four, Bebop eight (Jazz and Modal (Dorian) 107, Pop song 281, Speed drill
  334). Gentle, Reel and Bebop offer no change at all: under the lock their phrases keep the locked
  rhythm or bend (C7.3's known limit).
- **What the census cannot tell from bars alone.** A forced bend that lands exactly one allowed
  change from the locked rhythm reads as a change; once the lock exists, the session history tells
  them apart.

### M2 and M5 with the lock (chunk 13, first run)

**Machine and date.** Run by Claude on 2026-10-26 on branch `v3.2-c13-session-measurements` (cut
from `v3.2-w3`: the lock in the generator and in sessions, chunks 10, 11 and 16), on the reference
machine: AMD Ryzen 5 PRO 8640HS (12 threads), 11 GiB RAM, not a VM, Node 22.23.4. Nothing else of
the project ran; the desktop stayed open (1-minute load average about 1 before, 2.2 during). The
census ran 15:30–16:24 CEST (3,216 s), the session sweep 16:28–16:31.

**What changed in the tools.** `generatePhrase` takes an optional clock; with one, its diagnostics
carry `rhythmOrderingsSeconds`, the time spent building the request's rhythm orderings (the lock's
order with its change draw, and the forced bend's order when the search reaches it; spec D434). The
sweeps pass `performance.now` and sum it into the orderings' share. Without a clock the outcome is
unchanged, and the app never passes one. The census classes each phrase by the lock outcome its
provenance records (a re-lock by the history's mark), checks it against the written bars, and plays
one real lock session per allowed list (spec D432, D437).

#### M5: the session sweep, lock off and on

**Re-run at the tuned shares (wave 5's gate).** The figures below are wave 5's gate run, at the
shares the owner ruled at L3 (spec D450): a phrase draws a change 1 in 2, a tenser phrase 3 in 4
(chunk 13's first run used the starting 1 in 4 and 1 in 2). Run by Claude on 2026-11-03,
21:32–21:35 CET (175 s), on branch `v3.2-w5` at 5d8d865f (every chunk of wave 5 merged), on the
reference machine: AMD Ryzen 5 PRO 8640HS (12 threads), 11 GiB RAM, not a VM, Node 22.23.4.
Nothing else of the project ran; the desktop stayed open (1-minute load average 1.3 at the start
and the end). Peak resident memory about 1.9 GB.

`JAM_MODE=session JAM_LOCK=both npm run measure:jam`, the deadline sweep's 568 cases (six phrases
each), lock off, then on with every change allowed and with none (the strict lock), in one process:
chunk 29's one outcome cache per case keeps the heap small (chunk 13 ran `JAM_LOCK=off` and
`JAM_LOCK=on` as two processes, the latter with an 8 GiB heap, as one cache per density ran out of
Node's default heap).

| Configuration                 | Repeats | Shortfalls | Attempts: p95 / slowest | Orderings share | Standalone: count, slowest (charged) | Forced bends    | Changed           | Drew a change: normal, tenser |
| ----------------------------- | ------- | ---------- | ----------------------- | --------------- | ------------------------------------ | --------------- | ----------------- | ----------------------------- |
| 60 BPM, lock off              | 0       | 0          | 0.025 / 1.408 s         | 0.003 %         | 42, 0.022 s (0.122 s)                | —               | —                 | —                             |
| 120 BPM, lock off             | 0       | 0          | 0.025 / 1.408 s         | 0.003 %         | 42, 0.022 s (0.122 s)                | —               | —                 | —                             |
| 240 BPM, lock off             | 0       | 0          | 0.017 / 1.330 s         | 0.004 %         | 603, 0.292 s (0.392 s)               | —               | —                 | —                             |
| 60 BPM, lock on, all changes  | 0       | 0          | 0.019 / 0.581 s         | 2.4 %           | 49, 0.051 s (0.151 s)                | 0.7 % (20/2840) | 33.1 % (941/2840) | 50.8 %, 76.6 % (324/423)      |
| 60 BPM, lock on, strict       | 0       | 0          | 0.018 / 0.582 s         | 0.4 %           | 48, 0.055 s (0.155 s)                | 1.3 % (36/2840) | —                 | —                             |
| 120 BPM, lock on, all changes | 0       | 0          | 0.019 / 0.581 s         | 2.4 %           | 49, 0.051 s (0.151 s)                | 0.7 % (20/2840) | 33.1 % (941/2840) | 50.8 %, 76.6 % (324/423)      |
| 120 BPM, lock on, strict      | 0       | 0          | 0.018 / 0.582 s         | 0.4 %           | 48, 0.055 s (0.155 s)                | 1.3 % (36/2840) | —                 | —                             |
| 240 BPM, lock on, all changes | 0       | 0          | 0.018 / 0.529 s         | 1.0 %           | 616, 0.419 s (0.519 s)               | 0.7 % (20/2840) | 33.1 % (941/2840) | 50.5 %, 76.8 % (325/423)      |
| 240 BPM, lock on, strict      | 0       | 0          | 0.019 / 0.519 s         | 0.5 %           | 617, 0.407 s (0.507 s)               | 1.2 % (34/2840) | —                 | —                             |

- **Lock off** gives v3.1's figures again (chunk 3's baseline above): no repeat, no missed deadline,
  the same standalone counts (42, 42, 603), and an orderings share of about zero (the time of
  finding there is no lock to order). The lock-off rows do not depend on the shares; their times
  moved within run-to-run noise (slowest attempt 1.408 s against chunk 13's 1.651 s).
- **Lock on**: no phrase repeated, no deadline missed, and every standalone attempt within the
  1.075 s reserve (slowest charged 0.519 s, at 240 BPM). The orderings take 2.4 % of attempt time
  with every change allowed, 0.4–0.5 % strict, and 1.0 % with every change allowed at 240 BPM, where
  the session makes more standalone attempts (616 against 49). 60 and 120 BPM share their outcomes
  (the cache keys intents without the tempo), so their figures are the same.
- **At the tuned shares**, with every change allowed, phrases draw a change 50.5–50.8 % of the time
  (target 1 in 2) and tenser phrases 76.6–76.8 % (target 3 in 4; chunk 13: 26.1–26.3 % and
  52.5–53.9 %); 33.1 % of phrases change (18.0–18.3 % at the starting shares), and forced bends fall
  to 0.7 % (0.8 %), since a drawn change walks its candidates before the locked bars. The strict
  rows draw nothing, so they repeat chunk 13's figures but for their times.
- **Census**: every phrase classed from its provenance agrees with its bars (0 mismatches); 5 of the
  20 forced bends with every change allowed land exactly one allowed change from the locked rhythm,
  which bars alone would have read as changes. Of the 1,552 draws at 60 BPM, 611 had no change
  available. No session re-locked.

#### M2: the lock census with the lock

**Re-run at the tuned shares (chunk 34).** The figures below are chunk 34's run, at the shares
the owner ruled at L3 (spec D450): a phrase draws a change 1 in 2, a tenser phrase 3 in 4 (chunk
13's first run used the starting 1 in 4 and 1 in 2; since wave 5's gate, M5's table above is at
the tuned shares too). Run by Claude on 2026-11-03, 12:58–13:49 CET (3,076 s), on branch
`v3.2-c34-change-shares` cut from `v3.2-w5`, on the reference machine: AMD Ryzen 5 PRO 8640HS (12
threads), not a VM, Node 22.23.4. Nothing else of the project ran (1-minute load average 8.0 at the
start, as a test run wound down); every attempt is charged the flat modelled cost, so the load
moves no figure.

`LOCK_SETTINGS=both npm run measure:lock`: per case, eight-phrase sessions at 120 BPM with the lock
on, one per allowed list (strict, each kind alone, all five), Tension across phrases on and off: the
sweep's 568 cases (seeds 7 and 13, 381 distinct locked rhythms) and each built-in preset applied to
every case with a seed per case; 7,952 sessions per group, all completed. **0 census mismatches**
in every group. **Replays**: up to five phrases per class and group were replayed from their `ifk4.`
keys through the replay tool's worker path, and all matched: kept 45/45, changed 30/30, forced bend
10/10. No session re-locked (the sweep's window is wide, so no narrow-window step-down happens), so
no re-lock phrase was sampled; the re-lock is covered by chunk 16's session tests.

Sweep cases, Tension across phrases on (off in brackets); phrases 2 to 8 classified (3,976 per row):

| Allowed list         | Kept          | Changed       | Forced bends | Bends one allowed change away | Drew a change: normal, tenser | Drew, no change available: no candidate, candidates failed |
| -------------------- | ------------- | ------------- | ------------ | ----------------------------- | ----------------------------- | ---------------------------------------------------------- |
| None (strict)        | 97.5 % (99.5) | —             | 2.5 % (0.5)  | —                             | —                             | —                                                          |
| Move a note start    | 78.9 % (82.2) | 19.2 % (17.3) | 1.8 % (0.5)  | 24 (0)                        | 49.4 %, 75.6 % (50.1 %)       | 1,409, 10 of 2,184 (1,301, 2 of 1,990)                     |
| Move a rest          | 91.0 % (93.5) | 6.6 % (6.1)   | 2.4 % (0.4)  | 1 (0)                         | 49.4 %, 75.5 % (50.1 %)       | 1,918, 2 of 2,183 (1,747, 1 of 1,990)                      |
| Split a note         | 87.8 % (90.4) | 9.9 % (9.2)   | 2.4 % (0.4)  | 3 (1)                         | 49.4 %, 75.6 % (50.1 %)       | 1,792, 0 of 2,185 (1,626, 0 of 1,990)                      |
| Merge two notes      | 94.4 % (96.9) | 3.1 % (2.6)   | 2.5 % (0.5)  | 0 (0)                         | 49.4 %, 75.6 % (50.1 %)       | 2,053, 8 of 2,185 (1,873, 14 of 1,990)                     |
| Add or remove a rest | 94.8 % (97.0) | 2.7 % (2.4)   | 2.5 % (0.5)  | 0 (0)                         | 49.4 %, 75.6 % (50.1 %)       | 2,078, 0 of 2,184 (1,893, 0 of 1,990)                      |
| All five             | 64.9 % (69.6) | 33.5 % (30.2) | 1.6 % (0.3)  | 28 (1)                        | 49.3 %, 75.6 % (50.0 %)       | 832, 18 of 2,182 (774, 15 of 1,989)                        |

- **The draw shares** hold the tuned values: 49.3–51.2 % of phrases draw a change normally (target
  1 in 2) and 75.5–78.7 % of tenser phrases (target 3 in 4), in every group. The presets' groups
  share their case seeds, so their tenser phrases read 78.6–78.7 % together (893 of 1,136 at most
  presets): one sample, not eight. Over 8,000 seed-plan seeds the draw's own test reads 48.9 % and
  74.1 %. In chunk 13's run, at the starting shares: 25.8–26.4 % and 52.4–54.2 %.
- **The changed share** is lower than the drawn share because many draws find no candidate (the
  last column): with all five allowed, 33.5 % of phrases change with Tension across phrases on,
  30.2 % off (19.1 and 15.5 % at the starting shares). At the presets (all five, on / off): Pop
  song 48.0 / 41.9 %, Neutral 58.0 / 51.2 %, Speed drill 40.2 / 29.5 %, Jazz 32.3 / 28.5 %, Modal
  (Dorian) 32.2 / 28.4 %, Gentle, Reel and Bebop 0 % (every draw has no candidate: C7.3's known
  limit).
- **Forced bends** happen almost only in the sweep cases: 2.5 % of phrases with the strict lock and
  Tension across phrases on, 0.5 % off; the strict lock draws nothing, so these are chunk 13's
  figures again. With all five allowed they fall to 1.6 % (2.0 % at the starting shares), since a
  drawn change walks its candidates before the locked bars. Among the presets, Jazz bends one
  phrase under every list, with Tension across phrases on and off; no other preset bends. By the
  tension in effect (strict, on): Settled 0.1 %, Lift 5.5 %, Build 3.5 %, Edge 1.1 %. The step from
  Build to Lift that Tension across phrases makes bends 52 of 523 phrases (9.9 %; 25 with all five
  allowed), as C7.6 expects. Vary settings' Build-to-Lift step lands on 12 phrases per list in the
  sweep cases (Tension across phrases off), one of them bent under the strict lock and each kind
  alone but Move a rest, none with all five; and on 36 at Bebop, none bent. Bends also occur on
  steps that keep the locked rhythm among the candidates (Build and Edge hold the same rhythms, and
  every Lift rhythm is among Build's), where the locked bars made no phrase: Edge to Build 22 of
  564, Lift to Build 12 of 403 (strict), and 0.5 % with the tension fixed.
- **No phrase makes more than one change**: every recorded change is exactly one change of an allowed
  kind from the locked rhythm (0 mismatches).

Per-kind availability, the share of drawing phrases whose own domain offers a candidate one change
away (all five sessions, Tension across phrases on and off pooled), unchanged from chunk 13's run
(the share moves which phrases draw, not what their domains offer): the sweep cases 35.5, 12.8,
17.3, 6.3, 4.6 % (move a note start, move a rest, split, merge, add or remove a rest); Pop song
35.3, 51.5, 22.5, 17.8, 25.0 %; Speed drill 16.7, 22.9, 0, 0, 32.2 %; Jazz and Modal (Dorian) 0,
31.0, 0, 0, 24.8 %; Neutral 0, 0, 78.5, 21.5, 0 %; Gentle, Reel and Bebop 0 %. They match chunk 3's
baseline except Speed drill's moved note start (27.6 % with Tension across phrases on then; the
baseline read every phrase's own domain from sessions without the lock).

### M1 through the double of Jam's ladder (chunk 29, first run)

**Machine and date.** Run by Claude on 2026-11-03 on branch `v3.2-c29-jam-sweep` (cut from
`v3.2-w5` at 97d50eaa: chunk 18's ladder merged, chunk 28's controls, chunk 34's change shares), on
the reference machine: AMD Ryzen 5 PRO 8640HS (6 cores, 12 threads), 11 GiB RAM, not a VM, Node
22.23.4. Lock off 16:17–16:43 CET (1,525 s), lock on 18:26–19:16 (3,006 s), the baseline check
19:16–19:19, one process each, nothing else of the project running; the desktop stayed open
(1-minute load average 1.3–1.7 at the starts, 1.2–1.3 at the ends). A first lock-on run, cut by
the laptop's suspend and then overlapped by its re-run, was discarded.

**What changed in the tools.** `tests/sweep/jam-sweep-ladder.ts` holds, beside chunk 3's baseline,
a test double of Jam's phrase-1 ladder written from C5.7 and C11, importing nothing of
`src/jam/jam-phrase-one.ts` (spec D453): rung 1 (the doodle's join and the steering block, a first
attempt and up to three retries, the retries skipped after `no_legal_pitch_plan`), rung 2 (the
block, no join; the first rung when the doodle gives no join), rung 3 (v2's standalone phrase, no
block, no lock group); each attempt seeded by the plan's derivation under
`session-seed-plan-v1:jam-phrase-one:rung:<r>`; the deadline three measures after the generation
measure begins; from the cutover (the deadline minus the 1.075 s reserve) a rung 1 or 2 attempt
still running is cancelled, the worker restarts (0.125 s) and rung 3 starts; rung 3 failing or
late ends the Jam. The sweep now reads each doodle: the seven controls by chunk 28's mapping, its
steering block (the drift walking Close, Near, Free over the case and doodle) and its join. The
session starts without phrase 1 at the generation measure's start; phrase 1 is handed over at the
first barline at or after it is ready, phrase 2 requested there (spec D457), phrase 1 sounding one
read-in measure later; every later request carries the block; a Jam has no Vary settings and no
Tension across phrases. Each attempt reports its orderings' time from the diagnostics (spec D434).
One outcome cache per case and doodle replaces the one per density, which kept the heap at about
2 GB.

**Method.** `JAM_MODE=jam JAM_LOCK=off npm run measure:jam`, then `JAM_LOCK=on`: the deadline
sweep's 568 cases crossed with the 13 doodles of the doodle set (7,384 Jams per configuration, 8
phrases each), at 60, 120 and 180 BPM, warm and cold domains, the lock off, on with every change
allowed and on strict. Each attempt is charged its measured `generatePhrase` time plus 100 ms.
Times are `generatePhrase` wall times, the 95th percentile by nearest rank.

**In every one of the 18 configurations**: phrase 1 came from rung 1 in 84.4 % of Jams
(6,234/7,384) and from rung 2 in 15.6 % (1,150, the doodles whose last note gives no join for the
case's instrument); rung 3 made no phrase 1; **no Jam's phrase 1 failed to come**, none needed an
extended wait (every phrase 1 was ready inside the generation measure), and no attempt was cut at
the cutover. **No phrase repeated, no deadline was missed** (0 shortfalls), and **no standalone
attempt went past the reserve**. Rung 1 made 6,249 attempts for 6,234 phrases: 15 retries.

| Configuration              | Attempts: p95 / slowest | Orderings: share, per attempt p95 / slowest | Rung 1: attempts, p95 / slowest, orderings | Rung 2: attempts, p95 / slowest, orderings | Phrases 2–8 standalone: count, slowest charged | Phrase 2 lost its join |
| -------------------------- | ----------------------- | ------------------------------------------- | ------------------------------------------ | ------------------------------------------ | ---------------------------------------------- | ---------------------- |
| 60 BPM, lock off, warm     | 0.012 / 2.979 s         | 3.6 %, 0.001 / 0.005 s                      | 6,249: 0.011 / 0.858 s, 7.3 %              | 1,150: 0.014 / 0.582 s, 5.4 %              | 732, 0.116 s                                   | 93                     |
| 60 BPM, lock off, cold     | 0.027 / 2.979 s         | 3.2 %, 0.001 / 0.010 s                      | 6,249: 0.086 / 0.888 s, 2.8 %              | 1,150: 0.082 / 0.650 s, 1.9 %              | 732, 0.116 s                                   | 93                     |
| 120 BPM, lock off, warm    | 0.012 / 2.979 s         | 3.9 %, 0.001 / 0.005 s                      | 6,249: 0.011 / 0.812 s, 7.2 %              | 1,150: 0.014 / 0.582 s, 5.4 %              | 732, 0.116 s                                   | 93                     |
| 120 BPM, lock off, cold    | 0.027 / 2.979 s         | 3.4 %, 0.001 / 0.008 s                      | 6,249: 0.088 / 0.878 s, 2.6 %              | 1,150: 0.081 / 0.652 s, 2.0 %              | 732, 0.116 s                                   | 93                     |
| 180 BPM, lock off, warm    | 0.012 / 2.979 s         | 4.2 %, 0.001 / 0.006 s                      | 6,249: 0.012 / 0.877 s, 7.2 %              | 1,150: 0.014 / 0.582 s, 5.4 %              | 732, 0.116 s                                   | 93                     |
| 180 BPM, lock off, cold    | 0.027 / 2.979 s         | 3.5 %, 0.001 / 0.016 s                      | 6,249: 0.085 / 0.899 s, 2.7 %              | 1,150: 0.081 / 0.658 s, 2.0 %              | 732, 0.116 s                                   | 93                     |
| 60 BPM, all changes, warm  | 0.011 / 2.943 s         | 1.1 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.719 s, 10.5 %             | 1,150: 0.014 / 0.434 s, 7.7 %              | 742, 0.114 s                                   | 89                     |
| 60 BPM, all changes, cold  | 0.028 / 2.943 s         | 1.5 %, 0.000 / 0.007 s                      | 6,249: 0.082 / 0.747 s, 4.0 %              | 1,150: 0.080 / 0.504 s, 2.9 %              | 742, 0.114 s                                   | 89                     |
| 60 BPM, strict, warm       | 0.011 / 2.699 s         | 0.8 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.770 s, 10.5 %             | 1,150: 0.014 / 0.441 s, 7.8 %              | 753, 0.113 s                                   | 89                     |
| 60 BPM, strict, cold       | 0.028 / 2.699 s         | 1.2 %, 0.000 / 0.048 s                      | 6,249: 0.083 / 0.752 s, 4.0 %              | 1,150: 0.080 / 0.500 s, 3.0 %              | 753, 0.113 s                                   | 89                     |
| 120 BPM, all changes, warm | 0.011 / 2.943 s         | 1.2 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.718 s, 10.6 %             | 1,150: 0.014 / 0.444 s, 7.9 %              | 742, 0.114 s                                   | 89                     |
| 120 BPM, all changes, cold | 0.028 / 2.943 s         | 1.5 %, 0.000 / 0.008 s                      | 6,249: 0.085 / 0.743 s, 3.8 %              | 1,150: 0.079 / 0.534 s, 3.1 %              | 742, 0.114 s                                   | 89                     |
| 120 BPM, strict, warm      | 0.011 / 2.699 s         | 0.9 %, 0.000 / 0.007 s                      | 6,249: 0.011 / 0.713 s, 10.5 %             | 1,150: 0.014 / 0.442 s, 7.9 %              | 753, 0.113 s                                   | 89                     |
| 120 BPM, strict, cold      | 0.028 / 2.699 s         | 1.3 %, 0.000 / 0.194 s                      | 6,249: 0.085 / 0.741 s, 3.9 %              | 1,150: 0.079 / 0.506 s, 2.9 %              | 753, 0.113 s                                   | 89                     |
| 180 BPM, all changes, warm | 0.011 / 2.943 s         | 1.3 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.786 s, 10.5 %             | 1,150: 0.014 / 0.436 s, 7.9 %              | 742, 0.114 s                                   | 89                     |
| 180 BPM, all changes, cold | 0.028 / 2.943 s         | 1.6 %, 0.000 / 0.033 s                      | 6,249: 0.085 / 0.756 s, 3.7 %              | 1,150: 0.079 / 0.506 s, 3.1 %              | 742, 0.114 s                                   | 89                     |
| 180 BPM, strict, warm      | 0.011 / 2.699 s         | 0.9 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.717 s, 10.5 %             | 1,150: 0.014 / 0.440 s, 7.9 %              | 753, 0.113 s                                   | 89                     |
| 180 BPM, strict, cold      | 0.028 / 2.699 s         | 1.3 %, 0.000 / 0.083 s                      | 6,249: 0.084 / 0.735 s, 3.9 %              | 1,150: 0.079 / 0.504 s, 3.0 %              | 753, 0.113 s                                   | 89                     |

- **The cold domain at 180 BPM** meets every deadline: the slowest cold phrase 1 attempt took
  0.899 s (rung 1, lock off), against 2.93 s from the generation measure's start to the cutover.
  Rung 1's carry-in fuel, run for a join from no phrase, keeps that margin: its slowest attempt in
  any configuration is 0.899 s. Nothing goes to the owner under spec D410.
- **The standalone reserve.** Every standalone attempt of phrases 2 to 8, carrying the steering
  block (and the lock where on), was charged at most 0.116 s; rung 3 made no phrase 1, so phrase
  1's standalone attempt is only replayed (below). Nothing goes to `spec-writer`.
- **The slowest attempts** (2.979 s lock off, 2.943 s with every change, 2.699 s strict) are
  carry-in attempts of phrases 2 to 8 that burn their fuel and fail, ISS-015's mechanism; v2's
  ladder absorbs them, and no deadline was missed. Phrase 1's own attempts stay
  under 0.9 s; v3.1's failed attempts reached about 1.9 s.
- **The orderings' cost.** The steering rank and the lock's order take 7–11 % of phrase 1's warm
  attempt time on rung 1 (5–8 % on rung 2; 2–4 % on either with a cold domain), 3–4 % of all attempt time with the lock off, 1–1.6 %
  with it on; per attempt, the 95th percentile is at most 1 ms, the slowest 0.194 s (one cold
  domain, strict lock).
- **The lock** (phrases 2 to 8 classified, 51,688 per configuration): with every change allowed
  65.4 % kept, 33.9 % changed, 0.8 % forced bends, 50.2 % drew a change (the 1 in 2 of spec D450);
  strict, 98.9 % kept and 1.1 % forced bends. **0 census mismatches.**
- **Replays.** Per configuration, up to five phrases of each kind were replayed from their `ifk4.`
  keys through the replay tool's worker path, and every one matched: phrase 1 from rung 1 (5/5),
  from rung 2 (5/5), a later locked phrase (5/5 per lock-on configuration), a later phrase under
  each drift (Close, Near, Free, 5/5 each per lock-off configuration). Rung 3 never made phrase 1,
  so its own attempt (the C11 rung-3 seed, no block, no lock group) was replayed for five Jams per
  configuration instead, 5/5. 420 replays, 0 mismatches.

**ISS-015, known and deferred** (spec D447, D448;
[the issue](../issues/Ref_20261027_join_first_note_pinned_at_window_edge.md)). Phrase 2 lost its
join to v2's standalone rung in 93 of 7,384 Jams with the lock off (89 with it on), the same at
every tempo and domain. The issue's seven cases are all among them, but none loses it in every
Jam: across the sweep's keys, collections, tensions and seeds the pinned window edge only comes up
sometimes. Lock off (lock on, every change, in brackets), out of 189 or 190 Jams: `sparse-calls` on
the E-flat alto 29 (29), on the C MIDI keyboard 16 (16), on the B-flat tenor 6 (5);
`quarter-steps` on the C MIDI keyboard 4 (4) and on the B-flat tenor 2 (2); `eighth-offbeats` on
the B-flat tenor 3 (3); `sixteenth-bursts` on the B-flat tenor 2 (2). The other losses spread over
15 more doodle × instrument pairs, at most 5 each (`stray-notes` on the C MIDI keyboard). Recorded
as the issue names them, not tuned around.

**Against the baseline.** `JAM_LADDER=baseline` (chunk 3's runs: rung 3 only, no doodle read, no
block) at the lock off on the same code, against chunk 3's table above: phrase 1 from rung 3 in
every Jam, no repeat, no shortfall; standalone counts 630, 630, 636 at 60, 120, 180 BPM (637 at
180 in chunk 3's run: one phrase whose carry-in the time rule gave up there and not here, a timing
effect v2 accepts); the slowest standalone attempt 0.539 s warm and 0.743 s cold (charged 0.843 s),
against 0.613 and 0.920 s then. The phrases themselves are compared byte for byte by
`tests/sweep/jam-sweep.spec.ts`, as in chunk 3.

**Against chunk 18's ladder.** Read beside `src/jam/jam-phrase-one.ts` and its attempts module, the
double agrees on the rungs (attempts 0 to 3, 4, 5, the skip after `no_legal_pitch_plan`), the
seeds (the same labels), the deadline (three measures from the end barline) and the reserve (the
cutover at the deadline minus 1.075 s, an attempt ending at the cutover too late, rung 3 alone
after it). No cutover happened in the sweep, so that path is exercised by the double's own tests
only. Wave 5's gate re-runs this measurement on the merged wave through the double; chunk 33 runs
it through the real ladder.

**Wave 5 gate re-run.** Run by Claude on 2026-11-03 on branch `v3.2-w5` at 5d8d865f (every chunk
of wave 5 merged: 34, 14, 17, 18, 29, 31), on the same reference machine (AMD Ryzen 5 PRO 8640HS,
12 threads, 11 GiB RAM, not a VM, Node 22.23.4), one process each, nothing else of the project
running: lock off 20:15–20:40 CET (1,487 s; 1-minute load average 2.3 at the start, as the sweep
suite wound down), lock on 20:40–21:32 (3,083 s; 1.0 at the start, 1.3 at the end; peak resident
memory about 1.6 GB). The figures do not move: in every one of the 18 configurations phrase 1 came
from rung 1 in 84.4 % of Jams (6,234/7,384) and from rung 2 in 15.6 % (1,150); rung 3 made none;
no phrase 1 failed to come, none needed an extended wait, no attempt was cut at the cutover; 0
repeats, 0 shortfalls, and no standalone attempt past the 1.075 s reserve (phrases 2 to 8 charged
at most 0.123 s lock off, 0.114 s every change, 0.113 s strict). At 180 BPM with a cold domain
every deadline was met, the slowest cold phrase 1 attempt 0.805 s (0.768 s lock off); the slowest
phrase 1 attempt anywhere 0.820 s, against 0.899 s in the first run. The slowest attempts overall
(2.875 s lock off, 3.045 s every change, 3.260 s strict) are again attempts of phrases 2 to 8,
as in the first run, wall times that vary from run to run; no deadline was missed. The lock: with
every change allowed 65.4 % kept, 33.9 % changed, 0.8 % forced bends, 50.2 % drew a change;
strict 98.9 % kept, 1.1 % bends; 0 census mismatches. Phrase 2 lost its join in 93 Jams lock off
(89 on). Replays: 420, all matched. Chunk 31's change to `readDoodleControls` (no window context)
moves nothing here, since the double always reads with the wide context.

### M1 through the real ladder, and at 240 BPM (chunk 33, first half)

**Machine and date.** Run by Claude on 2026-11-05 on branch `v3.2-c33-240-bpm` (cut from `v3.2-w7`
at 451fb271: the complete Jam, chunks 24, 25 and 32 merged), on the reference machine: AMD Ryzen 5
PRO 8640HS (6 cores, 12 threads), 11 GiB RAM, not a VM, Node 22.23.4. Lock off 09:22–09:51 CET
(1,735 s), lock on 09:52–10:53 (3,664 s), one process each, nothing else of the project running;
the desktop stayed open (1-minute load average 0.6 and 0.9 at the starts, 1.4 and 1.3 at the ends).

**What changed in the tools.** `tests/sweep/jam-sweep-real-ladder.ts` puts chunk 18's own ladder
(`createJamPhraseOne`, `src/jam/jam-phrase-one.ts`) behind the sweep's `PhraseOneLadder`, beside
chunk 29's double (spec D453), selected by `JAM_LADDER=real`. It drives the real state machine on
the generation measure's clock over a stub of the capture (the doodle is already quantized; it
ends by length at 0, phrase 1 shown at the first barline at or after it is ready): each attempt the
ladder asks for is requested and generated at once on the one generator, charged as the double
charges it; the ladder's own decision (the cutover, the deadline) is taken first when it falls at
or before the attempt's end, a rung 3 asked there cutting the running attempt (the worker
restarting, 0.125 s); otherwise the result reaches the ladder at the attempt's end, a phrase with
its fit check. Seeds come from the session seed plan, request ids from a counter.
`tests/sweep/jam-sweep-real-ladder.spec.ts` checks, on a scripted generator at 120 and 240 BPM,
that the real ladder and the double make the same attempts (rung, index, seed, start, charge, cut,
failure) and the same phrase 1, from intents equal apart from the request id, in every path the
sweep never reaches: retries, the skip after `no_legal_pitch_plan`, a cut at the cutover (an
attempt ending exactly there included), rung 3 failing or late.

**Method.** `JAM_MODE=jam JAM_LOCK=off JAM_LADDER=real JAM_TEMPOS=60,120,180,240 npm run
measure:jam`, then `JAM_LOCK=on`: the deadline sweep's 568 cases crossed with the 13 doodles (7,384
Jams per configuration, 8 phrases each), warm and cold domains, the lock off, on with every change
allowed and on strict; 24 configurations. Each attempt is charged its measured `generatePhrase`
time plus 100 ms. Times are `generatePhrase` wall times, the 95th percentile by nearest rank. At
240 BPM a measure lasts 1 s: phrase 1's deadline falls 3 s after the generation measure begins,
its cutover at 1.925 s; phrase 1 ready after 1 s extends the wait by a measure.

| Configuration              | Attempts: p95 / slowest | Orderings: share, per attempt p95 / slowest | Rung 1: attempts, p95 / slowest, orderings | Rung 2: attempts, p95 / slowest, orderings | Phrases 2–8 standalone: count, slowest charged | Phrase 2 lost its join |
| -------------------------- | ----------------------- | ------------------------------------------- | ------------------------------------------ | ------------------------------------------ | ---------------------------------------------- | ---------------------- |
| 60 BPM, lock off, warm     | 0.011 / 2.693 s         | 3.4 %, 0.001 / 0.005 s                      | 6,249: 0.011 / 0.793 s, 7.3 %              | 1,150: 0.013 / 0.574 s, 5.3 %              | 732, 0.118 s                                   | 93                     |
| 60 BPM, lock off, cold     | 0.026 / 2.693 s         | 3.0 %, 0.001 / 0.008 s                      | 6,249: 0.080 / 0.865 s, 2.7 %              | 1,150: 0.078 / 0.638 s, 1.9 %              | 732, 0.118 s                                   | 93                     |
| 120 BPM, lock off, warm    | 0.011 / 2.690 s         | 3.7 %, 0.001 / 0.004 s                      | 6,249: 0.011 / 0.712 s, 7.2 %              | 1,150: 0.013 / 0.578 s, 5.3 %              | 732, 0.118 s                                   | 93                     |
| 120 BPM, lock off, cold    | 0.027 / 2.690 s         | 3.2 %, 0.001 / 0.105 s                      | 6,249: 0.080 / 0.739 s, 2.6 %              | 1,150: 0.077 / 0.640 s, 2.0 %              | 732, 0.118 s                                   | 93                     |
| 180 BPM, lock off, warm    | 0.011 / 2.690 s         | 3.9 %, 0.001 / 0.004 s                      | 6,249: 0.011 / 0.713 s, 7.2 %              | 1,150: 0.013 / 0.575 s, 5.3 %              | 732, 0.118 s                                   | 93                     |
| 180 BPM, lock off, cold    | 0.027 / 2.690 s         | 3.3 %, 0.001 / 0.008 s                      | 6,249: 0.081 / 0.737 s, 2.6 %              | 1,150: 0.077 / 0.635 s, 2.0 %              | 732, 0.118 s                                   | 93                     |
| 240 BPM, lock off, warm    | 0.011 / 2.601 s         | 4.3 %, 0.001 / 0.004 s                      | 6,249: 0.011 / 0.730 s, 7.2 %              | 1,150: 0.013 / 0.571 s, 5.4 %              | 733, 0.118 s                                   | 93                     |
| 240 BPM, lock off, cold    | 0.026 / 2.601 s         | 3.6 %, 0.001 / 0.027 s                      | 6,249: 0.083 / 0.739 s, 2.6 %              | 1,150: 0.077 / 0.643 s, 1.9 %              | 733, 0.118 s                                   | 93                     |
| 60 BPM, all changes, warm  | 0.011 / 2.768 s         | 1.1 %, 0.000 / 0.010 s                      | 6,249: 0.012 / 0.723 s, 10.5 %             | 1,150: 0.014 / 0.436 s, 7.3 %              | 742, 0.117 s                                   | 89                     |
| 60 BPM, all changes, cold  | 0.029 / 2.768 s         | 1.4 %, 0.000 / 0.055 s                      | 6,249: 0.084 / 0.753 s, 3.9 %              | 1,150: 0.081 / 0.510 s, 2.8 %              | 742, 0.117 s                                   | 89                     |
| 60 BPM, strict, warm       | 0.011 / 2.783 s         | 0.8 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.808 s, 10.4 %             | 1,150: 0.014 / 0.439 s, 7.7 %              | 753, 0.112 s                                   | 89                     |
| 60 BPM, strict, cold       | 0.029 / 2.783 s         | 1.2 %, 0.000 / 0.009 s                      | 6,249: 0.085 / 0.768 s, 4.0 %              | 1,150: 0.080 / 0.507 s, 2.9 %              | 753, 0.112 s                                   | 89                     |
| 120 BPM, all changes, warm | 0.011 / 2.768 s         | 1.2 %, 0.000 / 0.010 s                      | 6,249: 0.012 / 0.742 s, 10.5 %             | 1,150: 0.014 / 0.434 s, 7.7 %              | 742, 0.117 s                                   | 89                     |
| 120 BPM, all changes, cold | 0.029 / 2.768 s         | 1.5 %, 0.000 / 0.069 s                      | 6,249: 0.089 / 0.777 s, 3.8 %              | 1,150: 0.080 / 0.504 s, 3.1 %              | 742, 0.117 s                                   | 89                     |
| 120 BPM, strict, warm      | 0.011 / 2.687 s         | 0.9 %, 0.000 / 0.007 s                      | 6,249: 0.011 / 0.748 s, 10.4 %             | 1,150: 0.014 / 0.435 s, 7.8 %              | 753, 0.112 s                                   | 89                     |
| 120 BPM, strict, cold      | 0.029 / 2.687 s         | 1.3 %, 0.000 / 0.010 s                      | 6,249: 0.090 / 0.883 s, 3.9 %              | 1,150: 0.080 / 0.516 s, 3.0 %              | 753, 0.112 s                                   | 89                     |
| 180 BPM, all changes, warm | 0.011 / 2.768 s         | 1.3 %, 0.000 / 0.010 s                      | 6,249: 0.012 / 0.719 s, 10.4 %             | 1,150: 0.014 / 0.434 s, 7.7 %              | 742, 0.117 s                                   | 89                     |
| 180 BPM, all changes, cold | 0.028 / 2.768 s         | 1.6 %, 0.000 / 0.087 s                      | 6,249: 0.087 / 0.760 s, 3.9 %              | 1,150: 0.080 / 0.508 s, 2.9 %              | 742, 0.117 s                                   | 89                     |
| 180 BPM, strict, warm      | 0.011 / 2.687 s         | 0.9 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.780 s, 10.4 %             | 1,150: 0.014 / 0.440 s, 7.7 %              | 753, 0.112 s                                   | 89                     |
| 180 BPM, strict, cold      | 0.028 / 2.687 s         | 1.4 %, 0.000 / 0.050 s                      | 6,249: 0.099 / 0.766 s, 3.9 %              | 1,150: 0.080 / 0.502 s, 3.0 %              | 753, 0.112 s                                   | 89                     |
| 240 BPM, all changes, warm | 0.011 / 2.768 s         | 1.4 %, 0.000 / 0.010 s                      | 6,249: 0.012 / 0.823 s, 10.3 %             | 1,150: 0.014 / 0.434 s, 7.8 %              | 742, 0.117 s                                   | 89                     |
| 240 BPM, all changes, cold | 0.028 / 2.768 s         | 1.7 %, 0.000 / 0.043 s                      | 6,249: 0.089 / 0.753 s, 3.9 %              | 1,150: 0.080 / 0.532 s, 3.0 %              | 742, 0.117 s                                   | 89                     |
| 240 BPM, strict, warm      | 0.011 / 2.667 s         | 1.0 %, 0.000 / 0.007 s                      | 6,249: 0.012 / 0.726 s, 10.4 %             | 1,150: 0.014 / 0.441 s, 7.7 %              | 753, 0.112 s                                   | 89                     |
| 240 BPM, strict, cold      | 0.028 / 2.667 s         | 1.4 %, 0.000 / 0.063 s                      | 6,249: 0.093 / 0.754 s, 3.9 %              | 1,150: 0.080 / 0.503 s, 2.9 %              | 753, 0.112 s                                   | 89                     |

**Through the real ladder at 60, 120 and 180 BPM**, against chunk 29's double (its first run and
wave 5's re-run, above): every count is the same in all 18 configurations. Phrase 1 came from rung
1 in 84.4 % of Jams (6,234/7,384) and from rung 2 in 15.6 % (1,150); rung 3 made none; no phrase 1
failed to come, none needed an extended wait, no attempt was cut at the cutover; rung 1 made 6,249
attempts (15 retries); 0 repeats, 0 shortfalls; phrases 2 to 8 went standalone 732, 742 and 753
times (lock off, every change, strict), charged at most 0.118 s, none past the 1.075 s reserve;
phrase 2 lost its join in 93 Jams lock off, 89 on. The lock: with every change allowed 65.4 % kept,
33.9 % changed, 389 forced bends; strict 98.9 % kept, 546 bends; 0 census mismatches. Only wall
times differ, within the noise between the double's two runs: the slowest phrase 1 attempt
0.883 s (rung 1, 120 BPM, strict, cold), against 0.899 s and 0.820 s; the slowest attempt overall
2.69–2.78 s, against 2.70–2.98 s and 2.88–3.26 s, attempts of phrases 2 to 8 as before.
**Nothing goes to `spec-writer`.**

**At 240 BPM** (the last six rows), on the complete Jam:

- **Phrase 1 holds.** The same rung shares as at the slower tempos (84.4 % rung 1, 15.6 % rung 2,
  none from rung 3), no phrase 1 failed to come, no attempt was cut at the cutover, in every
  configuration, warm or cold, lock off or on. The slowest phrase 1 attempt took 0.823 s (rung 1,
  every change, warm; charged 0.923 s), 0.754 s with a cold domain, against 1.925 s to the cutover:
  about 1.0 s to spare, where 180 BPM leaves about 2.0 s. The generator is tempo-free (C5.17), so the attempt
  times are those of the slower tempos; only the budget shrinks.
- **One extended wait** in 7,384 Jams, in one configuration (every change, warm): a phrase 1 ready
  after the 1 s generation measure, shown one measure (1 s) later. The same Jam with a cold domain
  had none, so it is a wall-time effect, not a property of the doodle; C5.7 allows it. At 180 BPM
  the generation measure lasts 1.33 s and no Jam needed one.
- **Phrases 2 to 8 hold.** 0 repeats, 0 shortfalls; every standalone attempt charged at most
  0.118 s, none past the reserve. Lock off, one phrase more went standalone (733 against 732), the only count
  that moves with the tempo: most likely a carry-in the time rule gave up at the tighter deadline,
  a timing effect v2 accepts (as at 180 BPM in chunk 3's run). The lock's census and phrase 2's lost joins are the same as at the
  slower tempos.
- **Replays**: 560 over the 24 configurations (30 per lock-off configuration, 20 per lock-on one),
  0 mismatches.
- **Not measured here**: the browser (the reserve's basis, a standalone attempt in Chromium, peaked
  at 618.6 ms; a slower worker leaves less of the 1.0 s), slower machines and phones (more rung 3
  phrases and extended waits, never a missing phrase 1 while rung 3 fits its reserve), and the
  capture itself at 240 BPM: a sixteenth note lasts 62.5 ms there, a quarter note 0.25 s, so the
  doodle's quantizing and its end rule meet a beat a player hardly holds steady over a click. Those
  are the hand checks' (item 31), on the owner's ruling.

The owner rules at gate J240 whether Jam's tempo control widens to 240 BPM.

## Seventh chords

Measurement M1 of the [v3.3 build plan](../specs/versions/v3/build-plan-v3.3.md#m1--the-seventh-share):
at each Seventh chords level, the share of harmony events in their seventh form and the share of
phrases that fell back to triads, per mode (Major, Minor and the seven modes). A **harmony event**
is one span of one chord, a chord held across a barline counting once; a **fallback** is a phrase
whose winning plan is the triads-only variant of a plan that had at least one seventh drawn (spec
D281). The share constants of the level's draw carry a comment pointing here.

### Off baseline (v3.3 chunk 4)

**Method.** `npm run measure:sevenths` runs `tests/sweep/seventh-census.measure.ts`: one standalone
phrase for each of the deadline sweep's 568 cases (every supported rhythm setting with seeds 7 and 13) in each of the nine modes, at 120 BPM, with the Neutral and then the Jazz defaults, at each
level measured; 10,224 phrases per level. The census (`tests/sweep/seventh-census.ts`) reads each
event's form from the winning plan (`HarmonyEvent.seventh`), and the plan's draw to tell a fallback;
it counts phrases generated, not attempts. Chunk 4 measured Off only, before the generator read the
level and the session carried it; every level is measurable since
[chunk 18](#first-run-at-every-level-v33-chunk-18).

**Machine and date.** Run by Claude on 2026-11-12, 10:29–10:31 CET (107 s), on branch
`v3.3-c4-measurement-tools` cut from `v3.3-w2` at 9871e5f1 (wave 1 merged: the level is in the
request and the harmony model, read by nothing yet), on the reference machine: AMD Ryzen 5 PRO
8640HS (12 threads), 11 GiB RAM, not a VM, Node 22.23.4. The shares do not depend on the load.

**Off: zero, the baseline.** 10,217 phrases generated of 10,224 (7 `search_limit_exceeded`: Neutral
1, Jazz 6, the [figure census's v3.0 baseline](#embellishment-figures) phrase for phrase), 28,715
harmony events, **0 in seventh form and 0 fallbacks** in every mode and both profiles:

| Mode       | Phrases | Harmony events | Seventh form | Fallbacks |
| ---------- | ------- | -------------- | ------------ | --------- |
| Major      | 1,133   | 3,273          | 0            | 0         |
| Minor      | 1,136   | 3,288          | 0            | 0         |
| Ionian     | 1,135   | 3,131          | 0            | 0         |
| Dorian     | 1,135   | 3,163          | 0            | 0         |
| Phrygian   | 1,135   | 3,167          | 0            | 0         |
| Lydian     | 1,136   | 3,142          | 0            | 0         |
| Mixolydian | 1,136   | 3,194          | 0            | 0         |
| Aeolian    | 1,136   | 3,188          | 0            | 0         |
| Locrian    | 1,135   | 3,169          | 0            | 0         |
| All modes  | 10,217  | 28,715         | 0            | 0         |

Every generated plan was a serialized plan the census accepts (its events tile the phrase, no held
chord split in two). These Off figures are over the case's seeds (7 and 13); chunk 18 gives each
phrase a seed of its own, so its Off row counts other phrases (the same zero).

### First run at every level (v3.3 chunk 18)

**Method.** As the Off baseline, at the four levels, with one change (spec D533): each phrase takes
a seed of its own instead of its case's seed, `censusSeed` in `tests/sweep/seventh-census-sweep.ts`
(1 + (case index × 9 + mode index) × 2 + profile index, so seeds 1 to 10,224), the same seed for
the same case, mode and profile at the four levels, and no two phrases of one level sharing one.
The draw reads only the seed and each event's start, so the cases' two seeds (7 and 13) gave it
16 draw bytes to read; a seed per phrase gives it a representative sample. The census now also
counts the events whose draw gave them their seventh form first (the **drawn share**), and replays
a sample of its phrases from their `ifk5.` keys. Command:
`SEVENTHS_LEVELS=all SEVENTHS_OUT=<file.json> npm run measure:sevenths`.

**Machine and date.** Run by Claude on 2026-11-13, 18:45–18:50 CET (306 s), on branch
`v3.3-c18-first-measurements` cut from `v3.3-w4` at fcce0134 (chunks 12, 15 and 16 merged; wave 4's
chunks 13, 14 and 17 in), on the reference machine: AMD Ryzen 5 PRO 8640HS (12 threads), 11 GiB
RAM, not a VM, Node 22.23.4, 1-minute load average 1.1 at the start (the desktop open). The shares
do not depend on the machine or the load.

**Over the sweep** (10,224 phrases per level, Neutral and Jazz):

| Level            | Phrases generated | Harmony events | Seventh form     | Drawn  | Fallbacks |
| ---------------- | ----------------- | -------------- | ---------------- | ------ | --------- |
| Off              | 10,216            | 28,685         | 0 (0 %)          | 0 %    | 0         |
| Sometimes        | 10,218            | 28,690         | 7,245 (25.3 %)   | 25.3 % | 0         |
| Favored          | 10,218            | 28,691         | 14,418 (50.3 %)  | 50.3 % | 0         |
| Strongly favored | 10,215            | 28,682         | 28,682 (100.0 %) | 100 %  | 0         |

The phrases not generated are all `search_limit_exceeded` (Off 8, Sometimes 6, Favored 6, Strongly
favored 9). By profile the shares are within 0.3 points of each other (Sometimes: Neutral 25.2 %,
Jazz 25.3 %; Favored: 50.1 %, 50.4 %). Seventh-form events by quality at Strongly favored: minor
seventh 12,060, major seventh 8,285, half-diminished 4,860, dominant 3,477.

**Per mode**, the share of harmony events in their seventh form (the drawn share is the same figure
in every row, and the fallback share is 0 in every row):

| Mode       | Off | Sometimes | Favored | Strongly favored |
| ---------- | --- | --------- | ------- | ---------------- |
| Major      | 0   | 24.3 %    | 49.5 %  | 100 %            |
| Minor      | 0   | 24.9 %    | 50.1 %  | 100 %            |
| Ionian     | 0   | 26.2 %    | 50.9 %  | 100 %            |
| Dorian     | 0   | 25.0 %    | 49.8 %  | 100 %            |
| Phrygian   | 0   | 25.2 %    | 50.2 %  | 100 %            |
| Lydian     | 0   | 25.3 %    | 50.0 %  | 100 %            |
| Mixolydian | 0   | 25.8 %    | 50.5 %  | 100 %            |
| Aeolian    | 0   | 25.8 %    | 51.3 %  | 100 %            |
| Locrian    | 0   | 24.6 %    | 50.1 %  | 100 %            |

**Reading.** No phrase fell back to triads at any level, in any mode (the fallback share is a
measured zero): every phrase kept every seventh its draw gave it, so the seventh share equals the
drawn share. The drawn share is 64/256 and 128/256 within 0.4 points (the runner's check: within
0.02). The share never falls a step up, in every mode. **Strongly favored gives 100 % of harmony
events in their seventh form, above the 3 in 4 of spec D281**, with the shares as they stand
(`SOMETIMES_SEVENTH_SHARE` 64, `FAVORED_SEVENTH_SHARE` 128). Replays: 5 phrases at each level and
5 phrases above Off whose plan stayed triads with no seventh drawn, replayed from their `ifk5.`
keys, all 25 matched; no fallback to replay.

## Seventh chords: the cost guard

Measurement M2 of the [v3.3 build plan](../specs/versions/v3/build-plan-v3.3.md#m2--the-cost-guard)
(master spec D10): whether seventh chords slow the generator or make it fail, the search allowance
unchanged. Three runners carry the level as a dimension: the cost runner (`npm run measure:cost`,
`COST_SETTINGS=sevenths`: D10's settings, Strongly favored with Speed drill first, then Off,
Sometimes, Favored and Strongly favored with the Neutral and Jazz defaults, then Strongly favored
with Bebop), the Jam sweep (`npm run measure:jam`, `JAM_LEVELS`) for a fresh Jam's phrase 1 at
180 BPM, and the lock census (`npm run measure:lock`, `LOCK_LEVELS`) for locked bars. Each prints
the level in its labels; the cost runner also prints, per setting, the share of the distinct
intents' harmony events in their seventh form and of phrases fallen back to triads, and per tempo
the phrases 2 to 6 by production and the failed joins by cause (spec D531). Every level is
measurable, a fresh Jam's phrase 1 through the Jam sweep's double of the ladder or its real ladder
alike: both build it at the case's level (the real ladder carries Jam's level since chunk 23).

### Off baseline (v3.3 chunk 4)

**Machine and date.** Run by Claude on 2026-11-12 on branch `v3.3-c4-measurement-tools` at the
same commit and on the same machine as the [census](#off-baseline-v33-chunk-4), one run at a time,
nothing else of the project running (the desktop stayed open: 1-minute load average named per
run). These are a baseline for comparison on the same machine; the owner runs the deciding runs.

**The cost runner.** `COST_SETTINGS=sevenths npm run measure:cost`, 10:31–10:34 CET (159 s; load
average 3.2 at the start, 2.1 at the end): the two settings measurable today, Neutral and Jazz at
Off, against [v3.1's final run](#final-run-at-the-release-gate-v31-chunk-21) (v3.2 left the cost
runner's figures there: with no lock and no steering block it generates v3.1's phrases).

| Figure                                   | Neutral at Off               | Jazz at Off                  | v3.1 final run (Neutral / Jazz) |
| ---------------------------------------- | ---------------------------- | ---------------------------- | ------------------------------- |
| Phrases 2 to 6 generated, 60 and 120 BPM | 100.0 % (2,840 / 2,840)      | 99.96 % (2,839 / 2,840)      | the same                        |
| Phrases 2 to 6 generated, 240 BPM        | 100.0 % (2,840 / 2,840)      | 100.0 % (2,840 / 2,840)      | the same                        |
| Attempts succeeded, 60 and 120 / 240 BPM | 3,408 / 3,448; 3,408 / 3,439 | 3,407 / 3,452; 3,408 / 3,442 | the same                        |
| Distinct intents (failed)                | 7,440 (69)                   | 7,450 (77)                   | the same                        |
| Harmony events in seventh form           | 0 of 20,669                  | 0 of 20,684                  | —                               |
| Phrases fallen back to triads            | 0 of 7,371                   | 0 of 7,373                   | —                               |
| Slowest generation, distinct intents     | 1.701 s (a failure)          | 1.153 s (a failure)          | 1.702 s / 1.110 s               |
| 95th percentile, distinct intents        | 0.026 s                      | 0.021 s                      | 0.022 s / 0.021 s               |
| Slowest success                          | 0.659 s                      | 0.629 s                      | 0.463 s / 0.750 s               |
| Fallback at 240 BPM, phrases 2 to 6      | 21.2 % (602 / 2,840)         | 21.0 % (596 / 2,840)         | the same                        |
| Fallback at 240 BPM, phrases 3 to 6      | 1.5 % (34 / 2,272)           | 1.2 % (28 / 2,272)           | the same                        |
| Missed deadlines (60 / 120 / 240 BPM)    | 0 / 0 / 0                    | 1 / 1 / 0                    | the same                        |

Every count equals v3.1's final run, failures by code and by Tension value included (Jazz's missed
deadline at 60 and 120 BPM is still case #542's phrase 5); only the wall times differ, within the
noise of a desktop under some load. No setting at Off holds a seventh chord or a fallback.

**A fresh Jam's phrase 1 at 180 BPM.** `JAM_MODE=jam JAM_LOCK=off JAM_LADDER=real JAM_TEMPOS=180
npm run measure:jam`, 10:34–10:48 CET (852 s; load average 1.8 at the start, 1.6 at the end): the
568 cases crossed with the 13 doodles (7,384 Jams per configuration), phrase 1 through the real
ladder, warm and cold, at Off, against
[chunk 33's 180 BPM rows](#m1-through-the-real-ladder-and-at-240-bpm-chunk-33-first-half):

| Figure, warm (cold)                         | Off, this run                           | v3.2 chunk 33                     |
| ------------------------------------------- | --------------------------------------- | --------------------------------- |
| Phrase 1 ready by its deadline              | 100 % (7,384 / 7,384), no extended wait | the same                          |
| Phrase 1 by rung: 1 / 2 / 3                 | 84.4 % (6,234) / 15.6 % (1,150) / 0     | the same                          |
| Phrase 1 attempts: rung 1 / rung 2          | 6,249 / 1,150                           | the same                          |
| Slowest phrase 1 attempt, rung 1            | 0.853 s (0.853 s)                       | 0.713 s (0.737 s)                 |
| Phrases 2 to 8 standalone, slowest charged  | 732, 0.121 s                            | 732, 0.118 s                      |
| Phrase 2 lost its join; repeats; shortfalls | 93; 0; 0                                | the same                          |
| Attempts: p95 / slowest                     | 0.012 / 2.986 s (0.027 / 2.986 s)       | 0.011 / 2.690 s (0.027 / 2.690 s) |
| Replays from `ifk4.` keys                   | 30 per configuration, all matched       | the same                          |

Every count equals chunk 33's; only wall times moved (the slowest attempts by up to 0.3 s, a desktop
under some load), none past the 1.075 s standalone reserve.

**Locked bars.** `npm run measure:lock` (the sweep cases), 10:48–10:56 CET (492 s; the census
charges every attempt the flat modelled cost, so the load moves no figure): 7,952 eight-phrase
sessions with the lock on at Off, all completed, 381 distinct locked rhythms, 0 census mismatches,
and every sampled phrase replayed from its `ifk4.` key matched (kept, changed, bend 5 of 5 each).
Against [v3.2 chunk 34's sweep-cases table](#m2-the-lock-census-with-the-lock), Tension across
phrases on (off in brackets):

| Allowed list         | Kept, this run | Changed       | Forced bends | Bends one allowed change away | v3.2 chunk 34 |
| -------------------- | -------------- | ------------- | ------------ | ----------------------------- | ------------- |
| None (strict)        | 97.5 % (99.5)  | —             | 2.5 % (0.5)  | —                             | the same      |
| Move a note start    | 78.9 % (82.2)  | 19.2 % (17.3) | 1.8 % (0.5)  | 24 (0)                        | the same      |
| Move a rest          | 91.0 % (93.5)  | 6.6 % (6.1)   | 2.4 % (0.4)  | 1 (0)                         | the same      |
| Split a note         | 87.8 % (90.4)  | 9.9 % (9.2)   | 2.4 % (0.4)  | 3 (1)                         | the same      |
| Merge two notes      | 94.4 % (96.9)  | 3.1 % (2.6)   | 2.5 % (0.5)  | 0 (0)                         | the same      |
| Add or remove a rest | 94.8 % (97.0)  | 2.7 % (2.4)   | 2.5 % (0.5)  | 0 (0)                         | the same      |
| All five             | 64.9 % (69.6)  | 33.5 % (30.2) | 1.6 % (0.3)  | 28 (1)                        | the same      |

The draw shares are v3.2's too (49.3–49.4 % normal, 75.5–75.6 % tenser with Tension across
phrases on; 50.0–50.1 % off). **At Off the three runners give v3.2's figures**, which is what the
baseline must show (master spec D10): every count equal, only wall times moving. The levels above
Off are measured by chunk 18, the deciding runs on the reference machine by the owner.

### First run at every level (v3.3 chunk 18)

**Machine and date.** Run by Claude on 2026-11-13 on branch `v3.3-c18-first-measurements` (cut from
`v3.3-w4` at fcce0134, with chunk 18's tooling), on the reference machine (AMD Ryzen 5 PRO 8640HS,
12 threads, 11 GiB RAM, not a VM, Node 22.23.4), one run at a time, nothing else of the project
running; the desktop stayed open (a browser and a game client idle), so the 1-minute load average
is named per run. Counts and shares do not depend on the machine; the wall times do, and are for
the owner to confirm with the same commands (below). The cost runner was run twice (18:51–19:05
and 20:29–20:44, the second with the standalone-attempt times): every count was the same in both;
the times below are the second run's.

**The cost runner.** `COST_SETTINGS=sevenths COST_OUT=<file.json> npm run measure:cost`, 20:29–20:44
CET (875 s; load average 0.9 at the start, 2.5 at the end): D10's ten settings on the 568 cases at
60, 120 and 240 BPM, the cases' seeds 7 and 13 (spec D533). Phrases 2 to 6 generated are per tempo
of 2,840; "standalone at 240" is the fallback without the join, phrases 2 to 6 (3 to 6).

| Setting                  | Generated, 60 / 120 / 240 | Standalone at 240 BPM | Distinct intents (failed) | Seventh form | Slowest standalone attempt | Slowest attempt (a failed join) / p95 |
| ------------------------ | ------------------------- | --------------------- | ------------------------- | ------------ | -------------------------- | ------------------------------------- |
| Speed drill at Strongly  | 2,840 / 2,840 / 2,840     | 582 (14)              | 7,220 (0)                 | 100 %        | 0.316 s                    | 0.316 s (a success) / 0.030 s         |
| Neutral at Off           | 2,840 / 2,840 / 2,840     | 602 (34)              | 7,440 (69)                | 0            | 0.640 s                    | 2.047 s / 0.022 s                     |
| Jazz at Off              | 2,839 / 2,839 / 2,840     | 596 (28)              | 7,450 (77)                | 0            | 0.662 s                    | 1.127 s / 0.021 s                     |
| Neutral at Sometimes     | 2,840 / 2,840 / 2,840     | 600 (32)              | 7,445 (75)                | 24.5 %       | 0.617 s                    | 3.588 s / 0.019 s                     |
| Jazz at Sometimes        | 2,840 / 2,840 / 2,840     | 596 (28)              | 7,450 (76)                | 24.6 %       | 0.630 s                    | 1.781 s / 0.021 s                     |
| Neutral at Favored       | 2,840 / 2,840 / 2,840     | 602 (34)              | 7,445 (74)                | 47.0 %       | 0.655 s                    | 3.230 s / 0.019 s                     |
| Jazz at Favored          | 2,839 / 2,839 / 2,839     | 593 (25)              | 7,451 (85)                | 47.1 %       | 0.667 s                    | 1.363 s / 0.022 s                     |
| Neutral at Strongly      | 2,840 / 2,840 / 2,840     | 590 (22)              | 7,431 (65)                | 100 %        | 0.414 s                    | 3.436 s / 0.020 s                     |
| Jazz at Strongly         | 2,840 / 2,840 / 2,840     | 588 (20)              | 7,431 (58)                | 100 %        | 0.624 s                    | 0.999 s / 0.023 s                     |
| Bebop at Strongly, Major | 2,840 / 2,840 / 2,840     | 583 (15)              | 6,993 (105)               | 100 %        | 0.028 s                    | 0.218 s (a success) / 0.008 s         |

"Strongly" is Strongly favored. Off's rows equal [chunk 4's baseline](#off-baseline-v33-chunk-4-1)
count for count. No setting fell back to triads (0 fallbacks in every row). The only missed
deadlines are Jazz's: one at 60 and one at 120 BPM at Off (chunk 4's case #542 phrase 5), and at
Favored one at each tempo (one phrase in 2,840, 0.04 points). Speed drill and Bebop at Strongly favored match v3.1's figures for the same
presets at Off ([final run](#final-run-at-the-release-gate-v31-chunk-21): 20.5 % at 240 BPM, every
phrase generated). The failed intents are `no_legal_pitch_plan` and `search_limit_exceeded`, as at
Off, except **Bebop at Strongly favored: 105 `result_validation_failed`**, all joined attempts: the
search ends a joined phrase with a chromatic enclosure onto the final chord's seventh, which the
validator reads as a tense note, not a chord tone, and refuses the phrase
(ISS-019, resolved in e8441a11 by chunk 5's second addendum; Sometimes 30
and Favored 68 with Bebop, 0 at Off). The ladder's next rung generates the phrase: none is lost.
The slowest attempts are failed joins searching their whole allowance (Neutral 3.6 s above Off
against 2.0 s at Off); no attempt generated on its own came near the 1.075 s reserve.

**Join loss by cause** (spec D531), phrases 2 to 6 by production at 60 BPM (240 BPM in brackets;
120 BPM as 60 but for one or two attempts), with the failed joins:

| Setting               | By the join   | After no legal pitch plan | Carry-in unusable | After three retries | After a cutover cancel | Failed joins (owing a recovery; D530) |
| --------------------- | ------------- | ------------------------- | ----------------- | ------------------- | ---------------------- | ------------------------------------- |
| Neutral at Off        | 2,804 (2,238) | 21 (21)                   | 13 (12)           | 2 (0)               | 0 (1)                  | 40 (31); 0; 0                         |
| Neutral at Sometimes  | 2,805 (2,240) | 19 (17)                   | 14 (14)           | 1 (0)               | 1 (1)                  | 45 (30); 0; 0                         |
| Neutral at Favored    | 2,807 (2,238) | 17 (17)                   | 13 (15)           | 2 (0)               | 1 (2)                  | 43 (31); 0; 0                         |
| Neutral at Strongly   | 2,812 (2,250) | 11 (6)                    | 14 (13)           | 2 (0)               | 1 (3)                  | 41 (26); 0; 0                         |
| Jazz at Off           | 2,808 (2,244) | 19 (17)                   | 11 (10)           | 1 (0)               | 0 (1)                  | 44 (34); 0; 0                         |
| Jazz at Sometimes     | 2,810 (2,244) | 17 (13)                   | 12 (12)           | 1 (0)               | 0 (3)                  | 36 (41); 0; 0                         |
| Jazz at Favored       | 2,813 (2,246) | 12 (9)                    | 12 (14)           | 2 (0)               | 0 (2)                  | 50 (44); 0; 0                         |
| Jazz at Strongly      | 2,816 (2,252) | 9 (6)                     | 14 (13)           | 1 (0)               | 0 (1)                  | 31 (27); 0; 0                         |
| Speed drill, Strongly | 2,826 (2,258) | 0 (0)                     | 14 (14)           | 0 (0)               | 0 (0)                  | 0 (0); 0; 0                           |
| Bebop, Strongly       | 2,825 (2,257) | 0 (0)                     | 15 (15)           | 0 (0)               | 0 (0)                  | 56 (49); 1 (0); 0                     |

At 240 BPM 568 more phrases are standalone by request (phrase 2, inside the reserve), as at Off; no
phrase was produced after a failure past the cutover. Seventh chords lose no joins: each step up
keeps as many phrases on the join or more (the joins lost after no legal pitch plan fall from 21
to 11 with Neutral). **The D530 count is 0** at every level and tempo: no failed join owed a
recovery that only the tonic chord's seventh could repay. It is 0 by construction: a carry-in may
owe a recovery only when a tonic-triad tone lies 1 to 4 semitones back inside the window
(`owedRecoveryCanSettle`), and the first chord is the tonic chord; only one failed join in the
whole run owed a recovery at all (Bebop, 60 and 120 BPM). The joins section's "Known limit" note in
`docs/music/pitch-planner-validation.md` needs no addition.

**A fresh Jam's phrase 1 at 180 BPM.** `JAM_MODE=jam JAM_LOCK=off JAM_LADDER=double JAM_TEMPOS=180
JAM_LEVELS=all JAM_OUT=<file.json> npm run measure:jam`, 19:05–20:01 CET (3,377 s; load average 1.8
at the start, 1.6 at the end): the 568 cases crossed with the 13 doodles (7,384 Jams per
configuration), phrase 1 through the double of Jam's ladder at every level (the real ladder builds
phrase 1 at Off until chunk 23; D531), warm and cold (the same counts):

| Figure                                  | Off               | Sometimes         | Favored           | Strongly favored  |
| --------------------------------------- | ----------------- | ----------------- | ----------------- | ----------------- |
| Phrase 1 ready by its deadline          | 100 % (7,384)     | 99.96 % (7,381)   | 99.96 % (7,381)   | 100 % (7,384)     |
| Phrase 1 by rung: 1 / 2 / 3             | 6,234 / 1,150 / 0 | 6,237 / 1,147 / 0 | 6,239 / 1,145 / 0 | 6,245 / 1,139 / 0 |
| Slowest phrase 1 attempt, rung 1 (warm) | 0.755 s           | 1.562 s           | 1.469 s           | 0.066 s           |
| Phrases 2 to 8 standalone; over reserve | 732; 0            | 718; 0            | 598; 0            | 275; 0            |
| Phrase 2 lost its join                  | 93                | 72                | 54                | 29                |
| Repeats; shortfalls                     | 0; 0              | 0; 0              | 0; 0              | 0; 0              |
| Replays from `ifk5.` keys               | 30 of 30 matched  | 30 of 30 matched  | 30 of 30 matched  | 30 of 30 matched  |

At Sometimes and Favored three Jams of 7,384 waited past phrase 1's deadline (an extended wait,
0.04 points, inside the 2-point acceptance); none at Off or Strongly favored. No standalone attempt
went past the 1.075 s reserve at any level (slowest charged 0.117 s).

**Locked bars.** `LOCK_LEVELS=off,stronglyFavored LOCK_OUT=<file.json> npm run measure:lock`,
20:01–20:18 CET (1,014 s; the census charges the flat modelled cost, so the load moves no figure):
7,952 sessions per level, all completed, 0 census mismatches; replays (kept, changed, bend 5 of 5
each, at both levels) all matched. Off equals [chunk 4's table](#off-baseline-v33-chunk-4-1) row for
row. Locked rhythms kept, Tension across phrases on (off in brackets):

| Allowed list         | Off           | Strongly favored |
| -------------------- | ------------- | ---------------- |
| None (strict)        | 97.5 % (99.5) | 97.5 % (99.6)    |
| Move a note start    | 78.9 % (82.2) | 78.8 % (82.2)    |
| Move a rest          | 91.0 % (93.5) | 90.9 % (93.5)    |
| Split a note         | 87.8 % (90.4) | 87.7 % (90.5)    |
| Merge two notes      | 94.4 % (96.9) | 94.4 % (97.0)    |
| Add or remove a rest | 94.8 % (97.0) | 94.8 % (97.1)    |
| All five             | 64.9 % (69.6) | 64.7 % (69.5)    |

**Verdict (spec D10, M2's acceptance), every setting:**

- Fallbacks without the join at 240 BPM: at most Off's at every level (Neutral 602 at Off, 600,
  602, 590; Jazz 596, 596, 593, 588); Speed drill and Bebop at Strongly favored 20.5 %, v3.1's
  figure. **Met.**
- Phrases generated: none fewer than at Off by more than one phrase in 2,840 (Jazz at Favored at
  240 BPM, 0.04 points). **Met.**
- A fresh Jam's phrase 1 ready by its deadline: 99.96 % at worst against 100 %. **Met.**
- Locked rhythms kept: at most 0.2 points fewer (All five, 64.9 to 64.7 %). **Met.**
- No attempt generated on its own slower than the 1.075 s reserve: slowest 0.667 s (Jazz at
  Favored). **Met.**

No share was tuned: the shares stay `SOMETIMES_SEVENTH_SHARE` 64 and `FAVORED_SEVENTH_SHARE` 128.
One finding outside the acceptance: ISS-019 (Bebop's refused joins, above).

### ISS-019 fixed: a figure's goal on the final attack (v3.3 chunk 5, second addendum)

**The change** (spec D535): a figure aimed at the phrase's final attack takes its goal from the
final chord's triad, as the validator reads it (spec D6.3), instead of its chord tones; inside the
phrase a figure may still resolve onto the seventh. Over a triad final event the two lists are
equal, so nothing moves at Off.

**Machine and date.** Run by Claude on 2026-11-13 on branch `v3.3-c5y-final-figure-goal` (cut from
`v3.3-w4` at 69f1e129), on the reference machine (AMD Ryzen 5 PRO 8640HS, 12 threads, 11 GiB RAM,
Node 22.23.4), one run at a time, nothing else of the project running; the desktop and a database
job outside the project were running.

**The cost runner.** `COST_SETTINGS=sevenths COST_OUT=<file.json> npm run measure:cost`,
21:13–21:28 CET (881 s; 1-minute load average 3.2 at the start, 2.0 at the end). Failed distinct
intents by code, beside [chunk 18's run](#first-run-at-every-level-v33-chunk-18):

| Setting                  | `no_legal_pitch_plan` | `search_limit_exceeded` | `result_validation_failed` | Chunk 18 (the same order) |
| ------------------------ | --------------------- | ----------------------- | -------------------------- | ------------------------- |
| Speed drill at Strongly  | 0                     | 0                       | 0                          | 0 / 0 / 0                 |
| Neutral at Off           | 51                    | 18                      | 0                          | 51 / 18 / 0               |
| Jazz at Off              | 40                    | 37                      | 0                          | 40 / 37 / 0               |
| Neutral at Sometimes     | 46                    | 29                      | 0                          | 46 / 29 / 0               |
| Jazz at Sometimes        | 41                    | 35                      | 0                          | 41 / 35 / 0               |
| Neutral at Favored       | 41                    | 34                      | 0                          | 40 / 34 / 0               |
| Jazz at Favored          | 28                    | 57                      | 0                          | 28 / 57 / 0               |
| Neutral at Strongly      | 20                    | 45                      | 0                          | 20 / 45 / 0               |
| Jazz at Strongly         | 17                    | 41                      | 0                          | 17 / 41 / 0               |
| Bebop at Strongly, Major | 0                     | 0                       | **0**                      | 0 / 0 / **105**           |

Bebop at Strongly favored generates every phrase 2 to 6 at 60, 120 and 240 BPM (2,840 of 2,840
each), with no failed join left (56, 56 and 49 before) and 583 (15) standalone at 240 BPM, as
before; its distinct intents now hold 26,870 harmony events in seventh form (26,861 before: the
joins that were refused are generated, and the next rung's phrases no longer replace them). Every
other setting's phrases generated, standalone counts, seventh shares and fallbacks (0) equal chunk
18's. **One count moved outside Bebop, by timing, not by the change:** Neutral at Favored, one more
`no_legal_pitch_plan` intent (40 to 41), from one more join attempted at 240 BPM (failed joins 31 to
32, attempts 3,439 to 3,440). Neutral's levels offer no figure path a final attack could be the
target of (no chromatic figure, appoggiatura or diatonic enclosure, and Tension's scheduled figure
always resolves before the final attack), so its search is unchanged; the runner charges each
attempt its measured time plus 100 ms, so a higher load can move which intents a session tries at
240 BPM. Neutral at Off, which the change cannot reach (the corpus guard and the goldens pass
unchanged), moved the same way: at 240 BPM one standalone phrase after a cutover cancel instead of
after no legal pitch plan (1 to 2, 21 to 20), and Neutral at Strongly favored one after three
retries instead of after a cutover cancel. (Corrected at the v3.3 release gate, 2026-11-17: this
addendum first gave "10 to 9". The count is the same one as chunk 18's table, which gives 21 at
240 BPM for the same population, and the release gate's rerun of the same runner gave 2 and 20;
the addendum run's own output was not kept, so "10 to 9" matches no recorded run.)

**Bebop at every level** (ISS-019's table, the flat attempt cost: the 568 cases at 60, 120 and 240
BPM, every attempt generated whatever its time, so the counts do not depend on the machine),
21:28–21:31 CET (load 1.3 at the start, 1.6 at the end):

| Level            | Distinct intents | Standalone / joined | `result_validation_failed` | ISS-019 (before) |
| ---------------- | ---------------- | ------------------- | -------------------------- | ---------------- |
| Off              | 6,888            | 678 / 6,210         | 0                          | 0                |
| Sometimes        | 6,888            | 678 / 6,210         | 0                          | 30               |
| Favored          | 6,888            | 672 / 6,216         | 0                          | 68               |
| Strongly favored | 6,888            | 676 / 6,212         | 0                          | 102              |

No intent failed at any level, with any code: every phrase is generated. Off's row is ISS-019's
count for count. Above Off the distinct intents are now the same count as at Off (6,834 to 6,877
before): a refused join had sent the session to a further rung, with intents of its own.

**Replays.** ISS-019's key now replays to a phrase (`generation_success`, test
`phrase-replay-key-final-figure.spec.ts`); chunk 15's `ifk5.` tests pass, and the 15 `ifk5.` keys
of the L1 listening examples (HARDWARE-CHECKLIST.md, v3.3 H1) replay byte for byte as before: none
of their searches had aimed a figure at a final seventh (their chromatic figures, appoggiatura and
diatonic enclosure are off).

## My instrument ranges (2026-10-11)

Measurement M3's generator half: whether a player-made instrument whose range is exactly two
octaves, sits at an extreme of the MIDI note range, or is very wide makes phrase generation fail
more often. `npm run sweep:my-instrument` (`tests/sweep-my-instrument/`, its own Vitest project,
outside `test:unit`, `test:sweep` and `quality`) builds my instrument from the C MIDI keyboard
template with no transposition, so the written range is the concert range, and calls
`generatePhrase` directly for every supported rhythm setting (284) with seeds 7 and 13; every
other control keeps the workspace default (register Varying). It counts failed generations by
failure code.

Measured 2026-10-11 on the reference machine (AMD Ryzen 5 PRO 8640HS, 12 threads, not a VM), 25 s
in all. The product owner confirmed on 2026-10-12 that this machine is the reference machine, so
this run is M3's recorded generator figure. His range ruling the same day (spec D294) bounds my
instrument's written range to C2–C7 (MIDI 36–96) in treble clef and E0–E5 (MIDI 16–76) in bass
clef, both ends included. The two-octave middle case and the four-octave case lie inside the
treble bound; the other cases can no longer be saved, and stay as evidence that the generator
does not fail even at the extremes of the MIDI note range. Since then the sweep builds each case's
generator profile with `makeMyInstrumentProfile`, which carries no clef and so applies every rule
but the clef's bound, so the out-of-bound cases still run:

| Range case                    | Written range | Generations | Failures | Share | Failures by code |
| ----------------------------- | ------------- | ----------- | -------- | ----- | ---------------- |
| Two octaves, low              | 12–36         | 568         | 0        | 0.0 % | none             |
| Two octaves, middle           | 54–78         | 568         | 0        | 0.0 % | none             |
| Two octaves, high             | 91–115        | 568         | 0        | 0.0 % | none             |
| Two octaves, lowest possible  | 0–24          | 568         | 0        | 0.0 % | none             |
| Two octaves, highest possible | 103–127       | 568         | 0        | 0.0 % | none             |
| Four octaves                  | 36–84         | 568         | 0        | 0.0 % | none             |
| Five octaves                  | 30–90         | 568         | 0        | 0.0 % | none             |

No range case fails: the generator places every phrase inside the derived register windows
whatever their position or width. The written-range bound for the staff height is the other half
of M3, measured with the engraving calibration and recorded in
[`notation-engraving.md`](notation-engraving.md#my-instruments-written-range-m3-2026-10-12): the
bound keeps the shared staff size at no more than 24 staff spaces, and the bass-clef bound E0–E5
engraved at exactly 24 (chunk 19b, 2026-10-13).

## Failure-ladder reserve constants (2026-10-07)

The two measured constants of the time-aware failure ladder (spec D203): the session keeps their
sum, the standalone reserve, before each look-ahead deadline, and from the deadline minus that
reserve it cancels a carry-in attempt still running and requests the standalone attempt at once
(see [Session engine](session-engine.md)). The constants and this evidence are also in
`src/session/session-timing.ts`.

**Machine and date.** Run by Claude on 2026-10-07 on the Linux machine of the earlier reference
runs (12 threads, Debian 13): Node through Vitest, and Chromium 153.0.8010.12 headless on the
production build. **Machine load:** 1-minute load average 0.85 to 2.9 during the runs (1.18 at
the start of the Node run).

**Worker respawn cost** (Chromium, 40 repetitions): from `terminate()` on a busy, warmed
generation worker until a fresh worker answers a small Quarter / Strict generate request, minus
that request's own warm time (median 3.9 ms).

| Extra cost of the respawn | Median | p95  | Max  | × 1.5 margin | Constant                         |
| ------------------------- | ------ | ---- | ---- | ------------ | -------------------------------- |
| ms                        | 49.3   | 65.7 | 80.4 | 121          | `WORKER_RESPAWN_SECONDS` 0.125 s |

**Standalone attempt** (request to written phrase; ms):

| Population                                                                                                                                   | Runs  | Median | p95 | p99 | Max               |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------ | --- | --- | ----------------- |
| Node, every standalone success: 568 phrase-1 intents at Idle, 41 standalones of real ladders, 6,246 of forced ladders at 60, 120 and 240 BPM | 6,852 | 12.5   | —   | 258 | 610.5 (case #516) |
| Node, look-ahead standalones only                                                                                                            | —     | —      | —   | —   | 349.4             |
| Chromium, cold worker, request to phrase ready (fit check and engraving included, at most 17.7 ms), on the 43 slowest intents                | 121   | 245    | 493 | —   | 618.6 (case #516) |

Case #516 is Sixteenth / Heavily varied / Sparse / Active displacement / Build, seed 7; it used
186,154 of its 250,000 fuel units (the slowest look-ahead standalone used 135,271). A generation
took about 0.8 times as long in Chromium as in Node (median ratio). With a 1.5 margin on the
Chromium maximum, 928 ms: `STANDALONE_BUDGET_SECONDS` is 0.95 s.

### Verdicts (failure-ladder reserve)

- **Standalone reserve: 1.075 s** (0.95 + 0.125). It exceeds phrase 2's one-measure deadline at
  240 BPM (1 s), so at 240 BPM phrase 2's standalone attempt is requested first, as D203 provides
  for a deadline that close; from 120 BPM down, and for every later phrase (a three-measure
  deadline), the carry-in attempts run first.
- **Limits:** one run on a partly busy machine, headless Chromium; the respawn was measured on a
  small request, so a heavier request after a respawn pays its own cold cost, which the standalone
  budget already covers.

## 2026-10-06 run (v2.0 gate)

The machine measurements among the real-hardware checks of the v2.0 release gate
([build-plan chunk 21](../specs/versions/v2/build-plan.md#chunk-21--v20-release-gate)): the
playhead and the main thread in a running session, the main thread while engraving, and the
browser generation latency with its cold run. They need no controller.

**Machine and date.** Run by Claude on 2026-10-06, from 10:45 to about 10:53, on `main` during the
hardware session, on the Linux machine of the earlier reference runs (12 threads, Debian 13),
Chromium 153.0.8010.12 (the Playwright 1.63.0 headless shell, audio muted), with the methods
described in [Rolling display (chunk 16)](#rolling-display-chunk-16) and
[Method](#method). Each command ran once.

**Machine load.** The machine was partly busy: the 1-minute load average was 1.38, 1.47 and 1.78
at the start of the three commands (1.4 to 1.8 on 12 threads), and another program held one core
throughout. A busy machine can only make these figures worse, not better.

**Playhead band against the heard barline** (`npm run measure:rolling`; ms; 120 BPM, 150 barlines
over five minutes; only the figures below were recorded from this run):

| Run        | 1-min load before → after | Band time         | max \|diff\| | p95 \|diff\| | median \|diff\| | mean         | range         | over 20 ms   |
| ---------- | ------------------------- | ----------------- | ------------ | ------------ | --------------- | ------------ | ------------- | ------------ |
| 2026-10-06 | 1.38 → not recorded       | observer callback | 14.5         | 12.1         | 6.7             | not recorded | -11.2 to 14.5 | 0            |
|            |                           | frame start       | not recorded | not recorded | not recorded    | not recorded | not recorded  | not recorded |
|            |                           | next frame        | 30.4         | not recorded | not recorded    | not recorded | not recorded  | 94           |

**Main thread at 240 BPM, densest setting** (same command; ms; the window from the Start click to
60 s into the running session; at 1920 × 1080, 16 engravings, the session still running at the
end with phrase 17 readied, audio output latency 40 ms as read during the run):

| Viewport    | Run        | 1-min load before → after   | Window (s)   | Longest `longtask` | Tasks ≥ 50 ms | Longest long animation frame (top script) | Longest heartbeat gap |
| ----------- | ---------- | --------------------------- | ------------ | ------------------ | ------------- | ----------------------------------------- | --------------------- |
| 2560 × 1440 | 2026-10-06 | 1.38 → 1.47 (whole command) | not recorded | none ≥ 50          | 0             | none ≥ 50                                 | 36.1                  |
| 1920 × 1080 | 2026-10-06 |                             | 61.2         | none ≥ 50          | 0             | none ≥ 50                                 | 33.5                  |

**Main-thread engraving** (`npm run measure:engraving`; the densest setting, 64 notes and rests on
the staff; ms):

| Viewport (staff size)        | First generation: longest task (heartbeat gap) | 12 regenerations: tasks ≥ 50 ms | Engraving callback, max                | Heartbeat gap, max (median) | 10 resize redraws: heartbeat gap, max (median) |
| ---------------------------- | ---------------------------------------------- | ------------------------------- | -------------------------------------- | --------------------------- | ---------------------------------------------- |
| 2560 × 1440 (2,462 × 192 px) | under 50 (49.3)                                | none                            | under 50                               | 27.2 (25.1)                 | 21.7 (17.1)                                    |
| 1920 × 1080 (1,822 × 192 px) | under 50 (52.8)                                | none                            | under 50 (25, in the first generation) | 28.2 (22.3)                 | 21.6 (15.4)                                    |

The click-to-ready cycle was 59.1 and 61.5 ms for the first generation, and at most 49.1 and
47.2 ms (median 44.3 and 44.1) for the regenerations.

**Chromium generation latency** (`npm run measure:latency:browser`, prewarm on, run once). Click to
"Phrase ready", in-page figures, with the wall-clock figure in brackets; both include the Worker
round trip and the engraving.

| Scenario                                                                       | Cold (ms)   | Warm (ms)  |
| ------------------------------------------------------------------------------ | ----------- | ---------- |
| Default (Quarter / Slightly varied / Straight / Sparse / Lift)                 | 42.1 (145)  | 37.6 (71)  |
| Worst case (Sixteenth / Heavily varied / Sparse / Active displacement / Build) | 277.2 (321) | 77.3 (111) |
| Straight / Edge (Sixteenth / Heavily varied / Sparse / Straight / Edge)        | 254.5 (318) | 63.2 (110) |

During the worst-case cold generation a click on the theme control applied in 36 ms.

| Starting setting → worst case (control changed)          | Warm-up (ms) | After the change (ms) |
| -------------------------------------------------------- | ------------ | --------------------- |
| Note density: Eighth → Sixteenth                         | 143.1 (217)  | 228.7 (317)           |
| Rhythmic variety: Slightly varied → Heavily varied       | 101.3 (138)  | 210.0 (326)           |
| Silence density: Conversational → Sparse                 | 77.9 (114)   | 208.2 (321)           |
| Syncopation: Occasional offbeats → Active displacement   | 237.9 (317)  | 206.7 (320)           |
| Tension: Lift → Build                                    | 133.1 (218)  | 229.4 (318)           |
| Register: Middle → High (worst-case rhythm kept)         | 245.2 (311)  | 61.1 (112)            |
| Written key: C → C-sharp/D-flat (worst-case rhythm kept) | 229.0 (317)  | 59.4 (122)            |

### Verdicts (v2.0 gate)

- **Playhead within 20 ms of the heard barline: met.** The band's measure changed at most 14.5 ms
  after the heard barline (p95 12.1 ms, median 6.7 ms) and at most 11.2 ms before it; none of the
  150 barlines was more than 20 ms off. Counted to the next animation frame, which is one frame
  later by construction, it reached 30.4 ms, with 94 of 150 barlines over 20 ms, as in the
  [chunk 16 runs](#verdicts-rolling-display).
- **No main-thread task longer than the 200 ms scheduler window at 240 BPM: met.** No task or
  animation frame reached 50 ms at either size; the longest timer wait was 36.1 ms.
- **Main-thread engraving against the 200 ms scheduler window: met.** The longest main-thread
  block was 52.8 ms (the first generation at 1920 × 1080), down from 90 ms in the
  [September reference run](#verdicts-reference-machine).
- **Cold worst case against the 250 ms working target: 277 ms, just over it.** The target is a
  goal, not a gate (owner, 2026-09-30). The cold worst case took 277.2 ms in the page (321 ms from
  the click), down from 829 to 951 ms in the
  [September reference run](#v2-re-run-on-the-reference-machine-2026-09-30); Straight / Edge took
  254.5 ms. The first generation after a one-control change into the worst case took at most
  229.4 ms (up to 842 ms in September), and warm generations at most 77.3 ms.
- **Limits:** one run of each command on a partly busy machine, a headless Chromium at 1× device
  pixel ratio with audio muted, and no controller (no MIDI or acknowledgement work).

## Rolling display (chunk 16)

Two timing checks of a running session in real Chromium, for chunk 16's done-when (see
[the build plan](../specs/versions/v2/build-plan.md#chunk-16--rolling-display)): the playhead
band against the heard barline (v2.0 item 6), and the main thread at 240 BPM with the densest
setting against the scheduler's window (item 15). Both items are checked with the real-hardware
checks of the v2.0 release gate
([build-plan chunk 21](../specs/versions/v2/build-plan.md#chunk-21--v20-release-gate)); the figures below are an earlier reading on the same machine, and which
reading of item 6 counts is settled there.

**Machine and date.** Measured on 2026-10-01, 13:49-14:05 CEST, on branch `v2-chunk-16` (`main` at
`99bdd7b` plus chunk 16's uncommitted work), on the reference machine: AMD Ryzen 5 PRO 8640HS (6
cores, 12 threads), 11 GiB RAM, bare metal, Debian 13 (Linux 6.12), Chromium 153.0.8010.12 (the
Playwright 1.63.0 headless shell, which Playwright launches with `--mute-audio`). Each run ran
alone; the owner's desktop session stayed open (about 90 % idle CPU before the first run).

**Method.** `npm run measure:rolling` runs `tests/e2e/session/rolling-display-timing.spec.ts`
against the workspace harness with `?audio=real`: the real `AudioContext` (48 kHz, base latency
10.7 ms, output latency 32-56 ms as read during the runs), the real wake-up Workers and the real
generation Worker, with no controller connected. The session starts from a real click on
`Start session`, after phrase 1 (seed 7) is generated at the chosen tempo. `ROLLING_OUT` names the
JSON reports, one per measurement.

- **Playhead (item 6).** 120 BPM, default settings, 1920 × 1080 (the one-system layout), five
  minutes of audio time from phrase 1's start: 150 barlines, 2 s apart. Before Start, a
  `MutationObserver` on the staff stamps `performance.now()` each time `rect.playhead-band` lands
  on a different measure or system, and, in the same callback, reads a fresh `clockAnchor()` and
  `outputLatency()` through the harness. A `requestAnimationFrame` requested there stamps the next
  frame, and `document.timeline.currentTime` gives the start of the frame that moved the band.
- **The heard barline.** Barline k is at `phraseStartsAt(1) + k × 2 s` on the audio clock, the
  time the band itself uses. The band reads heard time as `now() - outputLatency()`, so the barline
  is heard when the audio clock reads `barline + outputLatency`. The anchor is on that same
  scheduling timeline: the output timestamp's `contextTime`, the frame the output device renders at
  `performanceTimeMs`, plus the output latency (see
  [The audio clock](midi-input.md#the-audio-clock)). So the heard barline on `performance.now()`
  is `performanceTimeMs + (barline + outputLatency - audioTime)`, in seconds converted to ms. The
  latency the anchor adds is taken off once, and the result is the browser's own answer to "when
  does the output device render the barline's frame". A fresh anchor per barline matters: the
  output timestamp drifted against `performance.now()` by 12 ms and 22 ms over the two
  five-minute runs, which one anchor read at the start would have carried into the late barlines.
- **Figures.** Each barline's difference is the band's time minus the heard barline's: positive is
  late. Three band times: the **observer callback** (the band's measure has changed in the page,
  before paint); the **frame start** (the frame whose animation callback moved it); and the
  **next frame** (the next animation frame's timestamp, about when the painted band can first
  reach the screen). The screen's own display latency is in none of them.
- **Main thread (item 15).** 240 BPM, the densest setting (Sixteenth / Strict / Sparse / Straight /
  Edge, as in [Main-thread engraving](#main-thread-engraving)), at 2560 × 1440 and 1920 × 1080:
  one fresh page each, with chunk 1's three probes (`tests/e2e/workspace/main-thread-probes.ts`,
  shared with `measure:engraving`) installed before the app loads and the heartbeat running from
  just before the Start click. The window runs from the Start click (1 s count-in) to 60 s after
  phrase 1's start: 15 phrases, each engraving its system as it enters. As a check that the probes
  fire in this browser, a separate page with a deliberate 120 ms timer task and a 90 ms animation
  callback was caught by all three probes (with `long-animation-frame` naming `setTimeout` and
  `FrameRequestCallback`).

**Playhead band against the heard barline** (ms; 150 barlines each run, every barline seen, the
band never missing from the staff and never landing on a measure out of order):

| Run | 1-min load before → after | Band time         | max \|diff\| | p95 \|diff\| | median \|diff\| | mean | range        | over 20 ms |
| --- | ------------------------- | ----------------- | ------------ | ------------ | --------------- | ---- | ------------ | ---------- |
| 1   | 1.25 → 1.05               | observer callback | 17.2         | 14.0         | 8.8             | 6.6  | -7.5 to 17.2 | 0          |
|     |                           | frame start       | 16.5         | 13.0         | 8.0             | 5.7  | -8.4 to 16.5 | 0          |
|     |                           | next frame        | 33.2         | 29.6         | 24.6            | 22.4 | 8.3 to 33.2  | 108        |
| 2   | 1.10 → 0.65               | observer callback | 15.4         | 10.2         | 7.5             | 5.1  | -7.2 to 15.4 | 0          |
|     |                           | frame start       | 13.8         | 9.1          | 7.1             | 4.2  | -8.5 to 13.8 | 0          |
|     |                           | next frame        | 30.5         | 25.7         | 23.1            | 20.8 | 8.2 to 30.5  | 118        |

- The band can move up to about 8 ms **before** the heard barline. The audio clock's `currentTime`
  advances in steps of one output buffer (512 frames, 10.7 ms), while the output timestamp moves
  smoothly: read in the same callback, `currentTime` was up to 13.5 ms ahead of the anchor's
  timeline. The band follows `currentTime`, so it can cross a barline a little early.
- The next-frame figure is the observer figure plus one frame (16 ms on average), as expected:
  the band moves in one animation frame and is painted at the end of it.

**Main thread at 240 BPM, densest setting** (ms; the window from the Start click to 60 s into the
running session, 16 engravings, the session still running at the end with phrase 17 readied):

| Viewport    | Run | 1-min load before → after | Window (s) | Longest `longtask` | Tasks ≥ 50 ms | Longest long animation frame (top script) | Longest heartbeat gap |
| ----------- | --- | ------------------------- | ---------- | ------------------ | ------------- | ----------------------------------------- | --------------------- |
| 2560 × 1440 | 1   | 0.82 → 0.29 (both sizes)  | 62.3       | none ≥ 50          | 0             | none ≥ 50                                 | 40.1                  |
| 1920 × 1080 | 1   |                           | 61.2       | none ≥ 50          | 0             | none ≥ 50                                 | 39.8                  |
| 2560 × 1440 | 2   | 0.49 → 0.89 (both sizes)  | 62.2       | none ≥ 50          | 0             | none ≥ 50                                 | 42.6                  |
| 1920 × 1080 | 2   |                           | 61.2       | none ≥ 50          | 0             | none ≥ 50                                 | 23.7                  |

`longtask` and `long-animation-frame` report nothing under 50 ms, so the heartbeat gives the only
figure below that: the longest wait any main-thread timer saw was 42.6 ms.

### Verdicts (rolling display)

**Playhead within 20 ms of the heard barline (item 6): met, for the moment the band's measure
changes.** Over 300 barlines in two five-minute runs, the band's measure changed at most 17.2 ms
after the heard barline (p95 14.0 ms) and at most 7.5 ms before it; none was more than 20 ms off.
**Counted to the next animation frame, when the painted band can first reach the screen, it is not
met:** 72-79 % of barlines were more than 20 ms late, at most 33.2 ms. That figure is one frame
later by construction, and matches [The playhead](audio-transport.md#the-playhead)'s own bound,
"at most one frame plus the time to draw it". Which of the two item 6 means is for the owner to
settle; the first is how the build plan's bullet reads ("the playhead band's measure changes").

**No main-thread task longer than the 200 ms scheduler window at 240 BPM, densest setting (item
15): met, with wide room.** No task or animation frame reached 50 ms at either size in either run;
the longest timer wait was 42.6 ms, about 157 ms inside the window. Limits: one desktop machine, a
headless Chromium at 1× device pixel ratio, no controller (no MIDI or acknowledgement work), and
audio muted by Playwright's `--mute-audio`.

## Last-session Review (chunk 20)

A reference measurement of a 2 000-phrase last-session Review (about 2 h 15 min of session at
60 BPM) opening, closing and reopening in Chromium. It is a reference only: no figure is asserted,
and performance never gates.

**Machine and date.** Measured on 2026-10-02, on branch `v2-chunk-20` (`main` at `a48295d` plus
chunk 20's uncommitted work), on the reference machine described in
[Rolling display (chunk 16)](#rolling-display-chunk-16), in the Playwright 1.63.0 headless
Chromium.

**Method.** `tests/e2e/review/review-long.spec.ts`, a correctness spec in `test:e2e` that logs
these figures on the side (see [The Review specs](testing.md#the-review-specs)), on the workspace
harness's fake audio clock at a desktop window of 1280 × 800. The history the Review reads is
inflated to 2 000 phrases with `session.inflateHistory`; the session plays until phrase 1 sounds,
then `Stop` opens the Review. The open, close and reopen times run from the click, stamped in the
page, to the first animation frame showing the result (for an open, all 2 000 items with phrase 1
engraved), on `performance.now()`. The longest task comes from the shared `longtask` probe; the
task, script, layout and style times, the JS heap and the DOM node count from Chromium's
`Performance.getMetrics`, through the DevTools protocol. The spec was run alone, then as part of
the full `test:e2e` run.

| Figure                                                | Run alone | During the full `test:e2e` run |
| ----------------------------------------------------- | --------- | ------------------------------ |
| Open: `Stop` click to all 2 000 items, phrase 1 drawn | 157 ms    | 337 ms                         |
| Longest main-thread task while opening                | 114 ms    | 242 ms                         |
| Task time while opening (`TaskDuration`)              | 202 ms    | 444 ms                         |
| Script time while opening (`ScriptDuration`)          | 5 ms      | 6 ms                           |
| Layout time while opening (`LayoutDuration`)          | 65 ms     | 130 ms                         |
| Style time while opening (`RecalcStyleDuration`)      | 23 ms     | 47 ms                          |
| JS heap, settled                                      | 26.6 MiB  | 26.6 MiB                       |
| DOM nodes, settled                                    | 21 625    | 21 624                         |
| `Close review`                                        | 17 ms     | 34 ms                          |
| `Review last session` (reopen)                        | 117 ms    | 235 ms                         |

The lazy window engraved 6 phrases at the top of the list and 7 at its end. With three
Playwright workers running other specs alongside it, the open took 208-260 ms and the longest
task while opening 160-193 ms.

## Settings-mutation transitions (chunk 24, 2026-10-03)

A reference run, recorded for the record only. It gates nothing: the budgets are checked by the
owner before the release gate that names them (see
[the build plan's workflow](../specs/versions/v2/build-plan.md#3-workflow-for-every-chunk)).

**Machine and date.** Measured on 2026-10-03, 18:17-18:19 CEST, on branch `v2-chunk-24` (`main` at
`da58652` plus chunk 24's uncommitted work), on the reference machine: AMD Ryzen 5 PRO 8640HS
(6 cores, 12 threads), 11 GiB RAM, bare metal, Debian 13 (Linux 6.12.107), Node v22.23.2. One
`npm run measure:latency` run, alone, in 112 s; the 1-minute load average was 1.27 before and
2.69 after (the harness itself keeps one core busy). The owner's desktop session stayed open.

**Node, 284 settings (ms).** The first test is unchanged; 40 settings fail fast (at most 29.1 ms).

| Node, 284 settings (ms) | median | p90  | p95   | max   |
| ----------------------- | ------ | ---- | ----- | ----- |
| Cold                    | 11.9   | 78.0 | 119.1 | 297.9 |
| Warm                    | 1.8    | 9.9  | 12.5  | 41.8  |

4 settings take longer than 250 ms cold, all Sixteenth / Heavily varied / Sparse: Straight / Build
297.9 ms, Straight / Edge 296.4 ms, Active displacement / Build 285.2 ms, Active displacement /
Edge 273.1 ms.

**First generation after a settings mutation** (5,544 transitions from 284 starting settings; 7
fail with a generation failure, which the ladder would retry, and are left out):

| Changed setting (ms) | n     | memo misses | median | p90   | p95   | max   |
| -------------------- | ----- | ----------- | ------ | ----- | ----- | ----- |
| Any rhythm setting   | 1,839 | 1,839       | 13.0   | 96.7  | 138.6 | 682.9 |
| Note density         | 351   | 351         | 14.3   | 86.1  | 137.0 | 373.0 |
| Rhythmic variety     | 351   | 351         | 10.8   | 80.1  | 134.8 | 682.9 |
| Silence density      | 360   | 360         | 15.3   | 92.6  | 125.7 | 594.4 |
| Syncopation          | 352   | 352         | 12.1   | 113.3 | 145.8 | 608.7 |
| Tension arc          | 425   | 425         | 11.6   | 109.1 | 142.5 | 333.7 |
| Any other setting    | 3,698 | 0           | 2.1    | 12.4  | 17.7  | 502.7 |
| Tonal center         | 567   | 0           | 2.3    | 12.3  | 19.1  | 502.7 |
| Collection           | 439   | 0           | 2.0    | 12.1  | 15.3  | 434.7 |
| Harmonic motion      | 380   | 0           | 2.0    | 12.8  | 16.6  | 269.3 |
| Contour              | 852   | 0           | 2.1    | 12.7  | 18.5  | 336.7 |
| Register             | 378   | 0           | 2.1    | 13.9  | 20.9  | 74.3  |
| Leapiness            | 420   | 0           | 2.0    | 11.1  | 16.5  | 180.8 |
| Arpeggio chaos       | 378   | 0           | 2.0    | 11.6  | 16.7  | 449.2 |
| Musical profile      | 284   | 0           | 2.0    | 13.0  | 17.2  | 127.5 |

- **Rhythm steps.** 32 of 1,839 (1.7 %) take longer than 250 ms, 4 longer than 500 ms, none
  longer than 1 s. The slowest is B Dorian, Sixteenth / Slightly varied / Sparse / Active
  displacement / Build, rhythmic variety Slightly varied → Heavily varied: 682.9 ms.
- **Other steps.** These keep the rhythm memo, but 21 of 3,698 still take longer than 100 ms, all
  from a Sixteenth or Eighth setting. The 7 over 250 ms all start from a Sixteenth setting with
  Active diatonic harmonic motion; the rhythm domain is already built there, so the time goes to
  the rest of the generation: A Ionian → D Ionian 502.7 ms, arpeggio chaos Varied → Chaotic from
  G Mixolydian 449.2 ms.
- **Failures.** The 7 failed transitions took 467-592 ms each, all from Sixteenth or Eighth
  settings with Edge or Lift tension and Active or Gentle diatonic motion.
- **Not comparable with earlier runs.** Before chunk 24 every starting setting was C Major,
  Gentle diatonic, Arch, Middle, Shaped, Predictable, Neutral, and only the five rhythm controls,
  tonal center (by a semitone) and register moved. The rhythm steps' median and p90 are close to
  the [validator-free run](#validator-free-fast-enumeration-on-the-reference-machine-2026-09-30)'s
  (12.8 and 82.5 ms); the higher tail comes from the varied keys, modes and harmonic motions.

**Against the windows** (Node, before the Worker round trip and engraving):

- **A mutation: 3 measures.** A mutation lands on the phrase requested when the phrase before it
  starts sounding, so it never discards a phrase, and its deadline is three measures away: 3 s at
  240 BPM. The slowest step, 0.68 s, plus a failed attempt (up to 0.59 s) and a warm retry, stays
  well inside it.
- **A regenerated look-ahead with one measure left: 1 s at 240 BPM.** Only a settings change from
  another source (none in the app yet) can discard a phrase, and only with at least one measure
  left. The slowest step fits on its first attempt (0.68 s); a failed first attempt followed by a
  retry may not. This harness does not measure that case end to end, and the 250 ms working goal
  is judged in Chromium, which this run did not measure.

## Validator-free fast enumeration on the reference machine (2026-09-30)

Measured on 2026-09-30, 17:44-17:57 CEST, on branch `v2-perf-validator` (`main` at `de8ba3e` plus
this step), on the same reference machine and versions as the speed-up below: AMD Ryzen 5 PRO
8640HS (6 cores, 12 threads), 11 GiB RAM, bare metal, Debian 13.6 (Linux 6.12), Node v22.23.2,
Chromium 153.0.8010.12 (Playwright 1.63.0 headless shell). Each run started once the 1-minute load
average was under 1.5 (1.04-1.45 before a run, up to 1.99 after). The machine was shared, though:
another session's Godot tests and benchmark ran alongside every run, at 76-110 % of one core. The
owner accepted that, as long as the figures stay within bounds. A check of `main` on the same busy
machine right after (below) shows how much that load costs. Every figure is "new (was old)", old
being the [cold-generation speed-up](#cold-generation-speed-up-on-the-reference-machine-2026-09-30).

**What changed.** The first generation for a rhythm setting still builds that setting's whole
rhythm domain, and the output is unchanged byte for byte: the golden fixture and the older oracles
pass unchanged. The fast enumeration no longer runs the full rhythm validator
(`validateRhythmCandidate`) on each candidate. Two early checks, on the fast path only, replace
what only the validator caught:

- **Attack band, once per gesture.** An attack is a note that starts; a tied continuation does not
  count. The attack band is the range of attacks a bar may have for the chosen note density and
  rhythmic variety. The check runs on the gesture's bars (bars 1-2) before any transform, and that
  is exact: no transform changes how many attacks a bar has, and bars 3-4 copy bars 1-2.
- **Answer similarity, per syncopation template.** The answer (bars 3-4) must repeat enough of the
  attack positions of the gesture (bars 1-2). The check runs on the final four bars, from each
  bar's attack positions cached for the expansion.
- **Silence budget: no new check.** It was already enforced per gesture.
- **The validator stays elsewhere.** It still runs on the exact re-run, so a no-plan result
  reports the same codes, and in the independent result check (`rhythm_candidate_invalid`).
- **Proof.** With the validator skipped and no new checks, 46 invalid candidates got through in 20
  settings (30 for answer similarity, 16 for the attack band): 12 Quarter settings with
  Breath-heavy silence and Occasional offbeats, and 8 Eighth / Strict / Breath-heavy settings with
  Occasional offbeats or Active displacement. With the two checks, the exhaustive validation specs
  (`rhythm-domain-exhaustive-validation-{quarter,eighth,sixteenth}.spec.ts`) find no invalid
  candidate, and every one of the 324 settings has the manifest's count. They stay as the
  permanent guard.
- **New browser scenario.** The browser harness also times Sixteenth / Heavily varied / Sparse /
  Straight / Edge, the slowest setting in Node.

**Node** (`npm run measure:latency`; no Worker, no pre-warm). The same 284 settings succeed and the
same 40 fail fast (35 under 28 ms, the slowest 32.6 ms).

| Node, 284 settings (ms) | median      | p90          | p95           | max           |
| ----------------------- | ----------- | ------------ | ------------- | ------------- |
| Cold                    | 14.1 (14.7) | 86.4 (116.3) | 126.7 (174.1) | 327.5 (522.0) |
| Warm                    | 2.1 (1.6)   | 10.6 (9.3)   | 14.3 (12.4)   | 47.9 (42.2)   |

The warm and fail-fast figures are slightly up. That is noise from the shared machine: a warm
generation reuses the memo and never runs the enumeration this step changed. 4 settings (was 6)
take longer than 250 ms cold and none longer than 1 s. The slowest are all Sixteenth / Heavily
varied / Sparse: Straight / Edge 327.5 ms (was 522.0), Straight / Build 316.7 ms (was 507.5),
Active displacement / Build 278.5 ms (was 447.7), Active displacement / Edge 259.8 ms (was 397.9).
Next comes Occasional offbeats / Edge at 245.4 ms.

Cold p90 by note density × rhythmic variety (ms):

| Density   | Strict      | Slightly varied | Heavily varied |
| --------- | ----------- | --------------- | -------------- |
| Quarter   | 4.9 (4.2)   | 3.2 (3.9)       | 26.2 (38.2)    |
| Eighth    | 42.0 (60.5) | 48.6 (60.0)     | 115.3 (152.5)  |
| Sixteenth | 19.4 (21.3) | 97.9 (138.9)    | 259.8 (397.9)  |

First generation after a one-step change to one setting (the same 3,102 transitions, 124 left out):
rhythm-control changes (1,842, all memo misses) median 12.8 (15.6), p90 82.5 (121.7), p95 120.8
(172.6), max 304.2 (542.7) ms; 17 (was 35) take longer than 250 ms, none (was 11) longer than
500 ms, none longer than 1 s. Tonal-center changes: max 50.3 ms; register changes: max 41.0 ms
(was 51.4 for the two together).

**Chromium** (`npm run measure:latency:browser`, run twice in `off` and `on`, once in `settled`).
Click to "Phrase ready", in-page, including the Worker round trip and the engraving. The modes are
as in the speed-up below: `off` is true cold, `on` clicks right after the control changes, and
`settled` waits 3 s for pre-warm first. The worst case is Sixteenth / Heavily varied / Sparse /
Active displacement / Build; Straight / Edge is Sixteenth / Heavily varied / Sparse / Straight /
Edge, not measured before (the speed-up's Node figures put it near 500 ms).

| Scenario (ms), run 1, run 2                         | `off` (true cold)           | `on` (immediate click)      | `settled`           |
| --------------------------------------------------- | --------------------------- | --------------------------- | ------------------- |
| Default, cold                                       | 43.0, 41.3 (43.8, 44.1)     | 46.3, 39.7 (43.9, 40.5)     | 38.2 (44.9, 46.8)   |
| Default, warm                                       | 37.9, 37.4 (37.1, 35.0)     | 36.7, 36.9 (36.4, 39.5)     | 37.0 (36.0, 37.5)   |
| Worst case, cold                                    | 381.1, 319.2 (423.2, 440.1) | 273.4, 295.4 (391.4, 389.8) | 111.6 (65.7, 102.0) |
| Worst case, warm                                    | 45.0, 46.5 (44.3, 44.5)     | 80.4, 76.8 (44.5, 46.5)     | 51.1 (44.4, 46.0)   |
| Straight / Edge, cold (new)                         | 319.9, 289.8                | 283.5, 247.1                | 95.2                |
| Straight / Edge, warm (new)                         | 62.7, 58.8                  | 61.5, 59.5                  | 61.6                |
| Any one-control change into the worst case, slowest | 307.9, 277.2 (464.1)        | 246.9, 269.7 (368.4)        | 93.2 (95.7)         |
| Register or key change, worst rhythm kept, slowest  | 46.1, 40.2 (42.6)           | 81.4, 76.3 (59.0)           | 44.7 (44.1)         |

To see what the shared machine costs, `main` was measured the same way just after: worst case cold
504.7 ms in `off`, 437.3 and 515.8 ms in `on`, warm 42.6 and 43.3 ms in `on`. So on this busy
machine `main` was slower than the speed-up's figures from 14:33, and the branch saves about 120-240 ms on
the worst cold generation. The `settled` worst cold (111.6 ms, one run) is within that noise. The
`on`-mode warm rise, 77-80 ms against 43 ms on `main`, is real on the branch, but it is a shift in
when the Worker's garbage collector runs, not extra work. On the branch the `on`-mode cold
generation allocates less, so V8 runs a full collection just after it (while idle) instead of in
the middle of it; the first ranking after a full collection hashes the tie keys about 2.5× slower
(54 ms instead of about 21 ms), and here that is the warm one. Forcing the same collection on
`main` gives the same effect (warm 60-75 ms instead of 41-45 ms). So a player sees at most 15-35 ms
extra, once, on the first generation after a full collection, on either build. Traces are in the
session scratchpad, `perf-step-2/diag/`.

During the worst case's cold generation a theme click applied in 36 and 39 ms (`off`), 48 and
34 ms (`on`) and 45 ms (`settled`) (was 30-39 ms, and 81 ms once).

**Main-thread engraving** (`npm run measure:engraving`, one run, the densest staff). No task
reached 50 ms at either size (was none). The longest main-thread wait was 51.4 ms at 2560 × 1440
and 54.5 ms at 1920 × 1080, both at the first generation (was 42.6 and 40.5 ms). That rise is noise
from the shared machine: regenerations waited at most 27.2 ms and resize redraws at most 24.0 ms.

### Verdicts (after dropping the fast validator)

**Against the working goal (cold worst case under 250 ms in Chromium):**

- **True cold: still missed, but closer.** The worst case takes 319-381 ms (was 423-440) and
  Straight / Edge 290-320 ms: about 1.2-1.5× the goal.
- **A click right after the change: missed narrowly.** The worst case takes 273-295 ms (was 390);
  Straight / Edge takes 247-284 ms, at the goal in one run of two. In Node, 4 settings, all
  Sixteenth / Heavily varied / Sparse, still take 260-328 ms.
- **When the player pauses before clicking: met.** Once pre-warm has finished, the slowest first
  generations take about 95-112 ms.
- **Everything else: met.** Warm generations and changes that keep the rhythm setting stay under
  about 81 ms, the `on`-mode rise included.

**Against the deadline itself (`rule_look_ahead_deadline`):**

- **3 s window: met.** Cold worst case about 0.38 s, plus four retries at the `on`-mode warm worst
  case (about 0.08 s each): about 0.38 + 4 × 0.08 ≈ 0.70 s.
- **1 s window, phrase 2 during the count-in: met, retries included, even cold.** With the memo
  warmed by phrase 1: about 0.08 + 4 × 0.08 = 0.40 s. A cold phrase 2: about 0.38 + 0.32 = 0.70 s.
- **1 s window, regeneration after a rhythm-control change (v2.1): met with retries.** The slowest
  measured change in Chromium took 308 ms without pre-warm; four retries hit the now-warm memo,
  about 0.08 s each: about 0.63 s. The slowest Node change (304 ms, before the Worker round trip
  and engraving) leaves about the same margin.
- **Main thread:** the longest wait is 54.5 ms, well under the 200 ms scheduler window.

## Cold-generation speed-up on the reference machine (2026-09-30)

Measured on 2026-09-30, 14:33-14:40, on branch `v2-perf-cold-generation` (`main` at `5df8c24` plus
the speed-up), on the same reference machine and versions as the re-run below: AMD Ryzen 5 PRO
8640HS (6 cores, 12 threads), 11 GiB RAM, bare metal, Debian 13 (Linux 6.12), Node v22.23.2,
Chromium 153.0.8010.12 (Playwright 1.63.0 headless shell). Each run ran alone, started once the
1-minute load average was under 1.5 (0.81-1.49 before a run, up to 1.59 after); the owner's desktop
session stayed open. Every figure is "new (was old)", old being the
[2026-09-30 re-run](#v2-re-run-on-the-reference-machine-2026-09-30).

**What changed.** The first generation for a rhythm setting still builds that setting's whole
rhythm domain (every legal four-bar rhythm), and the output is unchanged byte for byte: a golden
fixture recorded before the change (all 324 settings × seeds 1-10, carry-in chains, other controls
varied, the memo's list and the ranked order for seeds 1-20) passes unchanged. What is faster:

- **Reject before building.** The enumeration drops answer lists that can take no syncopation
  template, and runs the anchor, anchor-ratio and ending checks on single bars, before a four-bar
  candidate is assembled. On the worst setting it now assembles 1,797 candidates instead of 10,535.
- **Faster seeded ordering.** Tie keys are hashed incrementally with shared-prefix checkpoints;
  they are the same keys.
- **Less allocation.** Candidates are frozen once, when published, and identities are joined from
  cached per-bar text.
- **Pre-warm.** The generation Worker builds the current setting's domain in the background, at
  start and after every rhythm-setting change, in slices of about 8 ms that a real request
  interrupts (see [`phrase-workspace.md`](phrase-workspace.md#pre-warm)).
- **Not done: dropping the second full validation.** Without it the fast path would yield 46
  invalid candidates in 20 Quarter and Eighth settings with Breath-heavy silence (answer
  similarity and attack band), so the output would change. The validator stays. (A later step
  dropped it behind two early checks; see
  [Validator-free fast enumeration](#validator-free-fast-enumeration-on-the-reference-machine-2026-09-30).)

**Node** (`npm run measure:latency`; no Worker, no pre-warm). The same 284 settings succeed and the
same 40 fail fast (under 28 ms each).

| Node, 284 settings (ms) | median      | p90           | p95           | max             |
| ----------------------- | ----------- | ------------- | ------------- | --------------- |
| Cold                    | 14.7 (17.8) | 116.3 (196.9) | 174.1 (268.5) | 522.0 (1,016.3) |
| Warm                    | 1.6 (1.9)   | 9.3 (18.4)    | 12.4 (28.7)   | 42.2 (112.3)    |

6 settings (was 22) take longer than 250 ms cold and none (was 1) longer than 1 s. The slowest are
all Sixteenth / Heavily varied / Sparse: Straight / Edge 522.0 ms, Straight / Build 507.5 ms (was
770.3), Active displacement / Build 447.7 ms (was 1,016.3), Active displacement / Edge 397.9 ms
(was 970.9). Straight has the largest domain (2,932 rhythms), so it is now the slowest.

Cold p90 by note density × rhythmic variety (ms):

| Density   | Strict      | Slightly varied | Heavily varied |
| --------- | ----------- | --------------- | -------------- |
| Quarter   | 4.2 (5.3)   | 3.9 (4.7)       | 38.2 (63.7)    |
| Eighth    | 60.5 (82.6) | 60.0 (85.7)     | 152.5 (314.2)  |
| Sixteenth | 21.3 (25.5) | 138.9 (229.4)   | 397.9 (710.9)  |

First generation after a one-step change to one setting (the same 3,102 transitions, 124 left out):
rhythm-control changes (1,842, all memo misses) median 15.6 (18.4), p90 121.7 (201.9), p95 172.6
(277.3), max 542.7 (1,157.0) ms; 35 (was 134) take longer than 250 ms, 11 (was 35) longer than
500 ms, none (was 5) longer than 1 s. Tonal-center or register changes: max 51.4 (115.8) ms.

**Chromium** (`npm run measure:latency:browser`, run twice in each pre-warm mode, interleaved).
Click to "Phrase ready", in-page, including the Worker round trip and the engraving. `off` is the
like-for-like comparison with the old figures (no pre-warm, true cold); `on` is the production page
with the click right after the control changes; `settled` waits 3 s for pre-warm first. The
wall-clock figures are left out: Playwright's polling rounds every slow case to 816-832 ms.

| Scenario (ms), run 1, run 2                         | `off` (true cold) | `on` (immediate click) | `settled`   | was (no pre-warm) |
| --------------------------------------------------- | ----------------- | ---------------------- | ----------- | ----------------- |
| Default, cold                                       | 43.8, 44.1        | 43.9, 40.5             | 44.9, 46.8  | 44.9, 48.9        |
| Default, warm                                       | 37.1, 35.0        | 36.4, 39.5             | 36.0, 37.5  | 36.4, 38.5        |
| Worst case, cold                                    | 423.2, 440.1      | 391.4, 389.8           | 65.7, 102.0 | 829.3, 951.4      |
| Worst case, warm                                    | 44.3, 44.5        | 44.5, 46.5             | 44.4, 46.0  | 142.7, 148.0      |
| Any one-control change into the worst case, slowest | 464.1             | 368.4                  | 95.7        | 842.4             |
| Register or key change, worst rhythm kept, slowest  | 42.6              | 59.0                   | 44.1        | 192.3             |

The worst case is Sixteenth / Heavily varied / Sparse / Active displacement / Build. During its
cold generation a theme click applied in 30-39 ms in five runs and 81 ms in one (`settled` run 1;
was 36 and 45 ms). In a separate check of the Worker (six runs per browser), a generation request
sent while a pre-warm was running waited at most 3.3 ms in Chromium, 4 ms in Firefox and 9 ms in
WebKit before the Worker picked it up. A full pre-warm of the worst setting took about 420 ms in
Chromium, 560 ms in Firefox and 580 ms in WebKit.

**Main-thread engraving** (`npm run measure:engraving`, one run, the densest staff). No task
reached 50 ms at either size (was 52, and 90, 63, 68 ms). The longest main-thread wait was 42.6 ms
at 2560 × 1440 and 40.5 ms at 1920 × 1080, both at the first generation (was up to 103.5 ms).

**Memo memory** (retained heap of one rhythm-domain entry, Node, median of 3): Active displacement
/ Build 37.0 MiB (was 38.5); Straight / Build, the largest domain, 49.4 MiB (was 58.5). The memo
still keeps every setting it has built for the page's lifetime.

### Verdicts (after the speed-up)

**Against the working goal (cold worst case under 250 ms in Chromium):**

- **True cold, and a click right after the change: missed, about 2× closer.** The worst case takes
  423-440 ms, or 390 ms when the click follows the change at once (pre-warm has only just
  started), down from 829-951 ms. In Node, 6 settings, all Sixteenth / Heavily varied / Sparse,
  still take 398-522 ms; Straight / Edge, the slowest, was not timed in Chromium but should land
  near 500 ms.
- **When the player pauses before clicking: met.** Once pre-warm has finished, the worst first
  generation takes 60-102 ms. The worst pre-warm takes about 0.4 s in Chromium, so
  under a second of pause is enough.
- **Everything else: met.** Warm generations and changes that keep the rhythm setting stay under
  60 ms (were 143-192 ms).

**Against the deadline itself (`rule_look_ahead_deadline`):**

- **3 s window: met, with more room.** Cold worst case about 0.44 s, plus four retries at a warm
  worst case each (about 0.05 s): about 0.64 s (was 1.55 s).
- **1 s window, phrase 2 during the count-in: met, retries included, even cold.** With the memo
  warmed by phrase 1: about 0.05 + 4 × 0.05 = 0.25 s. Even a cold phrase 2 fits: about
  0.44 + 4 × 0.05 = 0.64 s.
- **1 s window, regeneration after a rhythm-control change (v2.1): now met with retries.** The
  slowest measured change in Chromium took 464 ms without pre-warm; four retries hit the now-warm
  memo, about 0.05 s each: about 0.66 s. The slowest Node change (543 ms, before the Worker round
  trip and engraving) leaves about the same margin. So the conflict chunk 1 named between the
  three DRAFT atoms (`rule_look_ahead_deadline`, `req_settings_mutation_flag`,
  `rule_session_change_applies_at_phrase_boundary`) no longer shows in these figures. A mutation
  engine that posts a pre-warm as soon as it picks the new setting would widen the margin further.
- **Main thread:** the longest wait is 42.6 ms, well under the 200 ms scheduler window.

## v2 re-run on the reference machine (2026-09-30)

Measured on 2026-09-30 on `main` at `adf8d34` (chunks 2, 3, 3b, 4, 7, 14, 18 and 19 merged), on the
product owner's reference machine: AMD Ryzen 5 PRO 8640HS (6 cores, 12 threads), 11 GiB RAM,
bare metal, Debian 13 (Linux 6.12), Node v22.23.2, Chromium 153.0.8010.12 (the Playwright 1.63.0
headless shell). This is the re-run on a real computer that the owner's rule for virtual machines
asks for, so these figures gate. Each run ran alone, but the owner's desktop session (with a
desktop Chrome) stayed open: 1-minute load average 0.9-1.8 before and after each run, up to 3.4
after the first engraving run.

Since the chunk 1 baseline the code has changed in two ways that touch these harnesses. Chunk 7's
carry-in is not used by either harness, and generation without it is v1's, byte for byte, so the
latency figures compare directly. Chunk 3's layout draws the densest staff 192 px tall at both
desktop sizes (263 px before), and moved the engraved staff into one `staff-content` unit per
system position; `tests/e2e/workspace/engraving-main-thread.spec.ts` still looked for the old
`.staff-content__score` element and failed until its two selectors were updated on 2026-09-30.
`npm run measure:engraving` is not part of `npm run quality`, so nothing caught it earlier.

**Node** (`npm run measure:latency`). The same 284 settings succeed and the same 40 fail fast
(under 45 ms each).

| Node, 284 settings (ms) | median | p90   | p95   | max     |
| ----------------------- | ------ | ----- | ----- | ------- |
| Cold                    | 17.8   | 196.9 | 268.5 | 1,016.3 |
| Warm                    | 1.9    | 18.4  | 28.7  | 112.3   |

22 settings take longer than 250 ms cold and 1 longer than 1 s; no warm generation takes longer
than 250 ms. The slowest cold settings are all Sixteenth / Heavily varied / Sparse: Active
displacement / Build 1,016.3 ms, Active displacement / Edge 970.9 ms, Straight / Build 770.3 ms.
Unlike the cloud machine, Edge is not slower than Build here.

Cold p90 by note density × rhythmic variety (ms):

| Density   | Strict | Slightly varied | Heavily varied |
| --------- | ------ | --------------- | -------------- |
| Quarter   | 5.3    | 4.7             | 63.7           |
| Eighth    | 82.6   | 85.7            | 314.2          |
| Sixteenth | 25.5   | 229.4           | 710.9          |

First generation after a one-step change to one setting (the same 3,102 transitions; 124 land on
an unsupported rhythm setting and are left out):

| Changed control (ms)     | n     | memo misses | median | p90   | p95   | max     |
| ------------------------ | ----- | ----------- | ------ | ----- | ----- | ------- |
| Any rhythm control       | 1,842 | 1,842       | 18.4   | 201.9 | 277.3 | 1,157.0 |
| Note density             | 352   | 352         | 18.7   | 189.4 | 318.9 | 1,016.2 |
| Rhythmic variety         | 352   | 352         | 14.1   | 190.5 | 253.1 | 1,001.8 |
| Silence density          | 360   | 360         | 21.7   | 210.3 | 273.0 | 981.2   |
| Syncopation              | 352   | 352         | 19.3   | 217.9 | 297.0 | 995.4   |
| Tension arc              | 426   | 426         | 17.3   | 208.8 | 287.1 | 1,157.0 |
| Tonal center or register | 1,136 | 0           | 2.1    | 20.2  | 29.1  | 115.8   |

Of the 1,842 rhythm-control changes, 134 (7.3 %) take longer than 250 ms, 35 (1.9 %) longer than
500 ms and 5 (0.3 %) longer than 1 s. The slowest is Sixteenth / Heavily varied / Sparse / Active
displacement: Edge → Build, 1,157.0 ms.

**Chromium** (`npm run measure:latency:browser`, run twice). Click to "Phrase ready", in-page
figures, with the wall-clock figure in brackets; both include the Worker round trip and the
engraving.

| Scenario                                                                       | Cold (ms)                   | Warm (ms)               |
| ------------------------------------------------------------------------------ | --------------------------- | ----------------------- |
| Default (Quarter / Slightly varied / Straight / Sparse / Lift)                 | 44.9, 48.9 (138, 162)       | 36.4, 38.5 (70, 111)    |
| Worst case (Sixteenth / Heavily varied / Sparse / Active displacement / Build) | 829.3, 951.4 (1,322, 1,318) | 142.7, 148.0 (209, 209) |

During the worst-case cold generation a click on the theme control applied in 36 ms and 45 ms.

| Starting setting → worst case (control changed)          | Warm-up (ms) | After the change (ms) |
| -------------------------------------------------------- | ------------ | --------------------- |
| Note density: Eighth → Sixteenth                         | 304.6, 313.7 | 813.6, 842.4          |
| Rhythmic variety: Slightly varied → Heavily varied       | 307.9, 297.2 | 759.9, 826.9          |
| Silence density: Conversational → Sparse                 | 236.7, 251.1 | 762.8, 796.6          |
| Syncopation: Occasional offbeats → Active displacement   | 501.7, 532.0 | 786.6, 840.7          |
| Tension: Lift → Build                                    | 305.8, 307.4 | 769.9, 805.1          |
| Register: Middle → High (worst-case rhythm kept)         | 925.4, 778.0 | 192.3, 160.5          |
| Written key: C → C-sharp/D-flat (worst-case rhythm kept) | 794.5, 792.8 | 143.2, 143.2          |

**Main-thread engraving** (`npm run measure:engraving`, run twice; the densest setting, 64 notes
and rests on the staff). In ms:

| Viewport (staff size)        | Run | First generation: longest task (heartbeat gap) | 12 regenerations: tasks ≥ 50 ms | Engraving callback, max | Heartbeat gap, max (median) | 10 resize redraws: heartbeat gap, max (median) |
| ---------------------------- | --- | ---------------------------------------------- | ------------------------------- | ----------------------- | --------------------------- | ---------------------------------------------- |
| 2560 × 1440 (2,462 × 192 px) | 1   | under 50 (53.5)                                | 52                              | 44.1                    | 85.6 (21.3)                 | 32.3 (19.8)                                    |
| 2560 × 1440 (2,462 × 192 px) | 2   | under 50 (40.0)                                | none                            | under 50                | 21.6 (19.5)                 | 20.6 (17.7)                                    |
| 1920 × 1080 (1,822 × 192 px) | 1   | under 50 (39.6)                                | 90, 63, 68                      | 73.0                    | 103.5 (23.8)                | 37.2 (18.4)                                    |
| 1920 × 1080 (1,822 × 192 px) | 2   | under 50 (37.0)                                | none                            | under 50                | 29.6 (20.1)                 | 19.8 (15.7)                                    |

The long tasks of run 1 did not come back in run 2, where no task reached 50 ms at either size;
run 1 is the one after which the load average reached 3.4, so the desktop session likely caused
them. The worst figure of either run is still the one to judge by: 90 ms by `longtask`, 103.5 ms by
the heartbeat.

### Verdicts (reference machine)

**Against the working target (cold worst case under 250 ms in Chromium): missed.** The cold worst
case took 829-951 ms in Chromium, and the first generation after a rhythm-control change up to
842 ms. Warm generations and changes that keep the rhythm setting stay under 200 ms (143-192 ms).
By [chunk 1's rule](../specs/versions/v2/build-plan.md#chunk-1--baseline-checks), a miss stopped the
plan before chunks 8 and 10 until the owner decided. On 2026-09-30 the owner decided that the
250 ms target is, for now, a goal to aim for and not a gate; the deadline below is the gate.

**Against the deadline itself (`rule_look_ahead_deadline`):**

- **3 s window: met, with room to spare.** Cold worst case about 0.95 s, plus four retries at a
  warm worst case each (about 0.15 s): 0.95 + 4 × 0.15 ≈ 1.55 s. The slowest Node setting
  (1,016 ms, before the Worker round trip and engraving) leaves the same margin. The Edge setting
  the cloud run flagged is not slower than Build here.
- **1 s window, phrase 2 during the count-in: met, retries included,** as long as phrase 1 warmed
  the memo, which it does in the same Worker: 0.15 + 4 × 0.15 ≈ 0.75 s. A cold phrase 2 would
  take about 0.95 s, too close to the window to count on.
- **1 s window, regeneration after a rhythm-control change (v2.1): met on the first attempt only.**
  The worst measured case took 842 ms in Chromium, about 160 ms under the window; one retry
  (about 0.15 s more) reaches it, and four retries miss it (about 1.45 s). In Node, 5 of the 1,842
  rhythm changes (0.3 %) took longer than 1 s before engraving. The conflict between the three
  DRAFT atoms chunk 1 named (`rule_look_ahead_deadline`, `req_settings_mutation_flag`,
  `rule_session_change_applies_at_phrase_boundary`) is real, but narrower than on the cloud
  machine: it is the retries, and the few slowest settings, that don't fit.

**Main-thread engraving against the 200 ms scheduler window: under.** The worst main-thread block
was 90 ms by `longtask` (103.5 ms by the heartbeat), in a regeneration during the noisier run;
the quieter run had none of 50 ms or more. A Worker wake-up timer is enough for chunk 10, with
about 100 ms of the window left in the worst case.

**Against the v1 signed-off budget:** whole-catalog cold p90 196.9 ms (under 500 ms), warm p95
28.7 ms in Node (under 250 ms), Chromium worst-case cold 0.95 s (under 2 s): passes.

## v2 baseline (chunk 1, 2026-09-29)

Measured on 2026-09-29 on the v1.0 code (only documentation had changed since the v1.0 tag).

> **Not the reference machine.** These figures come from a cloud container: 4 vCPU Intel Xeon @
> 2.10 GHz, 15 GB RAM, Ubuntu 24.04.4 LTS (Linux 6.18), Node v22.22.2, Chromium 153.0.8010.12
> (the Playwright 1.63.0 headless shell). The product owner's reference machine (12 CPUs), which
> produced every older table in this document, was not available. On the same harness this machine
> is about twice as slow on the cold worst case (2,063 ms here against 990.7 ms there), so the
> owner may want the four commands re-run on the reference machine before deciding. Each run ran
> alone, with no other build or test process on the machine. Load averages (1-minute) before →
> after each run: Node 0.54 → 1.14; Chromium run 1 0.04 → 1.51; Chromium run 2 1.39 → 1.42 and
> engraving 1.31 → 1.04. The last two started seconds after the previous run ended, so their
> starting 1-minute average still carries that run; nothing else was running.

### Node

`npm run measure:latency`. Of the 324 settings, 284 succeed and 40 fail fast with
`no_legal_rhythm_plan` (the documented unsupported rhythm settings, under 101 ms each), as before.

| Node, 284 settings (ms) | median | p90   | p95   | max     |
| ----------------------- | ------ | ----- | ----- | ------- |
| Cold                    | 30.3   | 379.1 | 540.0 | 2,063.2 |
| Warm                    | 3.4    | 26.7  | 44.8  | 160.7   |

43 of the 284 settings take longer than 250 ms cold, and 6 longer than 1 s. No warm generation
takes longer than 250 ms. The five slowest cold settings are all Sixteenth / Heavily varied /
Sparse: Active displacement / Edge 2,063.2 ms, Active displacement / Build 1,859.7 ms, Straight /
Build 1,267.8 ms, Occasional offbeats / Build 1,226.2 ms, Straight / Edge 1,185.4 ms.

Cold p90 by note density × rhythmic variety (ms):

| Density   | Strict | Slightly varied | Heavily varied |
| --------- | ------ | --------------- | -------------- |
| Quarter   | 10.6   | 10.2            | 81.4           |
| Eighth    | 168.4  | 169.0           | 528.9          |
| Sixteenth | 73.2   | 458.7           | 1,226.2        |

**First generation after a one-step change to one setting** (3,102 transitions from the 284
starting settings; 124 land on an unsupported rhythm setting and are left out):

| Changed control (ms)          | n     | memo misses | median | p90   | p95   | max     |
| ----------------------------- | ----- | ----------- | ------ | ----- | ----- | ------- |
| Any rhythm control            | 1,842 | 1,842       | 33.2   | 375.5 | 526.6 | 2,119.4 |
| Note density                  | 352   | 352         | 33.9   | 370.6 | 532.8 | 1,823.8 |
| Rhythmic variety              | 352   | 352         | 27.0   | 363.1 | 473.0 | 1,967.0 |
| Silence density               | 360   | 360         | 36.8   | 382.6 | 544.0 | 1,848.9 |
| Syncopation                   | 352   | 352         | 35.7   | 385.2 | 529.3 | 1,747.6 |
| Tension arc                   | 426   | 426         | 30.7   | 377.6 | 526.6 | 2,119.4 |
| Tonal center or register      | 1,136 | 0           | 3.7    | 24.9  | 41.5  | 280.1   |
| Tonal center (C → C#, B)      | 568   | 0           | 3.8    | 25.7  | 42.9  | 262.1   |
| Register (Middle → Low, High) | 568   | 0           | 3.5    | 23.9  | 40.6  | 280.1   |

Of the 1,842 rhythm-control changes, 278 (15.1 %) take longer than 250 ms, 104 (5.6 %) longer than
500 ms and 34 (1.8 %) longer than 1 s.

The ten slowest transitions all end on a Sixteenth / Heavily varied / Sparse / Active displacement
setting:

| From → to (the control that moved)                                                     | ms      |
| -------------------------------------------------------------------------------------- | ------- |
| Sixteenth / Heavily varied / Sparse / Active displacement: Lift → Build                | 2,119.4 |
| Sixteenth / Sparse / Active displacement / Edge: Slightly → Heavily varied             | 1,967.0 |
| Sixteenth / Heavily varied / Sparse / Active displacement: Edge → Build                | 1,865.8 |
| Sixteenth / Heavily varied / Sparse / Active displacement: Build → Edge                | 1,863.9 |
| Sixteenth / Heavily varied / Active displacement / Build: Conversational → Sparse      | 1,848.9 |
| Heavily varied / Sparse / Active displacement / Build: Eighth → Sixteenth              | 1,823.8 |
| Sixteenth / Sparse / Active displacement / Build: Slightly → Heavily varied            | 1,806.1 |
| Heavily varied / Sparse / Active displacement / Edge: Eighth → Sixteenth               | 1,802.2 |
| Sixteenth / Heavily varied / Sparse / Edge: Occasional offbeats → Active displacement  | 1,747.6 |
| Sixteenth / Heavily varied / Sparse / Build: Occasional offbeats → Active displacement | 1,736.0 |

What makes a generation cold after a change:

- **Any change to a rhythm control** — note density, rhythmic variety, silence density,
  syncopation or tension arc — makes the next generation cold, every time. The memo holding the
  previous setting does not help: its figures match the cold figures of a fresh memo above. The
  cost depends on the setting the change lands on, not on which control moved.
- **A change to tonal center or register** keeps the rhythm setting, so the next generation is a
  memo hit and costs what a warm generation costs. The same holds for every other control outside
  the rhythm memo key (collection, harmonic motion, contour, leapiness, arpeggio chaos): they do not
  enter the key either.

### Chromium

`npm run measure:latency:browser`, run twice. Click to "Phrase ready", in-page figures, with the
wall-clock figure in brackets; both include the Worker round trip and the engraving.

| Scenario                                                                       | Cold (ms)                       | Warm (ms)               |
| ------------------------------------------------------------------------------ | ------------------------------- | ----------------------- |
| Default (Quarter / Slightly varied / Straight / Sparse / Lift)                 | 72.7, 78.1 (175, 186)           | 31.4, 34.6 (83, 86)     |
| Worst case (Sixteenth / Heavily varied / Sparse / Active displacement / Build) | 1,441.4, 1,432.6 (1,887, 1,868) | 233.4, 254.1 (260, 339) |

During the worst-case cold generation a click on the theme control applied in 87 ms and 95 ms
(under the 200 ms the spec asserts).

**First generation after a one-control change into the worst case.** Each row is a fresh page
(one Worker, one empty memo). The page first generates the starting setting ("warm-up"), then one
control is changed through the UI and the next generation is timed.

| Starting setting → worst case (control changed)          | Warm-up (ms)     | After the change (ms) |
| -------------------------------------------------------- | ---------------- | --------------------- |
| Note density: Eighth → Sixteenth                         | 524.0, 596.6     | 1,296.2, 1,470.8      |
| Rhythmic variety: Slightly varied → Heavily varied       | 518.1, 579.9     | 1,306.5, 1,568.4      |
| Silence density: Conversational → Sparse                 | 507.1, 457.1     | 1,272.9, 1,325.9      |
| Syncopation: Occasional offbeats → Active displacement   | 939.6, 1,034.2   | 1,530.6, 1,589.4      |
| Tension: Lift → Build                                    | 611.6, 619.6     | 1,369.3, 1,346.9      |
| Register: Middle → High (worst-case rhythm kept)         | 1,410.3, 1,365.0 | 236.3, 256.5          |
| Written key: C → C-sharp/D-flat (worst-case rhythm kept) | 1,611.1, 1,295.0 | 237.0, 241.0          |

The worst case after a rhythm-control change is 1,589.4 ms; after a register or key change,
256.5 ms, the same as a warm worst-case generation.

**The older wall-clock figures overstate long cycles.** The wall-clock column lands on
Playwright's polling steps (about 850, 1,360 and 1,870 ms) whatever the real duration: for example
1,296 ms in the page was read as 1,356 ms, and 457 ms as 866 ms. The reference machine's 823 ms
worst-case cold figure below was measured the same way, so the real figure there may be up to
about 500 ms lower.

### Main-thread engraving

`npm run measure:engraving`, the densest setting (Sixteenth / Strict / Sparse / Straight / Edge,
64 notes and rests on the staff, 58 of them notes on average). In ms:

| Viewport (staff size)        | First generation: longest task (heartbeat gap) | 12 regenerations: tasks ≥ 50 ms | Engraving callback, max (median) | Heartbeat gap, max (median) | 10 resize redraws: heartbeat gap, max (median) |
| ---------------------------- | ---------------------------------------------- | ------------------------------- | -------------------------------- | --------------------------- | ---------------------------------------------- |
| 2560 × 1440 (2,462 × 263 px) | 83 (93.2)                                      | none                            | 33.7 (18.8)                      | 42.9 (31.5)                 | 88.0 (22.9)                                    |
| 1920 × 1080 (1,822 × 263 px) | 56 (66.6)                                      | none                            | 33.2 (under 5)                   | 42.1 (27.9)                 | 29.2 (20.6)                                    |

- No regeneration or resize redraw produced a main-thread task of 50 ms or more, at either size.
  The longest engraving callback was 33.8 ms (in a 2560 × 1440 resize redraw).
- The longest main-thread block of the whole run was the first generation in a fresh page: 83 ms at
  2560 × 1440 (93.2 ms by heartbeat). That task is the Worker's reply, which on the first phrase
  also mounts the score and engraves it with code that has not run before. In a session, phrase 1
  is on screen before Start, so this first engraving happens before any sound is scheduled.
- The one 88.0 ms heartbeat gap in a resize redraw comes from the whole page being laid out again
  for a new window width, which does not happen during a session unless the window is resized.
- Generation adds nothing to the main thread: the Worker's reply stayed under 50 ms after the first
  phrase. The click-to-ready cycle for these phrases was 54-60 ms (median).

### Verdicts

**Against the working target (cold worst case under 250 ms in Chromium): missed.** The target is a
quarter of one bar at 240 BPM (one bar lasts 1 s). The cold worst case measured 1,432-1,441 ms in
Chromium on this machine, and the first generation after a rhythm-control change up to 1,589 ms.
Both miss, and the target misses even on the reference machine's older, overstated 823 ms. These
figures come from a cloud virtual machine, and the product owner decided on 2026-09-29 that no
performance figure from a virtual machine gates the build plan: **they are recorded for reference
only, stop no chunk, and the check is re-run on a real computer.** Warm generations
and changes that keep the rhythm setting (tonal center, register) stay at or around 250 ms in the
worst case (233-257 ms here).

**Against the deadline itself (`rule_look_ahead_deadline`)** — a separate question from the working
target. The rule: each look-ahead phrase must be generated **and** engraved before it is due. At
240 BPM that is normally 3 bars, 3 s, after it is requested; it is 1 bar, 1 s, for phrase 2 (made
during the one-bar count-in) and, from v2.1, for a phrase regenerated after an automatic settings
change. Up to four retries after a failed attempt share that same window. Only the Chromium
click-to-"Phrase ready" figures include engraving; the Node figures do not. On this machine:

- **3 s window: met for the setting measured in Chromium, not shown for every setting.** The
  Chromium worst case (Sixteenth / Heavily varied / Sparse / Active displacement / Build) took
  1.44 s cold. A retry after a failed attempt runs on the same rhythm setting, which the first
  attempt has already put in the memo, so each retry costs about a warm worst case, about 0.25 s:
  1.44 + 4 × 0.25 ≈ 2.5 s, still inside 3 s, with about 0.5 s to spare. But the Node run found
  slower settings on this machine, before engraving and the Worker round trip: the same setting
  with Edge tension at 2,063 ms cold, and a change into it at 2,119 ms. With four retries that
  comes to about 3.1 s, over the window. Node and Chromium figures don't compare directly (on the
  Build setting, Chromium was faster than Node here), so whether every supported setting meets the
  3 s window needs the Edge setting measured in Chromium.
- **1 s window, phrase 2 during the count-in: met, if phrase 1 warmed the memo.** Phrase 2 has the
  same settings as phrase 1, which was generated in the same Worker before Start, so phrase 2 is a
  warm generation: at most about 0.25 s. It would miss if phrase 2 were cold (1.44 s), and, in the
  worst case, if all four retries were needed (0.25 + 4 × 0.25 ≈ 1.25 s).
- **1 s window, regeneration after a settings change (v2.1): missed.** A rhythm-control change is
  always cold, and the worst measured case took 1.59 s in Chromium. In Node, 1.8 % of the one-step
  rhythm changes took longer than 1 s even before engraving and the Worker round trip. Changes that
  keep the rhythm setting (tonal center, register and the other non-rhythm controls) fit easily.

**Main-thread engraving against the 200 ms scheduler window: under.** The longest main-thread task
while engraving the densest phrase on the largest staff was 83 ms by `longtask` (93.2 ms by the
heartbeat), and that was the first phrase in a fresh page; later phrases stayed under 50 ms (at
most 42.9 ms by the heartbeat). So moving the scheduler's wake-up timer into a Web Worker is enough
here. The reasoning: a timer in a Worker wakes on time even while the main thread is busy, but if
the scheduling work itself (queuing the next notes with the audio clock) then runs on the main
thread, it has to wait for the running main-thread task to finish. That is harmless as long as
every main-thread task is shorter than the look-ahead window, because notes already queued keep
playing on the audio thread and the late wake-up still queues the next notes before they are due. If
a single main-thread task could exceed 200 ms, a Worker timer alone would not guarantee on-time
scheduling, and the scheduling itself would have to move off the main thread too. Measured here,
the worst block leaves about 100 ms of the 200 ms window. Limits of this check: one desktop machine
(not the reference machine, not a phone), a headless Chromium, 1× device pixel ratio, and only
engraving on the main thread: no audio, MIDI or other session work was running.

**Against the v1 signed-off budget,** for the record: on this machine the whole-catalog cold p90 is
379.1 ms (under 500 ms), warm p95 44.8 ms in Node (under 250 ms) and the Chromium worst-case cold
1.44 s (under 2 s), so the v1 budget below still passes here.

### Chunk 7 reference run (2026-09-29)

One `npm run measure:latency` run on 2026-09-29, after the generator learned to continue from the
phrase before (carry-in). The harness generates without carry-in, the path whose output is
byte-identical to v1, so it measures that path only; generation with carry-in is not covered by
it. Same kind of cloud container as the chunk 1 baseline (4 vCPU, Node v22.22.2), **shared with
another chunk's work while it ran**: 1-minute load average 5.0 before and 2.7 after. Figures are
for reference only and gate nothing (the owner's rule for virtual machines, above).

| Node, 284 settings (ms) | median | p90   | p95   | max     |
| ----------------------- | ------ | ----- | ----- | ------- |
| Cold                    | 29.5   | 316.0 | 506.4 | 1,745.8 |
| Warm                    | 3.6    | 23.7  | 35.4  | 206.6   |

The same 40 settings fail fast with `no_legal_rhythm_plan`. 39 settings take longer than 250 ms
cold and 5 longer than 1 s; no warm generation takes longer than 250 ms. The slowest cold setting
is again Sixteenth / Heavily varied / Sparse / Active displacement / Edge.

## Measured results (Node, v2 catalog, reference machine)

Measured on the reference machine on branch `iss004-rhythmic-variety` (fix round 1), machine load
~0.3-1.8 (12 CPUs, mostly idle). Of the 324 settings, 284 succeed and 40 fail with
`no_legal_rhythm_plan` — exactly the unsupported-rhythm-setting combinations documented in
`src/domain/controls/unsupported-rhythm-settings.ts` (6 blocked Strict settings + 4 blocked
Slightly-varied settings, × 4 tension arcs = 40; Heavily varied blocks none). Unsupported settings
fail fast (all under a few ms) before any search, so they are excluded from the latency statistics
below, which cover only the 284 successful settings.

| Node (ms) | median | p90   | p95   | max   |
| --------- | ------ | ----- | ----- | ----- |
| Cold      | 17.1   | 185.8 | 260.1 | 990.7 |
| Warm      | 1.9    | 18.1  | 27.8  | 111.4 |

5 slowest cold settings:

| Setting                                                 | Cold (ms) |
| ------------------------------------------------------- | --------- |
| Sixteenth / Heavily varied / Sparse / ... (slowest)     | 990.7     |
| Sixteenth / Heavily varied / Sparse / ... (2nd slowest) | 989.4     |
| Sixteenth / Heavily varied / ... (3rd slowest)          | 691.7     |
| Sixteenth / Heavily varied / ... (4th slowest)          | 688.5     |
| Sixteenth / Heavily varied / ... (5th slowest)          | 612.9     |

All five slowest settings are Sixteenth density under Heavily varied rhythmic variety: widening the
variety band (see `docs/module_rhythm_variety_grammar.atom.md`) most enlarges the Sixteenth beat-
cell catalog, which is already the largest catalog at Strict.

Cold p90 by note density × rhythmic variety (ms), the 3×3 breakdown of the table above:

| Density   | Strict | Slightly varied | Heavily varied |
| --------- | ------ | --------------- | -------------- |
| Quarter   | 4.4    | 5.2             | 59.8           |
| Eighth    | 82.4   | 83.9            | 304.9          |
| Sixteenth | 24.0   | 226.6           | 688.5          |

Quarter and Eighth density stay fast at every variety level; Sixteenth grows sharply as the variety
band widens, because Sixteenth's beat-cell catalog is already the richest of the three densities
before any widening. This is expected and is the reason the whole-catalog p90 (which mixes all nine
density × variety cells) still comfortably passes the 500 ms budget while the single worst cell
(Sixteenth × Heavily varied, cold p90 688.5 ms) exceeds it on its own — see
[Latency budget](#latency-budget-signed-off) below for how that reconciles.

## Browser (Chromium)

Reference machine, same ISS-004 round as the Node table above; wall-clock figures only (see
[Method](#method) for why long wall-clock figures overstate the cycle). Measured by
`npm run measure:latency:browser` (Playwright, Chromium, production preview build).
Each scenario clicks the primary action and times until the `generation-status` live region reads
"Phrase ready", so the figures include the Worker round trip, boundary re-validation, the
written-notation transform, and VexFlow engraving. Cold is the first generation for that rhythm
setting in a fresh page (empty memo in the Worker); warm is the following Regenerate (memo hit, new
seed).

| Scenario                                                                                         | Cold (ms) | Warm (ms) |
| ------------------------------------------------------------------------------------------------ | --------- | --------- |
| Default (Quarter / Slightly varied (the default) / Straight / Sparse / Lift)                     | 120       | 82        |
| Worst case (Sixteenth / Heavily varied / Sparse / Active displacement / Build, 1,797 candidates) | 823       | 228       |

The default scenario is `Slightly varied`, not `Strict`: at Quarter density, `Slightly varied`'s
candidate domain (318 validator-accepted candidates, summed across the supported silence x
syncopation x tension-arc settings) is larger than `Strict`'s (184), per the prefilter-soundness
table in `specs/archive/v1/iss004-feasibility-review.md` §3.

Responsiveness: during the worst-case cold generation, a click on the theme control applied the new
`data-theme` attribute in 34 ms (the spec asserts under 200 ms). Generation runs off the main
thread, so the workspace stays interactive while a cold rhythm domain is materialized.

## Latency budget (signed off)

The product owner signed off this budget on 2026-09-24. It is checked against the whole v2 catalog,
not any single density × variety cell:

- **Warm (memo hit) generation:** ≤ 250 ms p95 in Chromium on the reference machine.
- **Cold first generation for a rhythm setting:** ≤ 500 ms p90 across the whole catalog, and the
  browser worst case stays within 2 s.
- **Regression rule:** any measured regression of warm p95 above 250 ms, cold p90 above 500 ms
  (whole catalog), or browser worst-case cold above 2 s fails the budget.

Result against the v2 catalog measured above:

- Whole-catalog warm p95 = 27.8 ms in Node (well under 250 ms; the Chromium default-scenario warm
  figure of 82 ms is also comfortably under budget).
- Whole-catalog cold p90 = 185.8 ms in Node (under the 500 ms bound).
- Browser worst case (Sixteenth / Heavily varied / Sparse / Active displacement / Build) cold =
  823 ms (under the 2 s bound).
- **Honest exception:** the single slowest density × variety cell, Sixteenth × Heavily varied
  alone, has a cold p90 of 688.5 ms — above the 500 ms figure if that cell were judged in isolation.
  The budget is defined and signed off against the whole catalog's p90, not any individual cell, and
  the whole catalog passes; this cell is called out here so the exception is not hidden by the
  aggregate number.

Out of scope for this budget: precomputed rhythm domains, bounded-prefix ranking, and other changes
to what the enumeration yields. Pre-warm is not a precomputed domain: the Worker builds the domain
at run time from the grammar, exactly as a cold generation would, only earlier, and its output is
the same.

## Historical: rhythm-mvp-v1 measurements

The tables and narrative below describe the retired `rhythm-mvp-v1` catalog (144 settings: note
density Quarter/Eighth/Sixteenth/**Mixed**, no rhythmic-variety control), measured before ISS-004
replaced Mixed density with the rhythmic-variety control. They are kept only as a historical record
of the enumeration-speed-package work and the tension-binding correction; they do not describe the
current catalog and are not checked against the current budget.

Of the 144 v1 settings, 114 succeeded and 30 failed, identically before and after the enumeration
speed package:

- **24 `no_legal_rhythm_plan`** — exactly the 6 constant unsupported-rhythm-settings (as they stood
  under v1) × 4 tension arcs.
- **6 `no_legal_pitch_plan`**, specific to this measurement's fixed pitch context (Middle register,
  `bb-tenor`, C Major/Gentle diatonic, Arch/Shaped/Predictable, tempo 90): Eighth/Breath-heavy/
  Straight/Edge; Eighth/Breath-heavy/Occasional offbeats/Build; Eighth/Breath-heavy/Occasional
  offbeats/Edge; Eighth/Breath-heavy/Active displacement/Build; Eighth/Breath-heavy/Active
  displacement/Edge; Mixed/Breath-heavy/Active displacement/Edge. The later tension-binding
  correction fixed all six (see [below](#tension-binding-correction-v1)); 120 settings now succeed
  and only the 24 `no_legal_rhythm_plan` settings fail.

Latency across the 114 successful v1 settings, measured back to back on the reference machine at
`be9128b` (Step 9, before) and with the enumeration speed package (after). The Step 9 run
originally recorded here (cold median 121.1 / p90 1199.7 / p95 5268.4 / max 16782.0 ms) was on a
more loaded machine; the "before" row is a fresh re-measurement for a like-for-like comparison.

|                  | median | p90    | p95    | max     |
| ---------------- | ------ | ------ | ------ | ------- |
| Cold before (ms) | 71.6   | 1065.2 | 4025.3 | 11394.4 |
| Cold after (ms)  | 36.3   | 219.2  | 316.1  | 689.5   |
| Warm before (ms) | 3.0    | 23.8   | 34.9   | 56.2    |
| Warm after (ms)  | 2.6    | 23.5   | 34.7   | 56.6    |

5 slowest cold v1 settings after the speed package:

| Setting                                        | Cold (ms) | Warm (ms) |
| ---------------------------------------------- | --------- | --------- |
| Mixed / Sparse / Active displacement / Build   | 689.5     | 56.6      |
| Mixed / Sparse / Active displacement / Edge    | 684.4     | 55.9      |
| Mixed / Sparse / Occasional offbeats / Build   | 373.7     | 51.4      |
| Mixed / Sparse / Occasional offbeats / Edge    | 365.5     | 50.3      |
| Mixed / Sparse / Active displacement / Settled | 334.1     | 23.5      |

Before the package the slowest were the four Mixed + Active displacement Build/Edge settings with
Conversational or Sparse silence, at 10.6-11.4 s cold. The 30 unsupported/no-plan settings are
fast in both cases (cold max 577.1 ms before, 200.6 ms after; warm under 2 ms): they fail before
any expensive search.

### Browser (Chromium), v1

Measured by `npm run measure:latency:browser` on the v1 catalog. Two runs each on the reference
machine:

| Scenario                                                         | Cold before | Cold after | Warm before | Warm after |
| ---------------------------------------------------------------- | ----------- | ---------- | ----------- | ---------- |
| Default (Quarter / Straight / Sparse / Lift)                     | 96, 110     | 106, 106   | 122, 119    | 83, 79     |
| Worst case (Mixed / Conversational / Active displacement / Edge) | 9371, 9376  | 324, 321   | 74, 68      | 86, 73     |

(All times in ms.) The browser scenario is the Step 9 worst case; after the package the slowest
Node setting is Mixed / Sparse / Active displacement / Build (689.5 ms cold in Node).

Responsiveness: during the worst-case cold generation, a click on the theme control applied the new
`data-theme` attribute in 32-33 ms after the package (31-32 ms before; the spec asserts under 200
ms). Generation runs off the main thread, so the workspace stays interactive while a cold rhythm
domain is materialized.

### Tension-binding correction (v1)

The signed-off tension-binding correction (rests allowed between a figure and its target within
the documented `maximumResolutionDelay`, and between a preparation and its figure; see
[pitch-planner-validation.md](music/pitch-planner-validation.md#neutral-and-jazz-vocabulary))
changes output, so it was re-measured back to back against `eeef500`, two runs each, on a quiet
reference machine. The six former `no_legal_pitch_plan` settings now succeed, cold 5-58 ms and
warm under 2 ms, so the successful set grows from 114 to 120.

| Node (ms)                               | median     | p90          | p95          | max          |
| --------------------------------------- | ---------- | ------------ | ------------ | ------------ |
| Cold before (114 successes)             | 39.8, 40.0 | 230.5, 238.8 | 346.6, 342.3 | 741.2, 758.7 |
| Cold after (120 successes)              | 36.5, 38.2 | 181.6, 185.9 | 307.9, 313.9 | 766.7, 768.1 |
| Cold after, same 114 settings as before | —          | 230.6, 231.0 | 335.3, 350.3 | 766.7, 768.1 |
| Warm before (114 successes)             | 2.7, 3.1   | 23.9, 27.0   | 35.7, 35.7   | 56.2, 54.8   |
| Warm after (120 successes)              | 2.4, 2.6   | 23.8, 25.0   | 35.0, 28.2   | 56.4, 55.6   |

The lower after-p90 comes mostly from adding six fast settings; over the same 114 settings the
figures are unchanged within run-to-run noise. The slowest setting is still Mixed / Sparse /
Active displacement / Build (741-768 ms cold), dominated by rhythm enumeration, which the
correction does not touch. In Chromium (`npm run measure:latency:browser`), before → after: default
cold 110, 99 → 114, 105 ms and warm 77, 81 → 71, 74 ms; worst-case cold 316, 323 → 326, 324 ms and
warm 81, 86 → 86, 83 ms; theme response 33-34 → 32-33 ms.

### Enumeration speed package (v1)

The cold worst case was dominated by the Step 6 rhythm-domain enumeration. The speed package makes
that enumeration and the pitch search cheaper without changing any output: the Mixed-density
gesture skip (now generalized to `gestureCannotReachShare` for the full v2 rhythmic-variety
catalog; see `docs/music/rhythm-phrase-structure.md`) and `quickRejectRhythmCandidate` prefilter,
per-expansion transform/selector memos, freezing only yielded rhythm candidates, reusing the
no-plan probe's iterator, computing rhythm identity once, and a pitch search that caches per-state
candidate orderings and tie keys and only freezes the returned phrase (see
`docs/music/rhythm-phrase-structure.md` and `specs/generative-process.md`). Byte identity was
checked over seeds 1-3 × all 144 v1 settings and a 2,880-case differential (outcome hash, kind,
fuel): 0 mismatches. The `rhythm-mvp-v1` manifest and the Step 9 golden fixture are unchanged.
