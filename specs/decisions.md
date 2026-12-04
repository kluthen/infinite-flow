# Decisions

Status: draft v2.160

Append-only record of settled decisions. Earlier logs are archived verbatim:

- D1–D46 (first release): [archive/v1/decisions-D1-D46.md](archive/v1/decisions-D1-D46.md)
- D47–D71 (2026-09-25 persona and vision session):
  [archive/2026-09-25-personas-and-vision/decisions-D47-D71.md](archive/2026-09-25-personas-and-vision/decisions-D47-D71.md)
- D72–D108 (v2 spec consolidated: v2.0–v2.3, from the v1.0 gate close through the rolling-phrase
  spec): [archive/v2/decisions-D72-D108.md](archive/v2/decisions-D72-D108.md)
- D109–D207 (v2 design and build, through the v2.0 release gate):
  [archive/v2/decisions-D109-D207.md](archive/v2/decisions-D109-D207.md)
- D208–D227 (the v2.0 release record, v3's direction, and the v3.0 drafts, master spec and
  design): [archive/v3/decisions-D208-D227.md](archive/v3/decisions-D208-D227.md)
- D252–D258 (the wave-level build workflow and the v3.0 wave-1 rulings):
  [archive/v3/decisions-D252-D258.md](archive/v3/decisions-D252-D258.md)
- D290–D343 (the v3.0 build, through the v3.0 release gate):
  [archive/v3/decisions-D290-D343.md](archive/v3/decisions-D290-D343.md)
- D228–D231 (the owner's first rulings on v3.1's presets and their key and mode restriction):
  [archive/v3/decisions-D228-D231.md](archive/v3/decisions-D228-D231.md)
- D353–D388 (the v3.1 build, from the design's approval to the owner's acceptance at wave 5):
  [archive/v3/decisions-D353-D388.md](archive/v3/decisions-D353-D388.md)
