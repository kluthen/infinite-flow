# v4 — Accompaniment with Roles

Status: direction (2026-09-25; the rhythm ratios and the rhythm editor moved here from v3
2026-10-07, D211; v4.0's scope ruled 2026-11-22, D553: Tone.js and accompaniment with roles, the
other items moved to v5; the lexicon API moved to v3.4, D555; revising the prerequisites noted as
v4.0's first task 2026-11-24, D575; v4.0's spec session opened 2026-11-24, the prerequisites
revised, D583, and three drafts started; the owner's rulings and master spec v1.0 the same day,
D585–D595; the master spec approved the same day, D596; `v4.0.0` tagged on branch `release-v4.0`
2026-12-04 with its wave 5 and release gate still open, D636; v4.1 released as 4.1.0 and archived
the same day). "v4+" is the
user's placement. The owner expects v4.0 to be this app's last update most probably (D552, a
direction; [O314](../../open-questions.md#after-v34-the-split-and-this-apps-horizon-o313)).

## Drafts (2026-11-24)

- [Accompaniment roles](accompaniment-roles.md): what the player hears and controls; the roles,
  choosing them, the display, responding.
- [Arranger](arranger.md): the multi-voice representation, the arranger, playing, exports,
  keeping, blast radius.
- [Sound library](sound-library.md): the spike, Tone.js's integration, the sound ban's rewording.
- **[Master spec v1.0.3](master-spec.md)** (2026-11-24, D595; v1.0.1 after the intent
  ingestion, D597–D600, nothing approved changed; v1.0.2 during wave 1, D604, D605; v1.0.3
  during wave 2, D607–D609: phones gate nothing, the spike chose plain Web Audio with a small
  AudioWorklet): consolidated from the drafts below after the owner's rulings (D585–D594); it
  wins where they differ, the sound library draft's Tone.js integration included. Approved by
  the owner (D596).
- **[Build plan v4](build-plan.md)** (2026-12-01): four waves, eleven chunks, from the master
  spec and the design set (ux D499–D507); approved (D601). Wave 1 is merged; one chunk is open
  at a time, and wave 2 runs 8, 6, 7 (D606); chunk 6 builds plain Web Audio (D608).
- Open questions: none; O322 closed with D608 and O317–O321 are ruled (D585–D589).
- Foundations: [prerequisites](../prerequisites.md), revised for v4.0 (D583); K is the urgent one.
- **v4.0's open work** (D632, D636): `v4.0.0` is tagged on branch `release-v4.0` at 5a674cb4 and
  marks v4.0 as it stood. Its wave 5 (chunk 11b), gates HT, L1, M5 and P5 and its release gate
  (final release notes, release sync) were not run and stay open there, as a later v4.0.x or
  folded into later work, to settle with the owner. v4.0's master spec, build plan and wave log
  stay here, live; the build plan on `release-v4.0` does not record the tag yet.
- **v4.1 is released** (see [below](#v41--review-and-refactoring-released-410)).

## v4.1 — review and refactoring (released, 4.1.0)

Tagged `v4.1.0` on `main` at a84238f9 on 2026-12-04 (D636), from the
[post-v4.0 review](../../../docs/review/post-v4.0-review.md). It changed no behaviour: every seed
gives the same phrase, the staff draws the same, every asset stays precached, no data version
moved, both byte budgets stayed. Evidence: the
[release notes](../../../docs/release/v4.1-release-notes.md). Its master spec, build plan and wave
log are archived in [archive/v4/](../../archive/v4/README.md). What it settled that still holds:

- **The generation worker's rhythm memo is a size-bounded least-recently-used cache**, which
  replaces the premise that it never evicts; eviction costs latency, never output
  ([generative process §8](../../generative-process.md)).
- **Jam's host wiring is not in the first load**; the database upgrade steps load only when an
  upgrade is due; the notation fonts are files, subset to the symbols the app draws.
- **Compression is served by this app's own nginx container from precompressed `.br` and `.gz`
  files**, never by the shared Caddy, and deployed only on the owner's go.
- **The pregeneration end-to-end lane is a Playwright project** in the same run, once per gate.
- **The lexicon's player-visible text carries no internal reference**: no decision, question or
  issue ID and no source-file path, kept out by a test.
- **Branch `perf-investigation` is deleted**; its variant B, which changes what a seed gives, is
  not adopted.

Still open after the tag:

- **Deploy (gate DEP):** the VPS runs the precompressed image on the owner's go; the shared Caddy
  is not changed.
- **VexFlow stays at 5.0**; its 5.11 upgrade is parked until it brings something the app uses, on
  kept branch `v4.1-c8b-vexflow-5.11` (commits 4af60deb, 3eaddbf4). 5.11's chord kerning needs
  the font named "Bravura", which the OFL Reserved Font Name forbids for our subset.
- **TypeScript 7** waits until vue-tsc (Vue Language Tools v4, expected with TypeScript 7.1) and
  typescript-eslint support it; Vue 3.6 waits for a stable release.
- **Tracked issues:**
  [ISS-022](../../../issues/ISS-022_20261203_my_instrument_sweep_fails_at_once.md) (the My
  instrument sweep fails at once) and
  [ISS-023](../../../issues/ISS-023_20261204_lexicon_stale_chord_app_facts.md) (stale chord facts
  in the lexicon).
- The review's later candidates, for the owner to add if wanted, are listed in the archived
  master spec's [§5](../../archive/v4/master-spec-v4.1.md#5-not-in-v41).

## Settled direction

- **v4.0's scope** (D553): the owner, 2026-11-22: "keep tonejs and accompaniment with roles on
  v4.0". v4.0 holds the two items below and nothing else.
- **The player plays the lead only** (D580): the owner, 2026-11-24: "we still expect the player
  only to play the lead role". Every accompaniment voice is a system voice.
- **Today the other sounds have no display beyond volume and on/off** (D581), with the precisions
  in [accompaniment roles §3](accompaniment-roles.md#3-today-as-built-d581). Whether v4.0 keeps it
  so was O320: no score display, a playing light per part (D588).
- **Instrument selection is locked in v4.0** (D590): no setting shows a part's sound; each sound is
  data behind the sound-roles seam, for the game to expose.
- **Accompaniment with side instruments** that have distinct roles: **highlighting,
  contrasting and responding** to the player's line. This goes beyond v2's rudimentary bass and
  chord backing.
- It is the first step from one line to several system voices, which is also the foundation of
  the [endgame](../../vision/endgame.md)'s companions and antagonists.
- **A software sound library (Tone.js, or a comparable one) for the system voices** _(owner,
  2026-10-01; in v4.0 since D553; which library is settled by a spike at the start of v4)_.
  - Why: several voices with distinct timbres, and drums, need more than v2's raw Web Audio
    oscillators (a bass triangle and chord sines). The sound stays fully software-generated:
    synths (`PolySynth`, `FMSynth`, `MembraneSynth`, `NoiseSynth`, `MetalSynth`) and effects,
    no samples and no audio assets.
  - Constraints to keep:
    1. Our look-ahead scheduler and audio clock stay the only timing source: use the
       library's instruments and effects, never its `Transport`.
    2. One shared `AudioContext` with the click and the mix.
    3. The library is dynamic-imported at session start, not in the main bundle.
    4. Re-measure latency and CPU with its nodes in the path, on the phone too (reverb is the
       heaviest); the v2 latency goal still holds.
    5. `verify:boundaries` keeps its no-sample and no-audio-asset rules.
    6. The MIDI and MusicXML exports stay on the pure renderer in `src/domain/backing/`.
  - Prepare in v2/v3 at no cost: keep the voice list behind the `audio-ports.ts` seam (until
    v3.2, `BackingVoice` is `'bass' | 'chord'`). v3.2's guide playback does it (spec D490, D491;
    [Part C §C19.6](../v3/master-spec.md#c196-how-it-is-built-and-v4), built by
    [chunk 40](../v3/build-plan-v3.2.md#chunk-40--the-guide-playback)): sound roles, each role's
    voice a data entry, the mix's gains by channel, and one Web Audio part, the bus's note
    sounding. The owner wants those layers kept in v4: the spike replaces only that part.
  - Related: O57, the backing's voicing and timbre listening test
    ([open questions](../../open-questions.md)).

## Moved to v5 (D553)

The owner, 2026-11-22: "ok move rhythm ratio and editors, etc to v5", the "etc" confirmed the
same day as the wider rhythm mutation options and the whole-file seed. Their record is now in
[v5+](../v5-plus/README.md#moved-from-v4-d553):

- the whole-file seed (placed here as a proposal until D553);
- the rhythm ratios and the rhythm editor, with the Custom note density (moved here from v3 by
  D211, recorded D175; open: O100–O102);
- the wider rhythm mutation options (D232).

## Moved to v3.4: the lexicon API (D555)

Planned here or in v5 until 2026-11-22 (D395); the owner then put it in v3.4: "lexicon is for this
version". Its record is in v3.4's [lexicon page §9](../v3/lexicon-page.md#9-step-two-the-lexicon-api-d555).

## Depends on

- v2's backing and audio timing.
- Early building blocks: [prerequisites.md](../prerequisites.md), revised for v4.0 against v3.4's
  structural review (D575, D583): K, the multi-voice representation, is the one urgent foundation,
  proposed in [§2 K](../prerequisites.md#k-multi-voice-representation).
