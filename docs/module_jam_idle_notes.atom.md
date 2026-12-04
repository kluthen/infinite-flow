---
id: module_jam_idle_notes
status: REVIEW
tags: [v3, release-v3.2, jam, midi, idle]
dependents: []
type: MODULE
version: 0.7
priority: 1
human_name: Jam's Idle Note Routing
parents:
  - [[rule_jam_start_conditions]]
  - [[rule_jam_starting_note_is_home_note]]
  - [[rule_jam_tap_in_listening]]
layer: ARCHITECTURE
---

# Jam's Idle Note Routing

## INTENT
Decide in one place what a controller note played at Jam mode's Idle does, so the starting note, a kept doodle's starting note and tap-in never compete for one note.

## THE RULE / LOGIC
At Jam mode's Idle every controller note goes to one module of Jam's code, which gives it at most one meaning. Session mode's starting note stays in its own module; which of the two hears the notes follows the mode.

Without a kept doodle, the starting note is the home note of Jam's key, in written pitch, in the octave nearest the middle of the instrument's written range, the lower one when two are equally near, matched at its exact concert pitch under the instrument's transposition. The module names it for the starting-note line; played, it starts a Jam under the same start conditions as the Start click. It belongs to no doodle and does not start the silence timer. Any other note is ignored, and no note played at Idle is ever part of a doodle.

No note starts anything while the review shows, while the player is connecting a controller or its transposition check runs, or while a Jam cannot start; and, as in session mode, the starting note starts nothing until the page's first click, tap or key press.

With a kept doodle, the starting note is the first note of phrase 1 written from it, as Jam mode's Idle shows it, and none while that phrase 1 is not shown. While tap-in listens, every controller note is a tap, the starting note included, which then starts nothing and is not named: a note played as a tap taps at its onset when it ends, unless it is very short or listening has ended; notes alone never tap. A played starting note that means start takes the start Start Jam takes, a fresh Jam with no doodle kept and a Jam on the kept doodle with one, its one instant jump included.

## TECHNICAL INTERFACE
src/jam/jam-idle-notes.ts, inside Jam's code and loaded with it (module_jam_code_boundary): `createJamIdleNotes(deps)` gives the `JamIdleNotes` routing (`startingNote()`, the `JamStartingNote` with its label, written MIDI number and concert pitch, and for the kept doodle's phrase 1 the note the start marker points at, or null; `awaitsClick()`; `meaningOf(concertPitch)`, a `JamNoteMeaning`, `start`, `tap` or `ignored`; `hear(event)`, a controller note's PlayedNoteEvent, by which a note played as a tap taps at its onset when it ends), reading Jam's written key and collection (Jam's own settings, module_jam_settings, once Jam mode has shown them), the selected instrument (`JamInstrument`), whether a Jam could start, whether the page still waits for its first click, tap or key press, whether a doodle is kept (`doodleKept`) and the phrase 1 written from it (`keptPhraseOne`, a `JamKeptPhraseOne`), whether tap-in listens (`tapListening`) and its tap (`tap(at)`, src/jam/use-tap-tempo.ts through src/components/workspace/use-tap-tempo-host.ts); `jamHomeNote(writtenKey, collection, instrument)` works out the home note, the written range from src/jam/empty-system-engraving.ts. The workspace reaches it through Jam's loaded code: src/components/workspace/use-jam-idle-cue.ts, made by the Jam host (`useJamHost`, src/components/workspace/use-jam-host.ts), builds it for the starting-note line or `jam-needs-controller`, over `freshJamCanStart` (src/components/workspace/session-action-policy.ts) and the page's first activation as the session controller's state publishes it (`pageActivated`, from the session MIDI side). use-jam-idle-cue.ts also gives meaningOf(concertPitch), `ignored` before Jam's code has loaded, and hear(event); src/components/workspace/WorkspaceShell.vue takes them from the host through its Jam host seam (src/components/workspace/use-jam-host-seam.ts, module_jam_host_seam) and passes them, with Start Jam's start (a fresh Jam's or a Jam on the kept doodle's, src/components/workspace/use-kept-doodle-jam.ts), as the held mode's note route (HeldModeNoteRoute {meaningOf, start, hear}, src/components/workspace/workspace-session-midi.ts, which hands every note event to hear) through `held-mode-notes-change`, which src/App.vue writes into the workspace session's heldModeNotes; the session controller reads it at Idle while session mode is held. Session mode's starting note stays in src/components/workspace/workspace-session-starting-note.ts (module_session_starting_note).

## EXPECTATION
- At Jam mode's Idle without a kept doodle, the starting-note line names the home note with its octave, and only that note at its exact concert pitch can start a Jam from the controller.
- Every other note played at Jam mode's Idle changes nothing, and none is ever part of a doodle.
- No note starts anything while the review shows, while a controller is being connected or checked, or before the page's first click, tap or key press.
- With a doodle kept, the starting-note line names the first note of phrase 1 written from it, and that note starts a Jam on the kept doodle.
- While tap-in listens, every controller note is a tap, the starting note included, no starting note is named and no note starts anything; without listening no note taps.
