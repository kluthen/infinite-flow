# UI/UX Decisions

Append-only record of settled UI/UX decisions. Earlier logs are archived verbatim:

- D1–D44 (first release, v1.0): [archive/v1/decisions-D1-D44.md](archive/v1/decisions-D1-D44.md)
- D45–D176 (v2, released as version 2.0.0):
  [archive/v2/decisions-D45-D176.md](archive/v2/decisions-D45-D176.md)
- D177–D224 (v3.0's design, released as version 3.0.0):
  [archive/v3.0/decisions-D177-D224.md](archive/v3.0/decisions-D177-D224.md)
- D280–D322 (v3.0's design gates and corrections during its build):
  [archive/v3.0/decisions-D280-D322.md](archive/v3.0/decisions-D280-D322.md)
- D227–D234 (v3.1's own design decisions, released as version 3.1.0):
  [archive/v3.1/decisions-D227-D234.md](archive/v3.1/decisions-D227-D234.md)
- D323–D326 (after the v3.0 release; v3.1's approval, token-source pass and release gate):
  [archive/v3.1/decisions-D323-D326.md](archive/v3.1/decisions-D323-D326.md)
- D225–D251 (the v3.1 and v3.2 design of 2026-10-08, the entries v3.1 shared with v3.2 included;
  v3.2 released as version 3.2.0):
  [archive/v3.2/decisions-D225-D251.md](archive/v3.2/decisions-D225-D251.md)
- D327–D475 (v3.1's archive pass; v3.2's re-scope, approval, token-source pass and the design
  questions of its build): [archive/v3.2/decisions-D327-D475.md](archive/v3.2/decisions-D327-D475.md)
- D252–D264 (the v3.3 design of 2026-10-12; v3.3 released as version 3.3.0):
  [archive/v3.3/decisions-D252-D264.md](archive/v3.3/decisions-D252-D264.md)
- D477–D479 (the v3.3 design refreshed against v3.2 as built):
  [archive/v3.3/decisions-D477-D479.md](archive/v3.3/decisions-D477-D479.md)
- D487–D497 (the v3.4 design: the lexicon page, its token-source pass and the design questions of
  its build; v3.4 released as version 3.4.0):
  [archive/v3.4/decisions-D487-D497.md](archive/v3.4/decisions-D487-D497.md)

Archived IDs keep their meaning; a citation to one by ID elsewhere in this repository stays valid
through this header. D480 and D483 (v3.2's frozen copy and its release gate) stay here until the
owner's hand checks after the `v3.2.0` tag are done, since a finding there may correct
`versions/v3.2/`. D482 and D485 (v3.3's frozen copy and its labels) stay until v3.3's checks after
the `v3.3.0` tag are done (U1b, the listening check L2 and hand check H6), since a finding there
may correct `versions/v3.3/`. D486 (the space between a chord's root and its suffix) stays until
it is built. D481 and D484 sit between them and stay with them; D484 is also the standing format
rule for the root's tier documents. D498 (v3.4's frozen copy) stays until the owner's look at the
lexicon page after the `v3.4.0` tag (H1) is done, since a finding there may correct
`versions/v3.4/`. D265–D279 were never used; D356–D446, D453, D455, D472, D473
and D476 appear in no log. New numbers come from `doc-ids next ux D`.

## The v3.3 design refreshed against v3.2 as built, 2026-11-09

Inputs: master spec Part D v1.2 and build plan v3.3 v4 (spec D511–D518), proposed for the owner's
approval at gate D0; v3.2 as merged on `main` (waves 1 to 7). The owner's standing delegation
applies (D119, D135, archived; spec D414).

- **D480 (2026-11-09): v3.2's design is frozen in `versions/v3.2/` before v3.3's gate D0.**
  Approved on 2026-10-21 (D347), it should have been frozen then; v3.3's change blocks speak of
  changes since v3.2, so the owner approves v3.3 against a fixed v3.2. Taken as D324 took v3.1's:
  every tier document as it stands at the root after v3.2's build corrections (D349–D475), marks
  kept, v3.3's tagged parts, change-block lines and annotations left out, link paths adjusted.
  The token source is not copied: its `v3.2 new` blocks are in `src/styles/`, their shipped state
  the `v3.2.0` tag's. Should the release gate change the design, the copy is corrected to match
  and the correction recorded. Now in: `versions/v3.2/README.md`.
- **D481 (2026-11-09): `ux-critic`'s refresh pass: DRIFT, four findings resolved; D478's phone
  acceptance withdrawn.** Accepting a phone failure in advance contradicted §D11, §D15 item 11 and
  the plan, and left the too-many-notes sentence naming a cure that would not help. So D258 holds
  at every width, phones included, and a failure comes back here, a phone reduction being the
  likely answer then. D478 keeps only the height note and the chunk 23 ask. "Never switches" now
  allows phrase 1 after `Start with this phrase` (ask: §D8.3 likewise). Now in: workspace handoff
  (Phone height), `strategy.md` (Engraving Policy), `flows/play-session/` (session rule, intent).

## The owner's approval of the v3.3 design, 2026-11-09

- **D482 (2026-11-09): v3.3's design approved at gate D0; frozen in `versions/v3.3/`.** Asked to
  approve Part D v1.2, build plan v4 and this design (D477–D481), the owner answered "Approve
  both". Frozen at approval, as D480 says v3.2 should have been: every tier document as it stands
  at the root, all marks kept, link paths adjusted; no token source (D261). Corrected only to match
  what v3.3 ships, or as v3.2's release gate corrects `versions/v3.2/`. The root keeps v3.3's marks
  until v4's design starts. Now in: `versions/v3.3/README.md`, `README.md` (Status).

## v3.2's release gate, 2026-11-09

- **D483 (2026-11-09): v3.2 release gate: no v3.2 handoff names a class or token missing from
  `src/styles/`; no phone reduction; `versions/v3.2/` needs no correction (build plan v3.2's
  chunk 27; spec D521).** Every class, token and layout-tree name in `versions/v3.2/`'s handoffs,
  and in the root's, is in `theme.css` or `components.css`. No chunk reduced a capability on a
  phone (20 and 31 record none; 24's scroll and 40's popover were accepted as built, D468, D475).
  The copy differs from the root only by v3.3's parts and link paths, and matches what ships.
  Nothing to restate in a tier document; the check is history. Recorded in `todo.md`.
- **D484 (2026-11-12): the root tier documents take the dev team's UI/UX document format; the
  frozen copies stay as they are.** The owner's request: every rule a builder follows sits in a
  section or a bold-labelled item, so `doc-get` can fetch it without a window of text around it.
  A format-only pass: labels and headings added, eight diagram headings moved under `## Flow`,
  change-block lines given their section and label; no wording changed. `versions/` is left as
  approved (owner, 2026-11-12), so v3.3's plan cites the frozen copy as it is. Left as warnings:
  routing kept in stage sections (kept-sessions, review-and-export, saved-data), and
  controller-connection's and phrase-workspace's focus rules outside a Focus and Keyboard section.
  Now in: the dev team's `references/ui-ux-docs.md`, checked by `doc-get lint ui`.

## v3.3's build: the first measured shares, 2026-11-13

- **D485 (2026-11-13): gate U1a: the top label becomes `Always`; Off, Sometimes and Often stay
  (corrects D254's top label; build plan v3.3's U1a).** Chunk 18's first run
  (`docs/generation-latency.md`): 25.3 % sevenths at Sometimes, 50.3 % at Often, 100 % at Strongly
  favored, no fallback; §D5.2 tries a seventh at every event, so the top step is every chord.
  "Mostly" promised triads the player never hears; a rare whole-phrase fallback stays covered by
  the note's "never a promise". Wording only (saved data names the spec's level), so applied at
  the root and in `versions/v3.3/` alike, before chunk 19. Now in:
  `screens/phrase-workspace/handoff.md` (Seventh chords), its `intent.md`, `strategy.md`,
  `versions/v3.3/README.md`. U1b rechecks on the final shares.
- **D486 (2026-11-13): the space VexFlow draws between a chord's root and its suffix is tolerated
  in v3.3 and left as a follow-up.** The Notation Contract writes a symbol as one word (`Cmaj7`,
  `G7`, `Bm7♭5`), as in print; "C maj7" is not that, but breaks no rule a player relies on: the
  symbol is whole, on one baseline, and its full width counts toward fit, so nothing overlaps.
  Shipped since v3.2 ("A m"); chunk 14 left it. A later chunk sets the suffix against the root
  (narrower symbols only ease fit), and the contract then says so. Now in: `todo.md` (Remaining).

## v3.4's release, 2026-11-24

- **D498 (2026-11-24): v3.4's design is frozen in `versions/v3.4/` at its release.** Validated by
  the owner (spec D549) and built from Part E (spec D564), it was not copied at approval, so the
  archive pass takes it, as D480 took v3.2's: every root tier document as the `v3.4.0` tag ships
  it, v3.4's marks kept, link paths adjusted, no token source (its `v3.4 new` block is in
  `src/styles/components.css`). The prototype and the research stay at the root, where the master
  spec names the prototype. Corrected only to match what v3.4 ships, should the owner's look at
  the page after the tag (H1, spec D578) find something. One sentence was put right first: the
  lexicon API, as built, is a read interface with no addresses. Now in: `versions/v3.4/README.md`,
  `README.md` (Released versions and work in progress), `flows/look-up-a-word/intent.md` (What
  Was Left Out).

## v4.0's design starts at the root, 2026-11-24

- **D499 (2026-11-24): v4.0's design starts at the root; v3.4's marks are cleared.** The approved
  v4.0 master spec (spec D596) starts v4.0's design, and `versions/v3.4/` holds v3.4 with its
  marks, so the root's change blocks, `New in v3.4` lines, inline tags and layout-tree
  annotations went in one mechanical pass before any v4.0 edit, and one note was reworded to the
  shipped state. The token source's three `v3.4` comments go at the start of v4.0's token-source
  pass, its first v4.0 edit, so `src/` is untouched by the design. v4.0 is marked against
  `versions/v3.4/`. Now in: `README.md` (Released versions and work in progress).

## v4.0's design: the parts in the mix, 2026-11-24

Settled under the owner's design delegation (spec D593: layout is `ux-writer`'s), against the
approved master spec (spec D596), §12's six items.

- **D500 (2026-11-24): the mix takes two fixed rows; the parts are the second, with `Volume`.**
  Row one keeps `Backing`, `Click` and the guides in their order; row two holds the four parts in
  a group named "Accompaniment parts", then `Volume`. A row never splits from
  bp-tablet-landscape up; the rows sit beside the title, so the toolbar grows by one line.
  Rejected: a free wrap, a "More" menu, the parts in the `Volume` panel (one more click for a
  switch reached mid-session, and the lights hidden). Now in:
  `screens/phrase-workspace/handoff.md` (Audio mix: Two lines; Responsive Behavior: The mix's
  lines), `strategy.md` (Trade-offs).
- **D501 (2026-11-24): the parts' labels are the working names, each an App controls word in the
  lexicon.** `Thirds`, `Counter-melody`, `Fills`, `Drums`, in the spec's order, full at every
  breakpoint: each is the musical word for the part's job, so the label teaches it (P1.G1). The
  four entries (`control-*` ids, popup lines in the handoff) and the app-meaning updates of the
  music words they lean on are added with the build, since the built lexicon page shows the
  file and must not describe parts that do not exist yet. Now in:
  `screens/phrase-workspace/handoff.md` (Audio mix: The parts' lexicon words).
- **D502 (2026-11-24): each playing light sits inside its part's switch, after the state word;
  a filled disc lit, a hollow ring unlit.** Shape and fill, not colour, tell the states, at
  `--part-light-size`, readable from the stand; instant change; `aria-hidden`, nothing announced.
  At the switch's end it reads as an indicator, not a radio button. The phone keeps it there, out
  of view in its sessions with the toolbar, not repeated in the cue row. Rejected: a row of
  lights (matched to names by eye). Now in: `screens/phrase-workspace/handoff.md` (Audio mix: The
  part switches; Cue row: Phone cue actions), `motion.md`.
- **D503 (2026-11-24): the `Volume` panel holds eight sliders, in two columns from
  bp-tablet-landscape up; the parts' starting levels.** The parts' sliders reach silence. Starting
  values, each a fraction of the part voice's own peak, for the token source and the listening
  check to retune: Thirds 0.5 (below the melody guide's 0.8: the doubling should blend, not
  lead), Counter-melody 0.5 (behind the lead), Fills 0.6 and Drums 0.6 (as the rhythm guide);
  every minimum 0. Now in: `screens/phrase-workspace/handoff.md` (Audio mix: Volume popover;
  Responsive Behavior: Volume panel columns), `todo.md` (v4.0's token-source pass).
- **D504 (2026-11-24): sounds unavailable: the part switches disabled, reading off, with one
  line; a slow load shows nothing.** The note reads "Their sounds didn't load. Check that you're
  online, then reload the page."; the saved choice is kept (as Rising tempo keeps an unavailable
  `On`), the sliders stay live, and a failure during a session waits for its end, since the
  toolbar never changes size then. Now in: `screens/phrase-workspace/handoff.md` (Audio mix: The
  part switches; Edge cases), `strategy.md` (Edge-Case Policy: The parts' sounds at the edges).
- **D505 (2026-11-24): the export option reads `Accompaniment tracks`, with a line naming what it
  holds.** "Tracks" is the MIDI word (master spec §4); the line, "The backing only." or "The
  backing, plus the parts on when the session ended: {parts}.", says what the session's end
  decided. A choice saved for `Backing track` carries over. Now in:
  `screens/last-session-review/handoff.md` (Exports: Generated-notes export),
  `flows/review-and-export/handoff.md` (Export).
- **D506 (2026-11-24): `ux-critic` on v4.0's design: DRIFT, four findings, all settled here; the
  tablet start jump widened.** The popup lines describe the written phrase, never the player
  (the parts follow it only); a part whose sounds fail during a session counts as off and is
  recorded off, so no unheard track is exported; "Accompaniment tracks" named exactly; the v3.4
  sentence on the mix's second line removed, the two fixed rows replacing it. On the critic's
  risk that the extra toolbar line cuts the bottom system on a short tablet: from
  bp-tablet-landscape up the start also scrolls, by the least distance, when the staff's bottom is
  below the viewport, the cue row kept in view. Now in: `screens/phrase-workspace/handoff.md`
  (Audio mix; Responsive Behavior: Start jump on the phone), `flows/play-session/handoff.md`
  (What the Start Does: Jump), `screens/last-session-review/handoff.md` (Exports).
- **D507 (2026-11-24): the widened tablet start jump of D506 is withdrawn; the tablet fit becomes
  Q90.** The re-check found it could send the header, and Stop with it, above the viewport on a
  tablet, where no compact Stop exists, and that it missed the scrolled-down start. The start
  jump is v3.4's again; whether the two-row toolbar leaves both systems in view on a short tablet
  is measured, and a failing measurement gets a remedy that keeps Stop on screen. The other three
  D506 findings and their fixes stand; the re-check passed them. Now in: `open-questions.md`
  (Q90).

## v4.0's token-source pass, gate T0, 2026-11-24

After the owner's approval (gate A0, build plan v4), on wave branch `v4.0-w1`.

- **D508 (2026-11-24): v4.0's token-source pass; the mix's grid is settled.** The three `v3.4`
  comments went first (D499). `mix-controls` takes a zero basis with its min-content, the wider
  row, as minimum: the toolbar moves it under the title only when that row cannot fit beside
  it, and its own wrap sets the rows side by side or stacked, at the trailing end. The toolbar
  aligns on the first baseline, so the title stays on row one's line. `--part-light-size` 1rem,
  `--part-light-ring-width` 0.125rem as proposed; the parts' volume tokens at D503's values.
  Minor choices: on a phone `mix-parts` wraps as one group (`display: contents` would risk the
  group's role), so `Volume` may take a line of its own; forced colours draw the lit disc in
  `CanvasText`. Now in: `src/styles/theme.css`, `src/styles/components.css`,
  `screens/phrase-workspace/handoff.md` (Responsive Behavior: The mix's lines).
- **D509 (2026-11-24): below bp-tablet-landscape the toolbar's volume popover opens under the
  second row, at its end.** Found at T0: where that row wraps, `Volume` starts a line, and a
  popover aligned to its end ran past the viewport's inline start. The compact `Volume` keeps
  its own anchor. Now in: `screens/phrase-workspace/handoff.md` (Responsive Behavior: Mix
  controls placement).

## The owner's approval of the v4.0 design, 2026-11-24

- **D510 (2026-11-24): the owner approves v4.0's design set (ux D499-D507), gate D0.** His
  "agreed" to v4.0's open asks (spec D601) covers the design as validated, Q90 still open for
  the look on the reference tablet. The `versions/v4.0/` copy is not taken yet (next in
  `todo.md`). Now in: `todo.md` (In Progress).

## v4.0 wave 3: no playing lights on a phone, 2026-12-03

- **D511 (2026-12-03): the playing lights are required from bp-tablet-landscape up only;
  "Playing lights on a phone" now says none is required there.** Follows spec D617 (owner's
  phone waiver, spec D607). Below it the shared switch renders as it does, unrequired and
  unchecked, with no phone-only rule, style or token. Now in:
  `screens/phrase-workspace/handoff.md` (Audio mix: The playing light; Cue row: Playing lights
  on a phone; Responsive Behavior: Mix controls placement), both intents' phone paragraphs.

## v4.0 wave 3: Q90's remedy, 2026-12-03

- **D512 (2026-12-03): Q90 fails by measurement; the mix's extra line is won back below the
  toolbar, the start jump unchanged.** Measured on chunk 9's build: the frame 33 px past a
  1024 × 768 viewport; the scale is the 12 px maximum there, so the 24rem frame is exactly two
  systems. A lower cue row from bp-tablet-landscape up (its contents take one line) and the
  frame's smaller block padding everywhere win 48 px. Rejected: a further start jump (sends
  Stop above, D507) and a lower frame (smaller notes). Closes Q90. Now in: `src/styles/`
  (`--session-cue-row-block-size-wide`, `--staff-frame-padding-block`),
  `screens/phrase-workspace/handoff.md` (Responsive Behavior: Cue row height, Staff frame
  padding), `screens/phrase-workspace/intent.md` (The Audio Mix).

## v4.1 wave 3: the music-font token, 2026-12-04

- **D513 (2026-12-04): `--font-music` names 'Infinite Flow Music', the family the notation
  engine now registers for its renamed Bravura subset; the token is kept.** The design still
  sets UI text in the music font (`check-note`, and `chord-symbol` when the engine cannot
  engrave chord symbols), so removing it would orphan two classes and two handoff citations;
  'Bravura' is no longer registered. Now in: `src/styles/theme.css` (`--font-music`).