- D390–D391 (v3.1's wave-5 sign-offs and hand checks H1 and H2):
  [archive/v3/decisions-D390-D391.md](archive/v3/decisions-D390-D391.md)
- D232–D251 (v3.2's drafts, master spec Part C v1.0 and its approval, with v3.1's last
  precisions): [archive/v3/decisions-D232-D251.md](archive/v3/decisions-D232-D251.md)
- D392 (v3.1's release gate, run without hand checks H3–H5):
  [archive/v3/decisions-D392.md](archive/v3/decisions-D392.md)
- D396–D405 (v3.1's release sync, go, archive and closed hand checks; v3.2's Jam re-scope):
  [archive/v3/decisions-D396-D405.md](archive/v3/decisions-D396-D405.md)
- D407–D509 (the v3.2 build, from the approved Part C v1.2 through wave 7 and the guide playback):
  [archive/v3/decisions-D407-D509.md](archive/v3/decisions-D407-D509.md)
- D261–D288 (v3.3's direction, the chord research, master spec Part D's answers and its planning
  answers): [archive/v3/decisions-D261-D288.md](archive/v3/decisions-D261-D288.md)
- D349–D352 (the v3.1–v3.3 plan migrations and the merge of branch `plan-migration`):
  [archive/v3/decisions-D349-D352.md](archive/v3/decisions-D349-D352.md)
- D511–D520 (Part D refreshed against v3.2 as built; the owner's approval of v3.3):
  [archive/v3/decisions-D511-D520.md](archive/v3/decisions-D511-D520.md)
- D524–D536 (v3.2's archive; the v3.3 build, from gates I0 and C1 through wave 4's gate):
  [archive/v3/decisions-D524-D536.md](archive/v3/decisions-D524-D536.md)
- D389 (v3.4 opened as a structural review, the last v3 milestone):
  [archive/v3/decisions-D389.md](archive/v3/decisions-D389.md)
- D393–D395 (the lexicon page added to v3.4, its one source, and the lexicon API placed later):
  [archive/v3/decisions-D393-D395.md](archive/v3/decisions-D393-D395.md)
- D544–D574 (v3.3's archive; v3.4's rulings, from the owner's first ones and his delegation to the
  wave driver through the structural review's report):
  [archive/v3/decisions-D544-D574.md](archive/v3/decisions-D544-D574.md)

Archived IDs keep their meaning and may be cited anywhere. Their content is now stated as settled
fact in the live documents (see the [archive index](archive/README.md) and each milestone
folder's README, such as [archive/v3/README.md](archive/v3/README.md)). New IDs come from
`doc-ids next spec D`.

Live here: D259–D260 (style packs, planned with no version, and the sound ban; merged from branch
`v4-accompaniment-research`); D344–D348 (the v3.0 release and its v3.0.x notes, still open); D406 (Jam's four answers,
provisional until the owner's checks after the `3.2.0` tag); D521–D523 (v3.2's release as built,
its contract as built and its go, whose checks after the tag are still open); D537–D542 (the
figure restated from M3's deciding runs, the endings-on-the-seventh ruling kept for a later
version, and v3.3's release before its hand and listening checks, which follow the `3.3.0` tag);
D575 (the build plan's open points after the structural review, whose revision of
`prerequisites.md` is `spec-writer`'s first task when v4.0's master spec starts); D576–D577
(`NotationError` in chunk 6, and O230's close); D578 (v3.4 tagged before H1, which follows the
`3.4.0` tag with the lexicon four's STABLE promotion); and D579 (v3.4 released and archived).
D289, D525, D543 and D566 are unused; so are the IDs within the archived range D407–D509 that its
archive notice lists.

## Decision Log

- **D259 (2026-10-11): style packs are recorded as planned, version not yet assigned.** The
  owner's call: keep the style-pack plan and the reasoning behind it in the
  [roadmap](roadmap.md#planned-version-not-yet-assigned--style-packs) for future reference, with
  no version, no scope and no spec yet. The plan groups the generator's settings and new
  capabilities into style packs (dialects such as Folk reel, Bebop, Blues, Baroque), layered style
  → character identity → situation, as declarative data over the one generator (the breadth
  review's option B), in the style atlas's greedy unlock order and tiers. Nothing it would revisit
  (D11–D13, D15, D20, D28, the voice-leading minimum rules, the fixed four-bar phrase) changes
  now. The research behind it is on branch `v4-accompaniment-research`:
  `docs/music/styles/README.md`, `docs/music/generation-breadth-review.md`,
  `docs/music/identity-modelling.md`, `docs/music/README.md` and `docs/sound-library-survey.md`.
- **D260 (2026-10-11): the only sound ban is on samples.** The owner's position, from the v4 sound
  library survey (its open question 1): the one true ban is on samples, recorded audio and audio
  assets. Generated buffers (noise, a reverb impulse response, a wavetable computed in code),
  AudioWorklets, WASM DSP and effect chains are open in principle. The "oscillators and gains
  only" wording of `req_session_backing_track` and of the `verify:boundaries` check (which bans
  `createBufferSource` and `new AudioBuffer(` in authored code) is narrower than this intent; the
  v4 spec rewords both to ban recorded audio and audio assets rather than buffers
  (`documentalist` for the atom). It does not touch the separate no-network rule.

- **D344 (2026-10-16): `createSessionMidi` keeps no code link to `service_session_midi`.** The
  owner accepted ("ok") the wave-10 final sync's recommendation: its file,
  `src/components/workspace/workspace-session-midi.ts`, already links ten atoms, the code-health
  cap, so it stays as it is; the atom stays traced through `workspace-session-starting-note.ts`
  and two test files. Stated in
  [v3 README, v3.0.x notes](versions/v3/README.md#v30x-notes-after-the-tag).

- **D345 (2026-10-16): the 17 REVIEW `release-v3.0` atoms are promoted later.** The owner
  accepted ("ok") the final sync's recommendation: 22 STABLE atoms sit under REVIEW parents for
  now, and the 17 are promoted after the tag as v3.0.x notes, for example once H5's
  played-notes-export half and H8 have run. Stated in
  [v3 README, v3.0.x notes](versions/v3/README.md#v30x-notes-after-the-tag).

- **D346 (2026-10-16): ten promoted atoms tagged `changes-in-v3.1` or `changes-in-v3.2` now
  cross the contract gate.** The owner accepted ("ok") the final sync's finding: being STABLE and
  on the surface, their v3.1 and v3.2 revisions each need the contract bump their level requires.
  Stated in [v3 README, v3.0.x notes](versions/v3/README.md#v30x-notes-after-the-tag).

- **D347 (2026-10-16): the CONTRACT's EXPECTATION is trimmed now, at the v3.0 archive.** The owner
  accepted ("ok") keeping it as a version history until archive time, and left the time to the
  archive pass; spec-writer's call: this release's archive is that time, since the notes for
  versions shipped in 2.0.0 and 3.0.0 are release history. `documentalist` applies the trim
  listed in [v3 README, v3.0.x notes](versions/v3/README.md#v30x-notes-after-the-tag).

- **D348 (2026-10-16): v3.0 is released as version 3.0.0; its working record is archived.** The
  release gate (build plan chunk 26) passed; the tag `v3.0.0` is at e288d98, approved by the
  owner, and the app is deployed. The v3.0 decisions (D208–D227, D252–D258, D290–D343), the
  register's notes on closed v3.0 questions, the spec index's status snapshot, the five v3.0
  drafts and the storage grounding move verbatim to [archive/v3/](archive/v3/README.md). The
  master spec, the v3.0 build plan and the v3 README stay in place. Live: D228–D251 (v3.1, v3.2),
  D261–D288 (v3.3) and D344–D347. No question was decided; the v3.0.x notes stay live.

- **D406 (2026-10-21): Jam's settings, its controls taken from the doodle, its tempo and its
  rhythm lock are settled as proposed, provisionally until the owner's checks.** The owner: "your
  propositions seem nice, will need testing to be sure." Closes O247, O248, O249 and O253 as
  [Jam mode §3](versions/v3/jam-mode.md#3-jams-settings-set) and [§5](versions/v3/jam-mode.md#5-tempo-in-jam) say, with the check that
  confirms each in [§3.1](versions/v3/jam-mode.md#31-what-confirms-them). A failed check comes back as a ruling for the
  owner; nothing changes silently.

- **D521 (2026-11-09): v3.2 is released as built, before the owner's hand and listening checks,
  which follow the `3.2.0` tag; closes O306.** The owner: "for now let's considere this version 3.2
  worthy of being tagged. the next version doesn't build up "much" on top of current one. if need
  be, we will have corrective measure decided later." This goes further than option B: the
  release gate runs its machine half; L1, L2, L3, H3, H7, H8, HG, the DR recordings and O267
  follow the tag as v3.2.x follow-ups, as v3.1's hand checks did (D397). R0 clears at the tag; a
  later 3.2.x fix re-records v3.3's chunk 1 corpus. Now in:
  [build plan v3.2, chunk 27](versions/v3/build-plan-v3.2.md#chunk-27--v32-release-gate),
  [Part C §C16](versions/v3/master-spec.md#c16-definition-of-done),
  [build plan v3.3, gate R0](versions/v3/build-plan-v3.3.md#gates).

- **D522 (2026-11-09): v3.2's contract stated as built, seven MAJOR bumps to CONTRACT 14.0.0 (a
  clarification).** The release-notes writer found C13 counting three bumps and item 49, C17 and
  chunk 27 naming 8.0.0's one sign-off; the owner signed each of 8.0.0 to 14.0.0 (release notes
  item 49). No ruling changes. Now in:
  [Part C §C13](versions/v3/master-spec.md#c13-what-v32-changes-in-v2-v30-and-v31-guarantees-and-atoms),
  [build plan v3.2, chunk 27](versions/v3/build-plan-v3.2.md#chunk-27--v32-release-gate).

- **D523 (2026-11-09): the owner gives his go; `3.2.0` is tagged on `main` now, its checks after
  the tag (D521, as D397 for v3.1); gate R0 of v3.3 clears.** After the release sync, the owner:
  "Accept all (Recommended)", "Keep all 23 at review (Recommended)", "Merge and tag
  (Recommended)", "Push main + tag". Now in:
  [build plan v3.2, chunk 27](versions/v3/build-plan-v3.2.md#chunk-27--v32-release-gate),
  [build plan v3.3, gates](versions/v3/build-plan-v3.3.md#gates).

- **D537 (2026-11-14): `documentalist` restates `rule_earlier_kept_sessions_carried_over`'s figure
  at the release gate, from the owner's reference-machine M3; no owner ruling.** Chunk 17's M3
  reaches the 2 s wait at about 500 sessions of 105 kB bodies from v3.0 data (2,002 ms; 1,478 ms
  from v3.1's), not the atom's "about 220 sessions of about 13 minutes"; the behaviour holds
  (D376). An overrun at fewer sessions than the atom says goes to the owner. Now in:
  [build plan v3.3, chunk 22](versions/v3/build-plan-v3.3.md#chunk-22--v33-release-gate).
- **D538 (2026-11-14): wave 5 closes without chunk 21, which becomes its own conditional wave 6.**
  The owner's ruling: chunk 21 is still blocked on L1 (H1 not listened to yet) and O310. Wave 6
  runs only if L1 approves the seventh as an ending (then O310 ruled, C2 drafted and confirmed, a
  peek, C2's 20.0.0 at its sync), before the release gate; otherwise chunk 21 is recorded as
  skipped. Now in: [build plan v3.3, waves](versions/v3/build-plan-v3.3.md#waves),
  [chunk 21](versions/v3/build-plan-v3.3.md#chunk-21--endings-on-the-seventh-second-option-conditional).
- **D539 (2026-11-17): O310 ruled as proposed: what a phrase may end owing keeps reading the tonic
  triad; closes O310.** `phrase-ending-debt.ts` admits only a recovery or a tense note a tonic-triad
  note can settle; only the landing (`pitch-advance.ts`, `join-rules.ts`) may admit the seventh,
  when the next first chord has it. The owner's reason: every debt across the join stays payable
  whatever that chord's form; accepting unpaid debts was considered and declined. Applies whenever
  endings on the seventh are built. Now in: [chunk 21](versions/v3/build-plan-v3.3.md#chunk-21--endings-on-the-seventh-second-option-conditional).
- **D540 (2026-11-17): the owner skips L1 ("skip the listening test"): chunk 21 is skipped, wave 6
  does not run, C2 is not drafted, and v3.3 ships the triad reading (§D12's first option).** D538's
  "otherwise" branch; L1's recorded result is "skipped by the owner", and the release gate is next.
  Endings on the seventh become a candidate for a later version, D539 standing. Now in:
  [build plan v3.3, gates](versions/v3/build-plan-v3.3.md#gates), [waves](versions/v3/build-plan-v3.3.md#waves),
  [roadmap candidates](roadmap.md#candidates-not-committed).
- **D541 (2026-11-17): v3.3 is released first; its hand and listening checks follow the `3.3.0`
  tag, as v3.2's did (D521, D523).** The owner's ruling: the release gate runs now, final M1 and M2
  at the shares as they stand (no L2 tuning before the tag), DP re-checked on them. After the tag:
  L2 (H2, and any share tuning shipped as a 3.3.x patch with M1, M2 and U1b run again), U1b, H3–H6,
  M3's deciding runs and D537's restatement. §D15 item 9 now records L1 as skipped (D540), the triad
  reading shipping. Now in: [Part D §D15](versions/v3/master-spec.md#d15-definition-of-done),
  [§D16](versions/v3/master-spec.md#d16-deferred-and-open),
  [build plan v3.3, chunk 22](versions/v3/build-plan-v3.3.md#chunk-22--v33-release-gate),
  [gates](versions/v3/build-plan-v3.3.md#gates), [hand checks](versions/v3/build-plan-v3.3.md#hand-checks).
- **D542 (2026-11-17): `rule_jam_phrase_one_failure_ladder` is not revised for v3.3; the release
  sync removes its `changes-in-v3.3` tag.** Wave 5's sync found it in the change set's part E under
  chunk 23 but in no Revisions line. Its wording names the rungs and their order, not what they
  read, and holds; Jam's level on every rung is `rule_jam_has_own_seventh_chords_level`'s (§D15
  item 22), linked at the attempts' builder. `documentalist` moves part E's row to the atoms
  checked whose wording holds. Now in: [build plan v3.3, chunk 22](versions/v3/build-plan-v3.3.md#chunk-22--v33-release-gate).

- **D575 (2026-11-23, the driver under D556): the build plan's open points after the review.**
  Chunk 6 stops and reports if a moved value would pull in code outside the library. Chunk 6
  comes before 7 because κ is 1 and R3 is easier to judge once R2's moves are settled; no file
  forces it. Wave 2's gate is the full `npm run quality`, like any wave's. Session's one-way rule
  in an atom is P3's call. Revising `prerequisites.md` (staleness, the library line, K) is
  `spec-writer`'s first task when v4.0's master spec starts; nothing changes now. Now in:
  [build plan v3.4](versions/v3/build-plan-v3.4.md),
  [report §2.1](versions/v3/structural-review-report.md#21-the-prerequisites).
- **D576 (2026-11-23, the driver under D556): `NotationError` moves with chunk 6's cut 2.** It
  goes into `src/domain/notation/` beside the moved layout names and `src/notation/` re-exports
  it, so the class keeps one identity. The two planners throw it, so cut 2 can't meet the library
  line without it; it imports nothing, so no non-library value enters. Chunk 6's stop condition
  stays for anything else. Now in:
  [build plan v3.4, chunk 6](versions/v3/build-plan-v3.4.md#chunk-6--session-one-way).
- **D577 (2026-11-24, the driver under D556, settling v3.4's leftovers at the owner's request):
  O230's proposal is taken.** `module_tension_arc_cycle`'s replay-key wording becomes a
  wording-only revision that names no key version; no guarantee changes. `documentalist` applies
  it now, on branch `v3.4-tidy-intent`. Closes O230. Now in:
  [`module_tension_arc_cycle`](../docs/module_tension_arc_cycle.atom.md).
- **D578 (2026-11-24): v3.4 is tagged first; H1 follows the `3.4.0` tag, as D541 did for v3.3.**
  The owner: "you may do the tagging and archiving of v3.4; i'll deploy later", the go of D550
  before H1. H1 becomes a v3.4.x follow-up; the lexicon four stay REVIEW until it, then their
  STABLE promotion (change set H3) is proposed again. The VPS deploy is the owner's, later. Now in:
  [Part E §E15](versions/v3/master-spec.md#e15-definition-of-done) item 18,
  [build plan v3.4, gates](versions/v3/build-plan-v3.4.md#gates),
  [release notes, H1](../docs/release/v3.4-release-notes.md#h1-the-owner-sees-the-page).

- **D579 (2026-11-24): v3.4 is released as version 3.4.0; its working record is archived.** Tag
  `v3.4.0` on `main` at 17e631e4, by the owner's go (D578). Moved verbatim to
  [archive/v3/](archive/v3/README.md#v34-release-archived-2026-11-24): D389, D393–D395, D544–D574,
  the register's notes on the questions closed during v3.4, and the former status snapshots. Part
  E, the v3.4 build plan, its wave log, both scoping drafts and the structural review's report and
  evidence stay in place. Still live: D575–D578 and H1 ([v3.4.x notes](versions/v3/README.md#v34x-notes-after-the-tag)). No question was decided.

- **D580 (2026-11-24): the player plays the lead only.** The owner: "Note we still expect the
  player only to play the lead role." Every accompaniment voice is a system voice the app always
  plays; the player never takes one in v4.0. Consequence: v4.0's several voices sit beside the one
  monophonic lead, so K need not make the timeline polyphonic; whether a responding voice answers
  the written phrase or the notes played stays open (O321). Now in:
  [v4 README](versions/v4/README.md#settled-direction), [roles §1](versions/v4/accompaniment-roles.md#1-concept).
- **D581 (2026-11-24): today the other sounds have no display beyond volume and on/off.** The
  owner: "There are currently no display provided for other tracks (except, volume and
  activation)." True as built, with three precisions: bass and chords share one switch and slider;
  the backing's harmony shows as chord symbols, and the count-in as beat marks; the count-in
  sounds whatever the click's switch says. Whether v4.0 keeps it so is O320. Now in:
  [roles §3](versions/v4/accompaniment-roles.md#3-today-as-built-d581).
- **D582 (2026-11-24): v4.0's spec uses the lexicon's terms.** Accompaniment, accompaniment role
  (named by technique), voice and system voice; "lead" is the player's line; the owner's "tracks"
  are system voices heard through mix channels. Keeps one term per concept across the drafts.
  Now in: [roles §2](versions/v4/accompaniment-roles.md#2-terms-d582).
- **D583 (2026-11-24): the prerequisites are revised for v4.0, D575's first task done.** What is
  built is marked, the endgame rows are the game's (D551), the whole-file seed and snippets v5's
  (O314 (a)), the library line added as foundation O, and K worked out: the lead stays the
  timeline, system voices are parts beside it from one seeded arranger (proposed). Now in:
  [prerequisites](versions/prerequisites.md#0-where-this-stands-2026-11-24).
- **D584 (2026-11-24): Tone.js issue #1457 does not block v4.0.** It breaks `setContext` on our
  own context in Firefox only, and Chrome is the one supported browser (D399). Revisit if the
  browser scope widens. Now in: [sound library §1](versions/v4/sound-library.md#1-settled).

- **D585 (2026-11-24): v4.0's parts, O317 as proposed.** The owner: "agreed to your
  recomendations." The backing's notes stay; three relation parts join it: parallel thirds and
  sixths on the lead's long and strong-beat notes, a slow counter-melody on guide tones, fills in
  the lead's rests. Closes O317. Now in: [master spec §6](versions/v4/master-spec.md#6-the-parts).
- **D586 (2026-11-24): one switch and one volume per part, off by default, the app writes every
  note, at most two relation parts at once, O318 as proposed.** The owner: "agreed to your
  recomendations." Closes O318. Now in: [§8](versions/v4/master-spec.md#8-controls), [§6.6](versions/v4/master-spec.md#66-how-many-relation-parts-sound-at-once).
- **D587 (2026-11-24): drums are in, O319 as proposed.** The owner: "agreed to your
  recomendations." One groove (kick on 1 and 3, snare on 2 and 4, hi-hat eighths), off by default,
  its own switch; the click stays separate and the count-in stays the click. Closes O319. Now in:
  [§6.7](versions/v4/master-spec.md#67-drums-foundation).
- **D588 (2026-11-24): no system voice is drawn on the score; each part gets a playing light.**
  The owner: "4: light." Of O320's options, the small "who is playing" mark, no notes. Closes O320.
  Now in: [§7](versions/v4/master-spec.md#7-the-playing-lights), [§2](versions/v4/master-spec.md#2-scope).
- **D589 (2026-11-24): responding parts answer the written phrase.** The owner: "5: written phrase
  of course." Live answers to the notes played are the game's turn-based exchanges. Closes O321.
  Now in: [§6.5](versions/v4/master-spec.md#65-fills-responding).
- **D590 (2026-11-24): instrument selection is locked in v4.0.** The owner: "Instrument selection
  (for tone js) should remain locked for now (no exposition for this setting in this version, but
  expect this to be a highly important feature in the game.)" No setting shows a part's sound; each
  voice's sound is a data entry behind the sound-roles seam, so the game can expose it. A game item
  for O314 (a). Now in: [§9.3](versions/v4/master-spec.md#93-sound-as-data-selection-locked).
- **D591 (2026-11-24, under the owner's delegation): the timbres.** The owner: "I'll let you select
  appropriate timbres for accompaniments." Tone.js synths only: bass a filtered-square MonoSynth;
  chords an FM electric piano; thirds a soft AMSynth; counter-melody a slow-attack filtered-saw
  MonoSynth; fills an FM mallet; kick MembraneSynth, snare NoiseSynth, hi-hat MetalSynth; one short
  shared reverb. Kept apart from the melody guide's sine by register, brightness and attack; all
  tuned at the v4.0 listening check, O57's successor. Now in: [§9.2](versions/v4/master-spec.md#92-timbres).
- **D592 (2026-11-24): O322's integration answers settled; the library choice stays with the
  spike.** Tone.js 15.1.22 pinned; its chunk lazy, fetched at idle, with a named budget of 300 KiB
  minified and 80 KiB compressed; no AudioWorklet classes; CSP `worker-src 'self' blob:`; Start
  stays synchronous, a late library leaving the backing on oscillators; the reverb tail cut at Stop.
  They need no measurement. Tone.js or the fallback needs it; O322 narrows to that. Now in:
  [§9.1](versions/v4/master-spec.md#91-the-library), [§9.4](versions/v4/master-spec.md#94-loading), [§10.6](versions/v4/master-spec.md#106-budgets-security-policy-and-boundaries).
- **D593 (2026-11-24, under the owner's design delegation): v4.0's minor design points.** Each
  part's rules as §6 states them (notes chosen, lanes, timing), deterministic but for the fill's
  shape; drums and backing outside the two-part cap, which holds by construction; lights lit while
  the part sounds, held across silences under a beat, only in a running session, none for backing,
  click and guides; parts in Jam as in plain sessions; MIDI export of the parts on at the session's
  end. Layout is `ux-writer`'s. Now in: [§6](versions/v4/master-spec.md#6-the-parts), [§7](versions/v4/master-spec.md#7-the-playing-lights),
  [§10.5](versions/v4/master-spec.md#105-exports).
- **D594 (2026-11-24): K and the arranger are v4.0's design.** The lead stays the monophonic
  timeline; the accompaniment is parts beside it, from one pure arranger on the library side,
  rendered and never stored; no new replay key. Why: the player plays only the lead, so nothing
  needs a polyphonic timeline, and the generator, notation and timeline readers stay untouched.
  Now in: [§10](versions/v4/master-spec.md#10-architecture), [prerequisites §2 K](versions/prerequisites.md#k-multi-voice-representation).
- **D595 (2026-11-24): v4.0's master spec v1.0 is consolidated.** The owner's "you may start
  processing all this", with no owner-level question left, is the go to consolidate. It awaits his
  approval before the build plan. Now in: [v4.0 master spec](versions/v4/master-spec.md).
- **D596 (2026-11-24): v4.0's master spec v1.0 is approved.** The owner: "ok approved.", given the
  spec with the timbre table and D593's four interpretations unchanged. The build plan waits for
  `ux-writer`'s design set (§12), which starts once branch `v4.0-spec` is merged into `main`. Now in:
  [v4.0 master spec](versions/v4/master-spec.md).

- **D597 (2026-11-24, under the owner's design delegation, ux D119): master spec v1.0.1, three
  fixes from the intent ingestion.** The fill's target chord is the chord sounding at the target
  note's start. The turn becomes four notes (step above, target, step below, target), every shape
  is four long and a shorter fill plays its last notes, so it always ends on the target. The P1.G2
  row says no new part sounds the lead's pitch with it. Nothing approved changes. Now in:
  [§6.5](versions/v4/master-spec.md#65-fills-responding), [§3](versions/v4/master-spec.md#3-personas-and-goals-served).
- **D598 (2026-11-24, the driver under the owner's design delegation): atoms keep today's tunable
  values.** The floor at MIDI 48, the counter-melody's 3 to 15 half steps and the drum velocities
  stay in the atoms as numbers; the sync after the listening check rewords any that change. Now
  in: [§14](versions/v4/master-spec.md#14-deferred-and-open).
- **D599 (2026-11-24, the driver under the owner's design delegation): drop "playback of the
  generated lead line" from `specification_browser_only_operation_verification`'s release
  blockers.** It contradicts v3.2's melody guide. `documentalist` rewords the STABLE atom at the
  first wave sync with the other A items, inside that sync's MAJOR bump; no atom edit now. Now in:
  [§11](versions/v4/master-spec.md#11-the-existing-system).
- **D600 (2026-11-24, the driver under the owner's design delegation): v4.0's CONTRACT bump policy
  adopted.** No bump at ingestion; one MAJOR per wave sync that applies an A item (the first
  20.0.0); a MINOR per promotion at the release sync. `rule_no_recorded_sound` goes STABLE in the
  same sync as A1, so the sample ban stays on the surface. Now in:
  [change set part B](../docs/release/v4.0-intent-change-set.md#b-the-contract-no-bump-now).
- **D601 (2026-11-24): the owner agrees to v4.0's open asks.** His "agreed": the VISION 0.14 line
  is approved; part A's STABLE wordings A1–A6 are signed off as drafted (gate C1; `documentalist`
  records it in the change set and applies each at the sync the plan names); the v4.0 design set
  (ux D499–D507) is approved (gate D0, recorded by `ux-writer`); build plan v1 is approved (gate
  A0: "you may work on v4.0 wave 1"). Now in: [change set part C](../docs/release/v4.0-intent-change-set.md#c-vision-v40-line-signed-off-2026-11-24-applied-014),
  [part A](../docs/release/v4.0-intent-change-set.md#a-the-stable-wordings-signed-off-2026-11-24-applied-at-the-wave-syncs),
  [build plan gates](versions/v4/build-plan.md#gates).
- **D602 (2026-11-24, wave 1's preflight): the backing and guide renderers keep their output
  types.** Chunk 2 converts their notes into parts beside the arranger's four; the transport reads
  parts from chunk 7, the generated-notes export from chunk 8. Why: changing the types reaches four
  more source files and three test helpers in wave 1 and leaves `module_guide_playback_layers`
  stale until chunk 7; this keeps chunk 2 in `src/domain/` and that atom true. Rejected: the
  renderers giving parts in chunk 2, split in two. `entity_accompaniment_part`'s TECHNICAL
  INTERFACE is reworded to match before chunk 2's brief. Now in:
  [chunk 2](versions/v4/build-plan.md#chunk-2--the-part-shape-and-the-arranger), chunks 7 and 8.
- **D603 (2026-11-24, wave 1's preflight): A6's settings half applies with A2–A4 at wave 3's
  sync.** The eight mix keys chunk 5 builds are worded into the STABLE atoms at chunk 9's merge;
  A6's kept-session half stays with A5 at chunk 8's. Why: chunk 5 takes no new data version and no
  upgrade step, and no control sets the keys before chunk 9, so P1 let it proceed with A2–A4
  waiting; applying it at wave 1 would add a third MAJOR bump (spec D600) for keys nobody can set.
  Now in: [workflow deltas](versions/v4/build-plan.md#workflow-deltas), chunks 5, 8, 9.
- **D604 (2026-11-24, the driver under the owner's design delegation): a fill that would leave the
  window reverses as a whole shape.** §6.5's "reverses the shape's direction" means the whole
  shape, built the other way from the target; the turn moves its step to the target's other side;
  if the reversed shape leaves the window too, the fill falls back to turning per note; only then
  is it empty. Why: "the shape's direction" names the shape, and each fill stays recognisable as
  its named shape; the fallback keeps fills from being lost. Rejected: per-note reversal as the
  main rule (zigzags and repeated pitches; chunk 4's WIP 493ce817 reversed 131 of 1,398 corpus
  fills that way). `rule_responding_part_register` (DRAFT) is reworded at wave 1's sync. Now in:
  [§6.5](versions/v4/master-spec.md#65-fills-responding).
- **D605 (2026-11-24, wave 1): chunks 3 and 4's readings.** Confirmed as written: parallel fifths
  and octaves per the lexicon (contrary motion and compound intervals count), the turn's step a
  scale step, a fill note only where a whole eighth fits, the target among window pitches, each
  arpeggio note on its own chord. Settled where §6 was silent: one shape draw per rest before the
  fill is built, a phrase-end target's tie below, drum hits an eighth long. §6.4's timing assumes
  chords of two beats or more, which the harmony planner guarantees (two or four beats); shorter
  chords would reopen it. Three facts go to the listening check (gate L1). Now in:
  [§6.5](versions/v4/master-spec.md#65-fills-responding), [§6.7](versions/v4/master-spec.md#67-drums-foundation),
  [§14](versions/v4/master-spec.md#14-deferred-and-open), [gate L1](versions/v4/build-plan.md#gates).
- **D606 (2026-11-25, the owner, between v4.0's waves 1 and 2): one chunk open at a time.** "Update
  the plan so that we only work on chunk at a time." κ 1 is strict: a built chunk waiting on a
  merge gate or an owner check stays open, and only gate work runs beside the open chunk. The spike
  counts closed at built: it never merges, and what is left of it is gate SPK's. Wave 2 runs 8, 6,
  7, so chunk 8 builds while SPK waits on the owner's ear; keeping a part whose sounds failed off
  moves from 8 to 7, which follows 6, under P2's capture. Rejected: 6, 7, 8, leaving the wave idle
  on SPK. Now in: [workflow deltas](versions/v4/build-plan.md#workflow-deltas),
  [waves](versions/v4/build-plan.md#waves), chunks 1, 6, 7 and 8.
- **D607 (2026-12-01, the owner, during v4.0's wave 2): phones gate nothing in v4.0.** "phone is
  the loser here: i don't really care if it works or not. it is too troublesome and small to be
  realistically used. maybe i'll try a tablet someday." No figure is taken on a phone (M3's phone
  rows, M4's and M5's phone figures); the laptop's figures still gate, and the tablet's hand check
  HT stands. It applies D414 (phones a third-rate client) to v4.0's measures. Now in:
  [master spec §13](versions/v4/master-spec.md#13-definition-of-done) item 7,
  [§9.1](versions/v4/master-spec.md#91-the-library), [personas](personas.md#context-of-use),
  [build plan](versions/v4/build-plan.md#measurements-and-hand-checks).
- **D608 (2026-12-01, the owner, during v4.0's wave 2): the sound library is plain Web Audio with
  a small AudioWorklet (B).** "ok you may go B". Closes O322. On the reference laptop, Tone.js (A)
  leaks (M3's Lifecycle row, and through it the playhead and main thread over 30 minutes) and at
  hand check HS plays no part live; B passes every row (figures in the wave log). The survey's
  rule had no branch for A failing a laptop row: A then does not pass everything, and B is taken
  if it passes every row and the owner accepts it. The owner weighed the endgame: B costs
  authoring time for effects needing our own worklet (pitch shift, a Karplus-Strong pluck, a
  comb-network reverb, a flanger); Tone.js, a leak in a game of long sessions. Revisit, not a
  v4.0 task: when the palette grows for musical identity, check Tone.js 15.5.x or Faust again
  behind `audio-ports.ts`. Now in:
  [§9.1](versions/v4/master-spec.md#91-the-library),
  [chunk 6](versions/v4/build-plan.md#chunk-6--the-sound-library-adopted).
- **D609 (2026-12-01, `spec-writer` under the owner's design delegation): the library's setup at
  Start.** The library is ready when its chunk has loaded; its setup on the audio context (the
  worklet module, the reverb's impulse) runs as the session starts, and a setup unfinished at
  phrase 1 is treated as a library still loading. Why: a worklet module needs the context the
  click makes, so read literally §9.4 would leave the backing on oscillators in every session.
  Now in: [§9.4](versions/v4/master-spec.md#94-loading).
- **D611 (2026-12-02, the owner, during v4.0's wave 2): D609 told to the owner and accepted.** The
  owner was told D609 (the library's setup at Start) and the rewording it brings to two DRAFT rules,
  `rule_session_start_never_waits_for_sound_library` (setup ended before phrase 1) and
  `rule_parts_unavailable_without_sound_library` (a failed setup; a part counts as off while
  unavailable), and accepted it: "ok you may continue working on wave 2". The atoms are reworded by
  `documentalist` at wave 2's sync. Now in: [build plan](versions/v4/build-plan.md) status line.
- **D612 (2026-12-03, the owner, answering wave 2's report): a v3.4 tab beside v4.0's kept
  sessions, risk accepted.** v4.0 keeps sessions at data version 5 with a new key, so a v3.4 tab
  still open reads one as damaged and, saving on, can delete it. Why: only a v3.4 tab left open
  beside v4.0 that opens a v4.0-kept session; owner's choice over data version 6 and an upgrade
  step. `documentalist` rewords `rule_outdated_tab_reads_what_it_can` and
  `rule_outdated_tab_stops_saving` with the exception inside wave 2's 20.0.0 (not yet off the wave
  branch, one MAJOR per wave sync, spec D600). Now in:
  [§10.4](versions/v4/master-spec.md#104-keeping-and-replay), [gate OT](versions/v4/build-plan.md#gates).
- **D613 (2026-12-03, the owner): M5 runs at wave 3's gate.** The parts switch on in the app only
  with chunk 9, so M5 joins the lights' check there. Now in:
  [M5](versions/v4/build-plan.md#m5--timing-with-every-part-on), chunks 7 and 9.
- **D614 (2026-12-03, the owner): the start-up budget is studied before it is decided.** Start-up
  is 409,567 B of 409,600 B after wave 2, and wave 3 will overrun; a lever study comes first, then
  the owner's call (spec D571). Gate B3 blocks chunk 9, and 10 if it adds start-up code. Now in:
  [gate B3](versions/v4/build-plan.md#gates).
- **D615 (2026-12-03, the owner): branch `v4.0-c1-spike` deleted.** Chunk 6 merged; the spike's
  record stays in the wave log. Now in: [workflow deltas](versions/v4/build-plan.md#workflow-deltas).
- **D616 (2026-12-03, the owner): gate B3 closed with lever E, built on wave 2; the budget stays.**
  The session's three queuing callers render a phrase's parts with the arranger right before
  `queuePhrase`, which takes the rendered parts; `ARRANGER_VERSION` gets its own module. Why: the
  lever study's largest saving, start-up 396,337 B (−13,222 B), keeping §10.2, §10.3 and D602;
  no raise, D571 untouched. Built on the wave branch before wave 2 merges, not in wave 3. Closes
  B3 (D614). Now in: [§10.2](versions/v4/master-spec.md#102-one-pure-arranger-on-the-library-side),
  [build plan](versions/v4/build-plan.md#read-first).
- **D617 (2026-12-03, the wave driver, under the owner's design delegation): no playing lights
  on a phone in v4.0.** D607 stopped phones gating anything but chunk 9 still built the lights
  below `bp-tablet-landscape`. Why: the owner waived phones on 2026-12-01 ("too troublesome and
  small to be realistically used") and delegates reducing phone scope; it also spares start-up
  bytes (~0.5–1 KB, gate B3's study). Phones keep what the shared mix gives, nothing breaks, no
  phone-only work. Now in: [§7](versions/v4/master-spec.md#7-the-playing-lights), chunk 9.
- **D618 (2026-12-03, the wave driver, under the owner's design delegation): Q90 settled by
  measurement; its remedy built in wave 3; hand check HT checks only the playing light.** Wave
  3's gate measured chunk 9's two-row toolbar pushing the staff's bottom off the reference tablet
  (33 px at 1024×768, 1 px at 1280×800); `ux-writer` chose token values (ux D512, d1665bc8).
  Why in wave 3: a regression chunk 9 caused, needed for the wave gate. Chunk 11 keeps tuning and
  the light's remedy. Now in: [build plan](versions/v4/build-plan.md#gates) gate HT, chunks 9, 11.
- **D619 (2026-12-03, the wave driver, on the owner's go to start wave 4): chunk 11 split into
  11a, the lights' off-timing, and 11b, tuning after the owner's checks; gate HT's device open.**
  Wave 3's headless M5 trial put the lights at 22.0 ms against the playhead's 20 ms (§13 item 6),
  a cause in code (`part-lights.ts` holds from the last sounding frame, plus the playhead clock's
  lead), so 11a needs no owner check and runs now; 11b waits on HT and L1, κ stays 1. The owner's
  only tablet is an iPad (WebKit, no Web MIDI), not at hand: the device is theirs to settle. Now
  in: [build plan](versions/v4/build-plan.md#waves), gate HT, chunks 11a and 11b.
- **D620 (2026-12-03, the owner): chunk 11b leaves wave 4 and forms wave 5 alone; wave 4 closes
  with 11a.** The build-plan model's blocked-chunk rule: 11b waits on HT (device still open, D619)
  and L1, which the owner cannot do now. Wave 5 waits on HT, L1 and its own preflight P5 (P4's 11b
  check, moved). The release gate follows wave 5, or wave 4 if 11b is dropped by decision; M5 on
  the reference laptop stays open, owed at the release gate. Now in:
  [build plan](versions/v4/build-plan.md#waves), gates P4, P5, chunk 11b.

- **D621 (2026-12-03, the owner): v4.1, review and refactoring, opens after v4.0's release.**
  Scope: the post-v4.0 review's ranked table except item 1 and its five other items; no
  player-facing feature, behaviour kept. Item 1 (dependency ranges) is done before v4.0's release
  on `deps-pin-ranges`. TypeScript 7 waits until vue-tsc (Vue Language Tools v4, expected with
  TypeScript 7.1) and typescript-eslint support it: faster type checks only. Now in:
  [v4.1 master spec §1](versions/v4/master-spec-v4.1.md#1-scope), [§5](versions/v4/master-spec-v4.1.md#5-not-in-v41).
- **D622 (2026-12-03, the owner): the worker's rhythm memo is capped, a size-bounded LRU.** It
  supersedes D442's premise that the domain memo never evicts: a doodle showing no rhythm may pay
  a cold build if its prewarmed entry was evicted (latency only, same output). Why: 745 MiB of
  worker heap with every setting visited. Now in:
  [v4.1 master spec §3.3](versions/v4/master-spec-v4.1.md#33-generation-worker),
  [build plan v4.1 chunk 5](versions/v4/build-plan-v4.1.md#chunk-5--the-rhythm-memo-bounded).
- **D623 (2026-12-03, the owner): Jam's host wiring leaves the entry chunk regardless;
  `documentalist` first rules whether today's first load breaks `rule_jam_code_loaded_on_demand`.**
  The ruling decides chunk 10's revisions only. Now in:
  [build plan v4.1 gate JD, chunk 10](versions/v4/build-plan-v4.1.md#chunk-10--jams-host-wiring-out-of-the-first-load).
- **D624 (2026-12-03, the owner): branch `perf-investigation` is deleted once v4.1's memo chunk
  confirms variant B is not adopted.** Its output-preserving parts are on `main`; variant B
  changes what each seed gives. Now in: [build plan v4.1 gate PB](versions/v4/build-plan-v4.1.md#gates).
- **D625 (2026-12-03, the owner): compression by precompressed `.br`/`.gz` files served by this
  app's own nginx container, not by the shared Caddy; deployed only on the owner's go.** Rejected:
  Caddy `encode` (it edits a proxy shared with another production site, for less gain). Now in:
  [build plan v4.1 chunk 11](versions/v4/build-plan-v4.1.md#chunk-11--precompressed-assets), gate DEP.
- **D626 (2026-12-03, the owner): the pregeneration end-to-end pass keeps its coverage as a
  Playwright project, run once per gate,** instead of the whole list run a second time. Now in:
  [build plan v4.1 chunk 3](versions/v4/build-plan-v4.1.md#chunk-3--playwright-lanes-and-one-build-per-harness).
- **D627 (2026-12-03, the owner): internal spec references leave the lexicon's player-visible
  text.** The lexicon's owners (`documentalist`, `ux-writer`) rewrite the entries; a test keeps
  them out. Source-file paths are O324. Now in:
  [build plan v4.1 chunk 14](versions/v4/build-plan-v4.1.md#chunk-14--lexicon-text-without-internal-references).
- **D628 (2026-12-03, the owner): v4.1's master spec v1.0 and build plan are approved** (gate AP):
  "i approve the specs. ok for the rest. You may begin to work on v4.1". Now in:
  [v4.1 master spec](versions/v4/master-spec-v4.1.md), [build plan v4.1](versions/v4/build-plan-v4.1.md#gates).
- **D629 (2026-12-03, the owner): O323 yes: VexFlow 5.0 → 5.11 in chunk 8b, behind gate NB**, each
  moved notation baseline shown to the owner as images before the merge. Resolves O323. Now in:
  [build plan v4.1 chunk 8](versions/v4/build-plan-v4.1.md#chunk-8--notation-fonts-as-files).
- **D630 (2026-12-03, the owner): O324 yes: the source-file paths leave the lexicon's
  player-visible text too, in chunk 14.** Resolves O324. Now in:
  [build plan v4.1 chunk 14](versions/v4/build-plan-v4.1.md#chunk-14--lexicon-text-without-internal-references).
- **D631 (2026-12-03, the driver): gate DP done:** the dependency ranges pinned on
  `deps-pin-ranges` (75f5a114), merged into `main` at 2c1b6131. Now in:
  [build plan v4.1 gates](versions/v4/build-plan-v4.1.md#gates).
- **D632 (2026-12-03, the owner; branch layout the driver's call): v4.1 starts before v4.0's
  release; gate V40 is replaced.** To keep `v4.0.0` free of v4.1 changes, v4.0's remaining work
  (wave 5 = chunk 11b, gates HT, L1, M5, P5, the release gate, the tag) runs on branch
  `release-v4.0`, cut from `main` b24f2316 (wave branch `v4.0-w5` cut from it), merged into `main`
  after the tag; v4.1's waves merge into `main`. A fix that matters to both sides is cherry-picked
  by decision. Now in: [build plan v4.1](versions/v4/build-plan-v4.1.md#read-first),
  [v4.0 build plan](versions/v4/build-plan.md#workflow-deltas).
- **D633 (2026-12-03, the driver): M0 is taken at b24f2316, the `release-v4.0` branch point,
  instead of the `v4.0.0` tag;** chunk 11b only moves sound values, so no M figure should move.
  M1–M4 and M8 now; M5 (chunk 5's script), M6 and M7 (the production image) by chunks 5, 6 and 11
  on their base before any change, logged as M0 rows. Now in:
  [build plan v4.1 gates](versions/v4/build-plan-v4.1.md#gates).
- **D634 (2026-12-03, the driver, under the owner's delegation of minor matters; reported to the
  owner): chunk 1's merged chunks are accepted.** Rolldown 1.3.4 (vite 8.4.1) folds 17 shared
  chunks into the entry: M3 75 → 58 files, every emitted asset still precached; M1 401,018 B → 399,972
  B in 1 chunk; no config restores the split. "Same file list" and "±1 KB" were proxies for "drops
  nothing, adds no start-up weight". Now in:
  [build plan v4.1 chunk 1](versions/v4/build-plan-v4.1.md#chunk-1--the-safe-dependency-batch), [M3](versions/v4/build-plan-v4.1.md#m3--the-precache).
- **D635 (2026-12-04, the owner, asked by the driver): "Merge 8a, park 8b": VexFlow stays at 5.0
  in v4.1; its 5.11 upgrade is parked until it brings something the app uses.** Revises spec D629
  (O323 yes). 8a meets chunk 8's Done when (M2 162,468 B gz, −230 kB against M0; no baseline
  moved); 8b saves only −145 kB gz, and 5.11's chord kerning needs the font named "Bravura", which
  the OFL Reserved Font Name forbids for our subset. 8b's commits (4af60deb, 3eaddbf4) stay on kept
  branch `v4.1-c8b-vexflow-5.11`. Now in:
  [build plan v4.1 chunk 8](versions/v4/build-plan-v4.1.md#chunk-8--notation-fonts-as-files),
  [gates](versions/v4/build-plan-v4.1.md#gates), [v4.1 master spec](versions/v4/master-spec-v4.1.md#2-behaviour-kept).
- **D636 (2026-12-04, the owner, asked by the driver): "tag both".** `v4.1.0` is tagged on `main`
  at a84238f9 and `v4.0.0` on branch `release-v4.0` at 5a674cb4 (`package.json` 4.0.0 there, no
  other change), both pushed. `v4.0.0` marks v4.0 as it stood: its wave 5 (chunk 11b), gates HT,
  L1, M5 and P5 and its release gate (final release notes, release sync) were not run; they stay
  open on `release-v4.0`, as a later v4.0.x or folded into later work, to settle with the owner.
  v4.0's plan there is not updated yet. Now in:
  [build plan v4.1 gates](versions/v4/build-plan-v4.1.md#gates), DEP still open.
