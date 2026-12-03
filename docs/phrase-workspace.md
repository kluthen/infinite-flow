# Phrase Workspace

This document records how the Step 9 browser workspace turns one root-composed session into the
responsive, accessible screen a player generates and reads a four-measure phrase from: the
component tree and its props/events contracts, how the session is wired together at the
application root, the state-to-UI map, the generation Worker protocol, the seed-independent
canonical rhythm-domain memo, the unsupported-rhythm-settings block, the idle fit run and the room
notice, the session screen (the session action, the cue row, the audio mix, the locks and focus),
the last-session Review in the workspace, accessibility behavior, and the styling source of truth.
The header's `controller-status` and the connection sheet it opens are in
[`docs/controller-connection.md`](controller-connection.md).

## Component tree

```
App.vue
  WorkspaceShell.vue
    WorkspaceHeader.vue
      ControllerStatus.vue        (controller-status: Connect controller or a badge)
      ThemeControl.vue
      SegmentedControl.vue        (notation-mode)
      <button class="btn">          (phrase action)
      <button class="session-action">  (Start session / Stop / Close review)
    ScorePanel.vue
      MixControls.vue
        MixPartSwitch.vue         (each part's switch and playing light, four times)
        MixVolumeButton.vue       (toolbar Volume)
          MixVolumePanel.vue      (the one volume popover)
      ReviewPanel.vue             (lazy chunk, while the last session's Review shows)
        SegmentedControl.vue      (the export's Format)
        ReviewDoodleSection.vue   (a Jam session's doodle section, before phrase 1)
          ReviewDoodle.vue        (Jam's code, src/jam/review/: the doodle's staff and lanes)
          SuggestionRow.vue       (Jam's code, src/jam/review/: the key and mode suggestion)
        ReviewPhrase.vue          (one per phrase of the session)
      SessionCueRow.vue
        MixVolumeButton.vue       (compact Volume, phone, during a session)
      PhraseScore.vue
    ControlPanel.vue
      PresetBar.vue               (preset-bar: the Preset box and its description line)
      FoundationControls.vue
      RhythmControls.vue
      MelodicShapeControls.vue
      CharacterControls.vue
      EmbellishmentControls.vue   (control-group-figures: the seven figure levels)
      SessionOptionsControls.vue
        RhythmLockField.vue       (Rhythm lock, Allowed rhythm changes under it)
          FieldDependent.vue
            ToggleList.vue
        VarySettingsField.vue     (Vary settings, What may vary under it)
          FieldDependent.vue
            ToggleList.vue
    JamControls.vue               (Jam's code, in ControlPanel's place while Jam mode shows)
      TempoStepper.vue            (Jam's tempo, 60 to 180 BPM)
      SegmentedControl.vue        (key, mode, instrument, harmony, tension, Embellishments, Drift)
      RhythmLockField.vue         (Jam's own lock, its note in Jam's words)
      DoodleReadings.vue          (doodle-readings, or its note while no doodle is kept)
    ConnectionSheet.vue           (lazy chunk, while the connection sheet is open)
    LexiconPage.vue               (lazy chunk, while the lexicon page shows; v3.4)
      LexiconEntry.vue            (one entry: word, group, plain line, More)
    OrientationNotice.vue
```

| Component                    | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Props in / events out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `App.vue`                    | Builds the one production `WorkspaceSession` for the tab's lifetime via `createWorkspaceSession`, loads its session controller once (a lazy chunk; `controller` is `null` until it arrives), applies the theme preference as a DOM side effect, writes the shell's `connection-sheet-open-change` to `WorkspaceSession.connectionSheetOpen`, and on unmount disposes of the controller, then the worker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | No props/events; it is the composition root.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `WorkspaceShell.vue`         | Lays out header, score panel, control panel, and the portrait guard around one already-constructed session; forwards `ControlPanel`'s typed events onto the session's own actions. Runs the screen's side of a practice session: the Start click (popover closed, session started, the one jump), Stop, the musical controls locked while a session runs, and focus at its end. Builds the one volume popover. Hosts the controller connection: the `controller-status` form it feeds the header (`useControllerStatus`), the click that opens the lazily loaded connection sheet (`useConnectionSheet`), and focus when the sheet closes. Runs the last session's Review from the screen: `Close review` and `Review last session` (`useReviewNavigation`), each scrolling the page to its top and moving focus.                                                                                                                                                                                                                                                                                                                                                                                                 | In: `session`, `pendingPhrase`, `handleEngraved`, `handleNotationError`, `handleSessionStaffFailed`, `handleLayoutInputs`, `audio`, `midi`, `controller`, optional `jumpView`, `scrollToPageTop` and `soundLibrary` (passed to `ScorePanel`). Out: `connection-sheet-open-change` (the sheet's open flag, at every change, synchronously); otherwise it calls session and controller actions directly. Exposes `connectionSheetOpen`.                                                                                                                                                                                                                                                           |
| `WorkspaceHeader.vue`        | Brand mark, `controller-status`, meter/tempo/notation-mode context (the tempo readout shows the exact tempo in effect during a session), the theme override, and two action slots: the phrase action (`Generate phrase` / `Regenerate phrase` / `Retry generation` / `Retry notation`), including that label's priority and disabled policy (`Regenerate phrase` under the room notice, unless a banner shows), then the session action (`Start session` / `Stop`, or `Close review` while the Review shows), with both slots' disabled and emphasis policy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | In: `session`, `controller`, `controllerStatus` (the form `controller-status` shows). Out: `start-session`, `stop-session`, `close-review`, `open-connection-sheet` (the phrase action drives `session.actions` directly). Exposes `sessionActionEnabled`, `phraseActionEnabled`, `focusSessionAction`, `focusPhraseAction`, `focusControllerStatus`, `focusAfterConnectionSheet`.                                                                                                                                                                                                                                                                                                              |
| `ControllerStatus.vue`       | The header's `controller-status`: always one `btn controller-status` button, `Connect controller` or a badge (a decorative `status-dot` and one fixed-width label). Disabled during a session, at full contrast. See [`docs/controller-connection.md`](controller-connection.md#the-header-controller-status).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | In: `form`, `disabled`. Out: `open`. Exposes `focus`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ConnectionSheet.vue`        | The connection sheet, a modal dialog in its own lazy chunk, rendered by `WorkspaceShell` while it is open. See [`docs/controller-connection.md`](controller-connection.md#the-sheet).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | In: `midi`, `openAt`, `connecting`, `profile`, `profiles`, `seenDeviceCount`. Out: `close`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `ThemeControl.vue`           | The header's System/Light/Dark segmented control.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | In: `theme`. Out: `select` (a `ThemePreference`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ScorePanel.vue`             | The score toolbar (title, the `generation-status` and `notation-status` live regions, and a generation-failure banner) plus the staff viewport, whose `staff-frame` always holds `PhraseScore` and with it the two reserved staff system positions: empty (the instruction laid over the blank positions), loading, ready, a notation-error panel layered over the still-mounted `PhraseScore`, or the "staff needs more room" notice (`room-notice`) laid over the same positions; during a session, the rolling staff. The toolbar also holds the audio mix (`MixControls`), and `SessionCueRow` sits between the banner's position and the staff. While the last session's Review shows, the lazily loaded `ReviewPanel` takes the staff area's place (see [The last-session Review](#the-last-session-review)).                                                                                                                                                                                                                                                                                                                                                                                               | In: `session`, `pendingPhrase`, `handleEngraved`, `handleNotationError`, `handleSessionStaffFailed`, `handleLayoutInputs`, `audio`, `mixPopover`, `controller`, optional `soundLibrary` (handed to `MixControls`), `matchesPhoneLayout` and `reviewExportPorts`. Out: `stop-session` (the cue row's compact `Stop`), `show-review` (the cue row's `Review last session`); mounts `PhraseScore`, passes it the controller's `sessionStaff` as `session` and its marks as `overlays` (the start marker at Idle, the acknowledged notes in a session), and wires its events, `layout-inputs` and `session-staff-failed` included, straight through. Exposes `focusRoomNotice`, `focusReviewTitle`. |
| `MixControls.vue`            | The audio mix in the score toolbar, in two `mix-row`s: the `Backing`, `Click`, `Melody guide` and `Rhythm guide` toggle buttons; then the `mix-parts` group of the four part switches (`MixPartSwitch.vue`, each with its playing light, lit from `part-lights.ts`) and the toolbar's `Volume`, and `mix-parts-note` while the parts' sounds are unavailable. Never locked. See [The audio mix](#the-audio-mix).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | In: `audio`, `popover`, optional `designTokens`, `sessionTempo` (the controller's, null with no session), `frames` and `soundLibrary` (the loader's read-only status; none in tests, never unavailable). Out: none (calls the transport's mix setters).                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `MixVolumeButton.vue`        | One `Volume` button in its anchor, the toolbar's or the phone's compact one; renders the volume popover while it has it open (the toolbar's holds it, hidden, while closed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | In: `popover`, `opener` (`toolbar` or `compact`), `audio`, optional `designTokens`. Out: none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `MixVolumePanel.vue`         | The one volume popover, `popover mix-volume-panel`: eight sliders, the backing's, the click's, the two guides' then the four parts', with ranges and step from the `--mix-*` tokens.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | In: `audio`, `popover`, `open`, optional `designTokens`. Out: none (calls the transport's volume setters).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `ReviewPanel.vue`            | The last session's Review, in its own lazy chunk (`load-review-panel.ts`): its title and summary, the generated-notes export, and the list of the session's phrases, engraved lazily, or the room notice in the list's place. See [The last-session Review](#the-last-session-review).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | In: `records`, `instrumentName`, `viewport`, `noRoom`, `format`, `backingTrack`, `exportFile`. Out: `update:format`, `update:backingTrack`. Exposes `focusTitle`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ReviewDoodleSection.vue`    | One Jam session's doodle section (`review-doodle`), before phrase 1: "Your doodle" and its capture tempo at once, then, from Jam's code (loaded on demand, `use-review-jam-code.ts`), the quantized doodle in the key the Jam started with, laid out as a four-measure system cut at its last barline (`src/jam/doodle-engraving.ts`), engraved first by the list's scheduler, its lanes holding the raw doodle notes; "Loading your doodle." while that code loads, the failure sentence if it cannot.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ReviewPhrase.vue`           | One phrase of the Review's list: its number and tempo, then its `review-staff`, which reserves the staff's system positions before anything is drawn and is engraved when the list says so.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | In: `record`, `viewport`, `reservation`. Out: none. Exposes `engrave`, `showFailure`, `release`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `SessionCueRow.vue`          | `session-cue-row`: one cue at a time, the disconnect banner, the count-in, the struggling notice or the start line, on the phone during a session the compact `Stop` and `Volume`, and at Idle, while a Review is kept, `review-link`. See [The cue row](#the-cue-row).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | In: `controller`, `audio`, `mixPopover`. Out: `stop`, `show-review`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `ControlPanel.vue`           | The full below-score control sheet: the preset bar, then the Foundation, Rhythm, Melodic shape, Character, Embellishments and "During a session" groups, each delegated to its own component. Owns no control state; forwards every part's typed event upward unchanged. The preset bar's description line reads `startSettings?.selection`, else `selection`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | In: `controls`, `figureLevels`, `selection`, `presets`, `readonly`, `noteDensityContext`, `risingTempo`, `risingTempoAvailable`, `lastSessionReachedTempo`, `tensionAcrossPhrases`, `varySettings`, `sessionOptionsReadonly`, `startSettings`, `myInstrument`, `instrumentActionsDisabled`. Out: `set-control`, `set-figure-level`, `select-instrument-profile`, `select-preset`, `set-rising-tempo`, `set-tension-across-phrases`, `set-vary-settings`, `open-my-instrument`.                                                                                                                                                                                                                  |
| `PresetBar.vue`              | `preset-bar`, the first row of the control section: the "Preset" box (`preset-select`, a native select grouping Practice, Styles and Your presets, Custom shown through a first selected, disabled, hidden option) and its description line (`field-note`, named by `aria-describedby`), both worked out by `preset-bar-model.ts`. Not a live region; read-only in Loading and a session, a keyboard change refused and reverted at once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | In: `presets`, `selection`, `descriptionSelection`, `readonly`. Out: `select-preset`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `FoundationControls.vue`     | Tempo, tonal center, collection, instrument profile (with its range summary and `instrument-actions`), harmonic motion, and tension; under the tempo stepper, after a session that ran rising tempo, the note "Last session reached {n} BPM.". Written key and Collection carry the key and mode marks (`is-marked`, `keyAndModeMarks` in `control-options.ts`) with their note named by the radiogroup's `aria-describedby`: at Idle and in the review mode from the restriction in force, during a session from `startSettings` only (spec D384); no segment is ever disabled for a restriction.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | In: `controls`, `selection`, `presets`, `readonly`, `lastSessionReachedTempo`, `myInstrument`, `instrumentActionsDisabled`, `startSettings`. Out: `set-control`, `select-instrument-profile`, `open-my-instrument`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `SessionOptionsControls.vue` | The "During a session" group (`control-group-session`), v3.2's four fields in order: `Rhythm lock` (`RhythmLockField.vue`), `Rising tempo`, `Tension across phrases`, `Vary settings` (`VarySettingsField.vue`), each `Off` or `On`, with its note named by `aria-describedby`; `Rising tempo`'s `On` disabled, with "Needs a connected controller.", while unavailable, and `Vary settings`' with "Nothing is allowed to vary with these choices. Turn on another group below." while no move exists (`state.varySettingsAvailable`), a kept `On` showing as `Off` in both (`off-on-segments.ts`). Under the lock, while it shows `On`, `Allowed rhythm changes`; under Vary settings, while it shows `On` or is unavailable, `What may vary`: each a `FieldDependent.vue` (`field-dependent`, shown at once, no transition) holding a `ToggleList.vue` (`toggle-list`, `role="group"`, `btn toggle-button`s with `aria-pressed`; read-only refuses activation, a disabled toggle is natively disabled). Under the lock `Rhythm` is disabled and shown off, with "The rhythm lock holds the rhythm.", its stored choice kept. A hidden dependent keeps its values. Each change is emitted as the full new value. | In: `rhythmLockOn`, `allowedRhythmChanges`, `risingTempo`, `risingTempoAvailable`, `tensionAcrossPhrases`, `varySettings`, `varySettingsAvailable`, `allowedGroups`, `readonly`. Out: `set-rhythm-lock`, `set-allowed-rhythm-changes`, `set-rising-tempo`, `set-tension-across-phrases`, `set-vary-settings`, `set-allowed-groups`.                                                                                                                                                                                                                                                                                                                                                             |
| `RhythmControls.vue`         | Note density, syncopation, silence density, plus the unsupported-rhythm-setting notice and its live region.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | In: `controls`, `readonly`. Out: `set-control`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `MelodicShapeControls.vue`   | Contour, register, leapiness.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | In: `controls`, `readonly`. Out: `set-control`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `CharacterControls.vue`      | Arpeggio chaos, inside the always-visible `character-static` wrapper.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | In: `controls`, `readonly`. Out: `set-control`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `EmbellishmentControls.vue`  | The Embellishments group (`control-group-figures`), after Character: its intro, then one four-segment level control per figure (`Off`, `Rarely`, `Often`, `Very often`) in the fixed figure order, each with its note named by `aria-describedby`; options from `figure-level-options.ts`. No segment is ever disabled (spec D378). WorkspaceShell routes a change to `setFigureLevel`, which makes Custom and, through the pre-generation queue's key, discards the ready phrases; the phrase on screen stays. During a session it shows the levels of the phrase now sounding, so a figure step shows in place.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | In: `figureLevels`, `readonly`. Out: `set-figure-level` (`{ figure, level }`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `SegmentedControl.vue`       | Generic presentational single-select radiogroup with roving tabindex; carries no domain or session knowledge. An option may be `disabled` or `marked` (`is-marked`, a dot that changes nothing about choosing it); the group's `describedBy` names its note.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | In: `label`, `options`, `modelValue`, `readonly`. Out: `update:modelValue`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `TempoStepper.vue`           | Generic presentational spinbutton stepper over a fixed ordered catalog; read-only, it also shows a value off the catalog within its bounds (a rising tempo's), in the fixed-width `input-stepper-value`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | In: `modelValue`, `values`, `readonly`. Out: `update:modelValue`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `OrientationNotice.vue`      | Static portrait-rotate copy; entirely CSS-driven (see Accessibility below), so it carries no responsive logic itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | No props/events.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Every control-group component is props-in/events-out only: it re-validates whatever it emits
against its own domain catalog (`validateControlValue`) before the event leaves, and it never
imports the session. `control-options.ts` builds every `SegmentedControl`'s option list directly
from the domain catalogs in `generation-controls.ts`, so a catalog change needs no parallel edit
there. `set-control-event.ts` defines the one shared `SetControlPayload` union (a mapped type over
every settable control key except `instrumentProfileId`, which has its own dedicated
`select-instrument-profile` event).

`WorkspaceShell.vue` keeps the layout and the wiring; the screen-side parts of its script are
composables beside it: `useShownSettings` (`use-shown-settings.ts`: whether the musical controls
are read-only, the settings they show, the session's start settings), `useSessionOptions`
(`use-session-options.ts`: the "During a session" options), `useControllerConnection`
(`use-controller-connection.ts`: the `controller-status` form, the connection sheet and its open
flag, over `useControllerStatus` and `useConnectionSheet`), `useWorkspaceFocus`
(`use-workspace-focus.ts`: focus after a session end, a late room notice and the sheet's close),
`useReviewNavigation`, `createWorkspaceStarts` (`workspace-starts.ts`: the Start click, Jam
mode's starting note and the start's one jump, moved out of the shell unchanged in v3.4 to keep
it within its size limit, then `Stop` too), `useJamHost` (`use-jam-host.ts`: the workspace's
mode and all the Jam wiring over it, from `useWorkspaceMode` to the Jam ports and the kept
doodle's bar, with the handlers of Jam's controls and Jam's load-failure notice, moved out of the
shell unchanged in v3.4, in the same setup order) and `useLexiconPage` (below).

### The lexicon page (v3.4)

`layout-footer` holds `footer-note`, then `footer-actions` with `Your data` and `Lexicon`
(`LayoutFooter.vue`), the two wrapping together under the note. Each button has its own disabled
flag: `Your data` is disabled during a session and before the session controller has loaded;
`Lexicon` only during a session, count-in included. `Lexicon` opens the lexicon page through its
host, `useLexiconPage` (`use-lexicon-page.ts`): the first opening of a visit loads the page's code
and the lexicon's words (`load-lexicon-page.ts`, a dynamic import of
`src/components/lexicon/lexicon-page-module.ts` and of `virtual:lexicon-words`, once, the failed
file retried under a fresh address as Jam's loader does), `Lexicon` taking `is-loading` and
`aria-busy` meanwhile; a session started during the load cancels the opening, and a sheet opened
during it (the stale-phrase prompt included) stops it, even if closed again before the load ends,
so a later press opens the page; a failed load shows the lexicon's load-failure notice in
`AppNoticeRow.vue`, after Jam's, focus on its `Try again` unless a sheet is open. The page renders
after the sheets, outside `.layout-app`, so the portrait guard leaves it shown; `.layout-app` is
`inert` while it shows. It counts in `anySheetOpen` (Jam's start conditions) and in the open-sheet
flag the shell emits as `connection-sheet-open-change`, which the MIDI side reads: no note starts a
session, a count-in or a Jam, and the starting note's line hides, while it shows. Close, Escape and
Back close it, focus back on `Lexicon`.

**Its history entry.** The page is the app's first use of the browser's history, all through the
history seam `lexicon-history.ts` (no component touches `window.history` or the address). Every
opening pushes one entry at `#lexicon`, marked as the page's in its history state, on top of the
bare address. Every `popstate` and `hashchange` is reconciled: on the page's own entry (Forward) the
page reopens without adding an entry, or, during a session or under a sheet (the stale-phrase
prompt included), only the address is replaced with the bare one; at an unmarked `#lexicon` (a
typed address) the address is replaced and the page opens as a press of `Lexicon` does, adding its
own entry, or nothing opens during a session or under a sheet; anywhere else, an open page closes
(Back). Close and Escape step back over the page's entry, so the history keeps no lexicon visit. A
load or reload at `#lexicon` has its address replaced while the shell sets up and the page opened
once it is mounted: `main.ts` mounts the app only after the saved data is read. Jumps inside the
page (a letter, a related word) cancel their link's navigation.

## Session wiring

`src/components/workspace/create-workspace-session.ts` builds the root-created
`WorkspaceSession` that `App.vue` owns for the tab's lifetime:

- **Providers.** `nextRequestId` is a monotonically increasing per-session counter
  (`workspace-request-<n>`); `nextSeed` draws a fresh 32-bit unsigned seed from
  `crypto.getRandomValues`. Both are injected into `createGenerationSession` as
  `GenerationIntentProviders`, so no domain code ever reaches for browser randomness itself.
- **Window width.** `createBrowserViewportWidth()` (`browser-viewport-width.ts`) is injected as
  the session's `viewport`: a `ViewportWidthProvider` backed by
  `matchMedia('(max-width: 63.9375rem)')`, the same condition the stylesheet uses for "below
  `bp-tablet-landscape`". See [Note density below `bp-tablet-landscape`](#note-density-below-bp-tablet-landscape).
- **Generate.** One long-lived `createBrowserGenerationWorker()` port is wrapped by
  `createGenerationWorkerClient`, whose module loads on demand as the session is created (calls
  made meanwhile wait for it, in order), and `createWorkspaceGenerate` adapts its `generate` seam: a
  successful `GenerationOutcome` becomes the session's `WorkspaceSessionResult` (the outcome plus
  the intent that produced it); a `generation_failure` outcome is thrown as a typed
  `GenerationFailedError` carrying the orchestration failure code, never defaulted to an empty or
  partial result.
- **Notate.** `createNotationCoordinator` implements the session's `notate(result, mode)` seam by
  driving one `PhraseScore` instance: it computes the `WrittenPhrase` and publishes it as
  `pendingPhrase` for `PhraseScore` to render, then settles the returned promise from that same
  instance's next `engraved`/`notation-error` event. When `PhraseScore` fires those events without
  a pending request behind them (a viewport resize, a breakpoint crossing), the coordinator routes
  them through `reportNotationFailure`/`reportNotationRecovered` instead of settling a promise
  nothing is waiting on.
- **Fit and room checks.** The same coordinator keeps the staff's latest layout inputs, which
  `PhraseScore` reports through its `layout-inputs` event (wired as `handleLayoutInputs`), and
  gives the session three more seams from them: `staffLayout`, which tells subscribers of every
  report; `checkFit(result)`, which checks the result's written phrase against the latest inputs
  without drawing it; and `checkRoom(signature)`, which checks whether the staff has room at all
  with a key signature. Both checks load the engraver module through the same lazy loader
  `PhraseScore` draws with and wait for the notation fonts, since the planning measures the chord
  symbols' text as drawing does. Before `PhraseScore` has reported once, both reject with a
  retryable `notation_container_unavailable`: there are no default inputs, because a check against
  a guessed width could let through a phrase the staff then cannot draw. See
  [Idle fit run and the room notice](#idle-fit-run-and-the-room-notice).
- **Profile switch.** `evaluateWorkspaceProfileSwitch` adapts the domain `evaluateProfileSwitch`
  policy to the session's typed `retain`/`regenerate` decision, reading the unchanged concert
  timeline, the current register selection, the existing seed, and the newly resolved instrument
  profile off the prior result and the caller's next controls.
- **Session runner.** `WorkspaceSession.loadSessionRunner()` loads the runner's module
  (`src/session/session-runner.ts`) with the session controller, outside the entry chunk, and
  resolves to a starter of runners bound to the same `deps.generate` the Idle flow uses, so a
  practice session's phrase 2 onward go through the one Worker that generated phrase 1 and reuse
  its warm rhythm-domain memo. See
  [The runner and the one-Worker wiring](session-engine.md#the-runner-and-the-one-worker-wiring).
- **The staff's reports pass a gate.** `handleLayoutInputs`, `handleEngraved` and
  `handleNotationError` are the handlers of an Idle layout gate (`createIdleLayoutGate`,
  `idle-layout-gate.ts`) in front of the coordinator's own. At Idle they pass straight on; while a
  practice session runs, the session diverts them, and gives the latest back at its end. The
  gate's fourth handler, `handleSessionStaffFailed`, takes `PhraseScore`'s `session-staff-failed`
  to the running session only, never to the coordinator. See
  [The Idle layout gate](session-engine.md#the-idle-layout-gate).
- **Session browser ports.** `WorkspaceSession.browser` carries the four browser capabilities a
  session uses (`src/session/session-browser-ports.ts`): the screen wake lock and the landscape
  orientation lock (`browser-screen-locks.ts`, over `navigator.wakeLock` and
  `screen.orientation`), the page becoming hidden (`browser-page-visibility.ts`, over
  `visibilitychange`), and the window's shape (`browser-window-shape.ts`: `innerWidth`, plus the
  small viewport height and the rem read from a hidden `100svh` probe element). Building them asks
  for nothing and listens to nothing. A refused, unsupported or dropped lock is an outcome value,
  never an error, and shows nothing; a lock granted after its release is given back at once.
- **Session controller.** `WorkspaceSession.createSessionController()` loads the controller's
  module as its own chunk and builds it over the Idle session, the audio transport, the browser
  ports, the runner factory, the gate and the session clock (`sessionClock`: a wake-up Worker
  timer, created at the first start, `Date.now` as the wall clock that stamps a session's
  history, and the browser's animation frames, in which the playhead is read). It also gets the
  written phrase Idle shows (the coordinator's `pendingPhrase`), which becomes a session's phrase
  1 on the staff, the staff planner its fit checks use (`loadSessionStaffFitPlanner`, loaded
  with the controller's chunk), the MIDI controller, and whether the connection sheet is open.
  See [The session controller](session-engine.md#the-session-controller).
- **Connection-sheet flag.** `WorkspaceSession.connectionSheetOpen` is a shallow ref, false at
  first, that `App.vue` keeps equal to the shell's sheet through `WorkspaceShell`'s
  `connection-sheet-open-change` event. The session controller reads it, so no MIDI note starts a
  session while the sheet is open (see [The click](controller-connection.md#the-click)).
- **Pre-warm.** Unless the prewarm policy is `disabled`, the session also gets the same client's
  fire-and-forget `prewarm`, and posts it when it starts and whenever the rhythm setting a phrase
  would be generated with changes. See [Pre-warm](#pre-warm).
- **Pre-generation.** One Idle background slot (`createPregenerationSlot`) is shared by the Idle
  flow, whose `generate` seam is wrapped by `yieldingToPlayer(slot, deps.generate)`, and by the
  session controller's pre-generation queue (`createWorkspacePregeneration`, loaded with the
  controller's chunk), which runs its background attempts on the same raw `deps.generate` under
  the given pre-generation policy. See [Pre-generation at Idle](#pre-generation-at-idle).
- **Dispose.** `WorkspaceSession.dispose()` stops the session listening for width crossings and
  for the staff's layout reports (`session.dispose()`) and terminates the worker client
  (`client.dispose()`). `App.vue` calls it
  from `onUnmounted`.

`create-workspace-session.ts` is isolated in its own module — rather than inlined in `App.vue` —
so a test can replace the whole factory and never spin a real `Worker` in jsdom. What its builder
takes (`WorkspaceSessionDependencies`) and the `WorkspaceSession` it returns are declared in the
type-only `workspace-session-dependencies.ts` and `workspace-session-types.ts`, which it re-exports.

## State map

`createGenerationSession` (`src/composables/use-generation-session.ts`) owns one
`shallowReactive` state object with these fields, each driving specific UI. Its types, the state's
included, live in `generation-session-types.ts`, which `use-generation-session.ts` re-exports; the
control actions (`generation-session-control-actions.ts`) and the drawing of the phrase on screen
(`generation-session-notation.ts`) are sibling modules that read and write the same state object.

| State field                                                         | UI it drives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `operation` (`'idle' \| 'generating' \| 'notating'`)                | Every configuration control (all four `ControlPanel` groups, and the header's notation-mode segmented control) is read-only-but-focusable whenever `operation !== 'idle'` (`WorkspaceShell`'s `controlsReadonly`, `WorkspaceHeader`'s `operationRunning`). The primary action is disabled while an operation runs. `ScorePanel`'s `staff-loading` frame class and the `generation-status` live region text ("Generating phrase") only apply while `operation === 'generating'`, which a fit run keeps from its start until it draws its phrase, however many attempts it makes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `notationError` / `generationError` / `result`                      | Together they decide the primary action's label, in this priority: **Retry notation** (a `notationError` is set) > **Retry generation** (a `generationError` is set, no `notationError`) > **Regenerate** (`roomNotice` or `result` is set, no error) > **Generate** (nothing yet). `WorkspaceHeader`'s `primaryActionKind` computed implements exactly this order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `noteDensityContext`                                                | Where the window stood against `bp-tablet-landscape` at the last read or crossing, and whether a session has stepped down (always `false` until the session engine exists). `WorkspaceShell` hands it to `RhythmControls`, which disables `Sixteenth` below the width, shows the density a phrase would be generated with as the checked segment, and judges the unsupported-rhythm notice on it; `WorkspaceHeader` judges the phrase action's block on it. A crossing updates it and nothing else: it never generates, regenerates or redraws by itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `controls` (rhythm subset)                                          | `isRhythmSettingBlocked(state.controls, state.noteDensityContext)` blocks every primary action **except** Retry notation: retrying the engraving of an already-generated phrase replays that phrase's own stored request, so it never depends on the current rhythm-control combination the way starting a new generation does. `WorkspaceHeader`'s `blockedByUnsupportedRhythm` computed encodes this exemption explicitly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `result` across a generation failure or an unsupported-rhythm block | The previously generated result is retained on a rejected generation/regeneration attempt: a fit run started by `generate`/`regenerate` keeps what the staff shows until it draws a replacement, so `ScorePanel` keeps showing the last successful phrase underneath the failure banner. A run that starts with no score shown (a replacement for a phrase that stopped fitting, or the no-room notice clearing) has no phrase to keep, and the room notice drops the phrase when it shows. The one exception is a profile switch that both invalidates the prior phrase and lands on an unsupported rhythm setting: `clearPhrase()` clears `result`/`latestIntent`/`generationError`/`notationError`/`failedNotationMode` and drops the presented phrase, so `ScorePanel` returns to its empty state instead — see the `profileSelection` switch outcomes row below.                                                                                                                                                                                          |
| `notationError` (in-operation)                                      | `ScorePanel` shows an inline alert ("Notation error: …") layered over the still-mounted `PhraseScore`, and the header exposes Retry notation. `retryNotation()` replays the retained `failedNotationMode` against the retained `result` without touching generation providers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `notationError`/`notationError` recovery (out-of-operation)         | A `PhraseScore` redraw that fires outside any session operation (a change of the container width, the height budget or the breakpoint; a browser toolbar showing or hiding changes none of them) reports through `reportNotationFailure`/`reportNotationRecovered` instead of settling a promise — this is how a later successful redraw clears a stale notation error without a new `notate()` call. A staff layout failure (`notation_no_room`, `notation_notes_too_wide`) reported this way, or by a Retry notation, never becomes a `notationError`: it goes to the room notice or to a replacement run (see [Layout failures outside a run](#layout-failures-outside-a-run)).                                                                                                                                                                                                                                                                                                                                                                             |
| `profileSelection` switch outcomes                                  | `selectInstrumentProfile` resolves to `'retained'` (prior phrase kept, redrawn at its current notation mode — no new generation), `'regenerated'` (a full generation ran with a fresh seed and succeeded), `'regeneration_failed'` (that generation failed; the prior result is preserved exactly as any other generation failure does), or `'cleared_unsupported_rhythm'` (the switch would land on an unsupported rhythm setting: the profile switch still applies, but `clearPhrase()` discards the prior phrase — `state.result` and every field tied to it go back to null, and the presented phrase is dropped — instead of regenerating; `ScorePanel` shows its empty state and the unsupported-rhythm notice, and the primary action reads "Generate phrase"). `'applied'`/`'unchanged'`/`'rejected'` cover the no-prior-result, same-id, and mid-operation cases. The regeneration is a fit run. Under the room notice, the switch starts a round with the too-many-notes cause, and only changes the selection (`'applied'`) with the no-room cause. |
| `roomNotice` (`'no_room' \| 'notes_too_wide' \| null`)              | Whether the "staff needs more room" notice shows, and why. `ScorePanel` gives `staff-frame` the `staff-no-room` class (with `staff-loading` too while a run under the notice is running, which dims it), lays `room-notice` over the reserved positions with the cause's sentence, hides the instruction and never shows the notation error under it. No phrase is shown while it is set. See [The room notice](#the-room-notice).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `retriesRunning` / `roomNoticeAnnouncements`                        | `retriesRunning` is true while a run's fresh-seed retries run; the session controller reads it to block `Start session`. `roomNoticeAnnouncements` goes up each time the notice must be announced; `ScorePanel` then empties `notation-status` and sets the visible sentence again, so a screen reader hears the same sentence twice. See [State for the session screen](#state-for-the-session-screen).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `presentation.theme`                                                | In-memory only: `setTheme` never touches `result`, `latestIntent`, or any generation/notation field, and `applyThemePreference` is a pure DOM side effect (`data-theme` on `document.documentElement`) that never regenerates or redraws the phrase.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

Every `set-control`/`set-figure-level`/`select-preset`/`select-instrument-profile` request is
rejected (returns `false`/`'rejected'`) whenever `state.operation !== 'idle'`, which is what makes
the control groups' read-only visual state match the session's actual acceptance behavior rather
than being a purely cosmetic lock.

## Generation Worker protocol

`src/generation-worker/` implements one typed, correlated request/response protocol between the
session and one long-lived `Worker`:

- **Message types.** The worker accepts two messages (`GenerationWorkerInboundMessage`):
  `GenerationWorkerRequest` is `{ type: 'generate', id, intent }`, and `GenerationWorkerPrewarm` is
  `{ type: 'prewarm', intent }`, which carries no `id` and is never answered (see
  [Pre-warm](#pre-warm)). `GenerationWorkerResponse` is a closed union of
  `{ type: 'outcome', id, outcome }` and `{ type: 'crash', id, name, message }`. A malformed
  message of either kind, or one with an unknown `type`, throws a `GenerationWorkerProtocolError`
  in the worker.
- **Id correlation.** `generation-worker-client.ts` assigns a monotonically increasing integer
  `id` per `generate()` call and keeps a `Map<number, PendingRequest>`; an incoming response
  resolves or rejects exactly the pending request with the matching `id`, and an unmatched id is
  a thrown `GenerationWorkerProtocolError`.
- **Boundary re-validation and deep-freeze.** `structuredClone` (the `postMessage` transport)
  strips branding and freezing but preserves plain-object/array shape. The protocol re-validates
  every field crossing the wire in both directions through the same domain constructors/parsers
  the orchestrator itself uses wherever one exists (`makeRequestId`, `makeSeed`,
  `makeGenerationControls`, `parseGenerationRequest`, `parseConcertEventTimeline`). The
  worker-bound side (`generation-worker-inbound.ts`) reconstructs the `GenerationIntent` via
  `makeGenerationIntent`, or `makeCarryInGenerationIntent` when it holds a carry-in, before
  asserting the rebuilt value deep-equals the received record field-for-field. A built-in's
  instrument profile is rebuilt from its id; my instrument's (`my-instrument`), which its id
  cannot give, is read from the record as data: parsed by `parseInstrumentProfile`, then compared
  with the profile `makeMyInstrument` derives from its own written range, transposition and name,
  so a profile no my instrument can have (a span under two octaves, a range sounding outside MIDI,
  letter steps off the interval table, windows set by hand) is a `GenerationWorkerProtocolError`.
  The session engine carries the same profile in its settings, taken at Start from phrase 1's
  intent, into every attempt's intent. v3.2's two optional request groups, the rhythm lock group
  (`rhythmLock`, `src/domain/generation/request-rhythm-lock.ts`) and the steering block
  (`steering`, `src/domain/generation/steering-block.ts`), are rebuilt through their own parsers
  when their key is present, an unknown value refused as a `GenerationWorkerProtocolError`; any
  other extra field is still refused, and an intent without them is exactly v3.1's. v3.3's
  Seventh chords level (`chordFamilies`, `src/domain/chords/chord-families.ts`) is required on
  every intent and rebuilt through `parseChordFamilies`: a missing level, an unknown family, an
  unknown level or an extra field is a `GenerationWorkerProtocolError`.
  `rebuildGenerationWorkerIntent` is told how its caller's form reads the level: the worker
  requires it; the replay key decoder gives an `ifk5.` key's own level, read through
  `parseChordFamilies`, and Off for any older key. The response side
  stays in `generation-worker-protocol.ts`, the only half the main thread loads at start-up, so the
  carry-in checks the worker-bound side needs stay out of the entry chunk. `GenerationProvenance` and
  `GenerationDiagnostics` have no existing boundary parser (nothing upstream ever accepted them as
  untrusted input before this worker boundary existed), so they get a minimal structural check
  instead. A parsed outcome is deep-frozen before being returned to the session.
- **`kind` tags cross the wire unchanged.** `makeGenerationRequest` nests `ActiveConcertRange`
  and `RegisterWindow` values that carry their runtime `kind` discriminant, and
  `parseGenerationRequest` accepts that tag when it equals the expected literal (and rejects any
  other value), so a retained `GenerationOutcome.request` is re-parsed exactly as the domain built
  it, with no protocol-side stripping.
- **Crash vs. transport errors.** A `crash` response (the worker's `generatePhrase` call, or its
  own request parsing, threw) rejects that one pending request with a typed
  `GenerationWorkerCrashError` carrying the original error's name/message; the worker itself stays
  usable for the next request. A port-level `error`/`messageerror` event is different in kind: once
  raised, the worker is considered unusable for the rest of the session — every still-pending
  request is rejected with a `GenerationWorkerTransportError`, and every subsequent `generate()`
  call rejects immediately with the same error, without posting to the port.
- **One long-lived worker.** `createBrowserGenerationWorker()` creates exactly one module
  `Worker` per session, reused across every generation and regeneration, because the worker's
  rhythm-domain memo (below) only pays off when the same worker instance handles every request.
  `generation.worker.ts` keeps that memo alive in module scope for the worker's whole lifetime by
  registering exactly one `message` listener that hands every message to the worker runtime
  (`createGenerationWorkerRuntime`, `generation-worker-runtime.ts`) and posts back the response it
  returns, if any. The runtime answers a `generate` at once through the pure
  `handleGenerationWorkerRequest` handler and runs pre-warm work in slices between messages. Neither
  touches `self`/`postMessage` directly: the clock, the slice scheduler, the memo and the generator
  are injected, so both run in a plain Vitest environment.

## Phrase replay key

Every accepted phrase gets a **phrase replay key**: one self-contained text string holding exactly
the inputs that reproduce it. The app prints the key in the developer console when the phrase is
accepted, and `npm run replay:phrase` turns it back into the same generation request outside the
app. It is a debugging aid for the generator.

### When a key is printed

One console line is printed per accepted phrase, in production builds too:

```text
[Infinite Flow] phrase replay key · <context> · seed1-xxxxxxxx · ifk5.…
```

`<context>` is `workspace phrase`, `session phrase N (carry-in)` or `session phrase N
(standalone)`. The seed is shown in its `seed1-` text form (`encodeSeed`: the unsigned 32-bit seed
as eight lowercase hex digits).

- **Workspace.** A fit-run attempt that ends published (drawn, or kept as a retryable notation
  error) prints its key, whatever started the run: Generate, Regenerate, Retry, a profile switch or
  the room notice's replacement run. `useGenerationSession` reports it through its
  `onPhraseAccepted` option. Attempts the run discards (too wide, no room, stale) print nothing.
- **Session.** A phrase the session engine readies with origin `carry-in` or `standalone` prints
  its key when its `phrase-ready` output passes through the composition root, a look-ahead phrase
  readied but never sounded included (`announcingSessionOutputs`,
  `src/components/workspace/phrase-replay-announcement.ts`). A failed attempt prints nothing, and
  neither does a repeat: it generates nothing new, and the phrase it repeats already printed its
  key. Phrase 1 is the Idle phrase, whose key the workspace printed when it was accepted.
- **Loaded on demand.** The announcement module and the key encoder are a lazy chunk, kept out of
  the entry chunk; `phrase-replay-announcer.ts` is their only door. The console order is
  unchanged: an Idle phrase accepted before the module has loaded is announced as soon as it
  loads, in acceptance order, and the session controller waits for it before starting any runner.
  See [The replay announcer behind a dynamic import](controller-connection.md#the-replay-announcer-behind-a-dynamic-import).

The sink is injected at the composition root as `WorkspaceSessionDependencies.logPhraseReplayKey`;
production and the e2e workspace harness both pass `console.info`. The key is never sent over the
network or stored.

### Key format

A key is a version prefix followed by the unpadded base64url encoding of the UTF-8 JSON of a
fixed-length tuple. From v3.3 only `ifk5.` is written, for every phrase, at every Seventh chords
level, over a 10-tuple:

```text
[requestId, seed, controls, figureLevels, phraseNumber, carryIn, myInstrument, rhythmLock, steering,
 chordFamilies]
```

Its first nine entries keep the order and meaning `ifk4.` gave them (v3.2), the first seven those
`ifk3.` gave them (v3.1). A new version rather than an extension, so that v3.2, which knows only
versions 1 to 4, refuses an `ifk5.` key instead of replaying a different phrase without saying so.

- `requestId` is kept because it appears in the generation result, which a byte-identical replay
  needs.
- `seed` is the unsigned 32-bit integer.
- `controls` is an array of the 14 generation controls in the fixed order
  `PHRASE_REPLAY_KEY_CONTROL_ORDER`. Its tonal-center slot holds the **written** tonal center, the
  form the generation intent takes as input; the concert tonal center is rebuilt from it.
- `figureLevels` is a JSON object holding exactly the seven figure ids, written in `FIGURE_IDS`
  order, each mapped to its level id (`off`, `asToday`, `favored`, `stronglyFavored`). No preset's
  name is stored: the levels are what the generation reads, whichever preset gave them.
- `phraseNumber` is replay context, not a generation input: 1 for a workspace phrase, the session
  phrase number for a session phrase. It only serves to derive the phrase's carry-out. With a
  carry-in from a phrase it must equal the carry-in's own phrase number plus one; with a carry-in
  from no phrase it must be 1.
- `carryIn` is the phrase's carry-in, or `null`. From a phrase, its `finalHarmony` is the carried
  chord, or an explicit `null` when a settings change dropped the harmonic part: a key or
  collection change, or a chord the new harmony settings never end a phrase on (see
  [The carry-in after a change](session-engine.md#the-carry-in-after-a-change)). A carry-in
  without the field is refused. In an `ifk5.` key the carried chord may be a seventh chord, held
  with its `seventh` (its pitch class and quality), read as the worker reads it: the seventh's
  stack and quality are checked, not its fit to the key, as for the triad, whose fit is what is
  judged. Every older key reads the carried chord as a triad only and refuses a `seventh` field
  (v3.3 chunk 8). From no phrase (the doodle's join into a Jam's phrase 1) it keeps
  its `origin: 'none'` and holds only the doodle's last concert pitch, reached by no interval and
  owing no recovery, and the register window; it is accepted only beside a steering block.
- `myInstrument` is `null` for a built-in instrument, whose profile the controls name by its id.
  For my instrument it is `[displayName, concertMinMidi, concertMaxMidi, chromatic, diatonic]`:
  its display name, its concert range (lowest and highest MIDI note) and its transposition
  (chromatic and diatonic counts). Its id is not stored, the controls already naming
  `my-instrument`; its register windows are rebuilt from the concert range by the built-in window
  policy. The clef, the template, the written range as entered and the input kind are not part of
  the generator-facing profile and are never stored, so two phrases that differ only by my
  instrument's clef have the same key.
- `rhythmLock` is the request's rhythm lock group as the generation request holds it (the lock's
  state, pending or locked with its four bars, the allowed rhythm changes and whether the phrase is
  a tenser one), or `null` when the lock is off.
- `steering` is the request's steering block (the target rhythm with its band, the melodic moves
  with their strength), or `null` when nothing steers. Neither the doodle, its raw notes, the drift
  nor the capture tempo is ever stored: the steering block and the join are what the generator
  read, and they are enough to replay the phrase.
- `chordFamilies` is the intent's chord families: a JSON object holding, for each capability, its
  name mapped to its level, written in `CHORD_FAMILY_IDS` order; today the one capability, the
  Seventh chords level under `seventh-chords` (`off`, `sometimes`, `favored`,
  `stronglyFavored`).

The older versions are decoded only, never written. `ifk4.` (every phrase's key in v3.2) is the
first nine entries above, its carried chord a triad only. `ifk3.` (every phrase's key in v3.1) is the
first seven entries above, its carry-in only from a phrase. `ifk1.` (a built-in phrase's key
before v3.1) is a 7-tuple `[requestId, seed, controls, musicalProfile, isCustom, phraseNumber,
carryIn]`, and `ifk2.` (my instrument's key in v3.0) the same seven entries then my instrument's
entry. Their `musicalProfile` slot holds v3.0's profile name, `Neutral` or `Jazz`, which decoding
turns into that profile's figure levels (`levelsForProfile`), whatever `isCustom` says. A key of
versions 1 to 3 decodes with no rhythm lock group and no steering block, and never holds a
carry-in from no phrase, having no form for it. A key of versions 1 to 4 decodes with the Seventh
chords level at Off. The [replay-key corpus](testing.md#replay-key-corpus) of `ifk1.` keys
recorded on v2.0.0, and the v3.0, v3.1 and v3.2 corpora, hold that an old key still plays the same
phrase. Since `src/` writes only `ifk5.`, the `ifk4.` suites and the corpora write their `ifk4.`
keys with a test helper (`tests/unit/generation-worker/ifk4-key-writer.ts`), which refuses a level
above Off and a carried seventh, as an `ifk4.` key can hold neither.

The key stores only owning inputs: a built-in's instrument profile, the register intent, the
concert tonal center, the measure count and the meter are rebuilt from them. It holds no played
notes (a steering block holds rhythm positions and kinds of move, no pitch, and a join from no
phrase the one pitch the generator starts from) and nothing beyond the controls, the figure
levels, my instrument's owning profile fields, the two request groups and the chord families; no
worker message id (replay always uses id 1, which never affects the outcome), and no
app version or commit, so a later generator change may replay an older key differently.

`encodePhraseReplayKey` and `announcePhraseReplayKey`
(`src/generation-worker/phrase-replay-key.ts`) build the key and its console line; that module also
owns the five prefixes, the control order and `PhraseReplayKeyError`.

### Decoding

`decodePhraseReplayKey` (`src/generation-worker/phrase-replay-key-decode.ts`) checks the prefix and
version first, accepting `ifk1.` to `ifk5.` and rejecting any other version (`ifk6.` among them)
as unsupported. A payload that is not strict, canonical, unpadded base64url, not UTF-8, not JSON,
or not its version's tuple with the right slot types throws a typed `PhraseReplayKeyError`, as do
an `ifk3.` to `ifk5.` key's levels with a missing or unknown figure or an unknown level (read
through the figure-levels parser), an `ifk4.` or `ifk5.` key's malformed rhythm lock group or
steering block (read through `parseRequestRhythmLock` and `parseSteeringBlock`, refused naming slot
7 or 8 and the reason), an `ifk5.` key's chord families naming a capability this version does not
know, missing one, or giving a known one an unknown level (read through `parseChordFamilies`,
refused naming slot 9 and the reason, rather than replayed without it), an `ifk1.` or `ifk2.` key whose profile name is no musical profile, an `ifk1.` key naming
`my-instrument`, an `ifk2.` key naming a built-in, and an `ifk3.` to `ifk5.` key whose
`myInstrument` slot disagrees with the instrument its controls name. An `ifk5.` key's carry-in is
read through `parseCarryIn` taking a carried seventh (`'triad-or-seventh'`), as the worker reads
it, either origin, a malformed seventh refused with the `CarryInError` reason; an `ifk4.` key's
through `parseCarryIn`, either origin, triad only; an older key's through `parsePhraseCarryIn`,
v3.1's form, which refuses an `origin` field. My instrument's profile is rebuilt from its
stored fields by `deriveMyInstrumentProfile`
(`src/generation-worker/generation-worker-inbound.ts`), the derivation the worker's inbound parser
checks a my-instrument profile with, taking no clef; a profile no my instrument can have is refused
by its own typed error (`MyInstrumentError`, `TranspositionIntervalError`). The owning fields are
then validated and the full
`GenerationIntent` rebuilt by `rebuildGenerationWorkerIntent`, the same validation
`parseGenerationWorkerIntent` runs on a `generate` message (see
[Generation Worker protocol](#generation-worker-protocol)), the decoder handing it an `ifk5.`
key's level, or Off for an older key, which holds none. There is no parallel schema and no default: a missing
or invalid field, a carry-in from no phrase without a steering block, or a
phrase number that does not follow its carry-in, is rejected, never repaired.

### Replaying a key

```sh
npm run replay:phrase -- 'ifk5.…'   # or an older 'ifk1.…', 'ifk2.…', 'ifk3.…' or 'ifk4.…' key
npm run replay:phrase < console-line.txt   # the key, or a whole copied console line, on stdin
```

`scripts/replay-phrase.mjs` loads `src/generation-worker/phrase-replay.ts` through Vite's
`runnerImport`, so replay adds no dependency. It picks the single `ifk<N>.` token out of its input
(none, or more than one, is an error), decodes it, builds the envelope
`{ type: 'generate', id: 1, intent }`, round-trips it through JSON as a worker message's structured
clone would, and hands it to `createGenerationWorkerRuntime(...).handleMessage`: the same runtime,
protocol parser, request handler and generator the browser worker runs, from a cold rhythm-domain
memo, which gives the same result as a pre-warmed one. Replaying the same key twice prints the same
JSON.

It prints one JSON document `{ key, keyVersion, phraseNumber, input, output }`:

- **`input`**: every intent field verbatim, copied by name, the Seventh chords level
  (`chordFamilies`, Off for every key before `ifk5.`) among them, plus readable additions: the seed in `seed1-` form, the
  written and concert tonal centers with their key names, the instrument's concert range and the
  register windows with note names, the carry-in with named pitches (a carried chord named as
  each bar's chord is, below), the rhythm lock group and the
  steering block verbatim (`null` when the request has none, as for every key before `ifk4.`), and
  the exact worker envelope replayed.
- **`output`, phrase** (`kind: 'generation_success'`): the resolved request with its register and
  register window; the bars numbered from 1, each with its chords (1-based start beat, duration,
  concert and written chord symbols, roles, and the quality, pitch classes and pitch names of the
  chord the symbol names: for a seventh-form chord the seventh chord's quality, `major-seventh`,
  `minor-seventh`, `dominant-seventh` or `half-diminished-seventh`, and its four notes; for a
  triad, the triad's, as before v3.3) and every note and rest in order (1-based onset beat,
  duration, concert and written pitch as MIDI number and name, ties); the selected harmony; the
  ending (endpoint class, final chord, last sounding note); the carry-out derived with the key's
  phrase number, or the reason there is none; the provenance (with what the rhythm lock did,
  `rhythmLockOutcome`, and the rhythm change drawn, `rhythmChange`, when they apply); the
  diagnostics; and the raw outcome
  verbatim. Written pitches and names come from the existing notation path, so they match what the
  staff shows; replay adds no transposition of its own.
- **`output`, generation failure** (`kind: 'generation_failure'`): the failure code, the
  diagnostics and the raw outcome.
- **`output`, crash** (`kind: 'crash'`): the crash response's id, error name and message.

The exit code is `0` when the replay ran, whether it produced a phrase or a generation failure; `1`
when no key was given, the key is malformed or unsupported (a one-line message on stderr, nothing
on stdout, no generation run), or an unexpected internal error occurred; `2` when the worker path
crashed, the JSON still being printed with output kind `crash`.

## Canonical rhythm-domain memo

`src/domain/generation/orchestration/canonical-rhythm-domain.ts` memoizes the seed-independent
canonical rhythm domain `makeRhythmCandidateDomain` expands, so a repeated generation or
regeneration against an already-seen rhythm setting skips the expensive Step 6 enumeration.

- **Key.** The memo key is built from the grammar version plus the five rhythm-relevant fields of
  the _normalized_ input: note density, rhythmic variety, silence density, syncopation, and
  tension arc (all taken from `intent.controls`, normalized by `normalizeRhythmExpansionInput`).
- **What's stored.** A miss builds the setting's domain exactly once, in its canonical iterator
  order, and stores either the complete, deep-frozen candidate list
  (`{ kind: 'canonical_rhythm_domain', grammarVersion, input, candidates }`) or the typed
  `NoLegalRhythmPlan` result, memoized as-is. A hit returns the exact same frozen instance without
  touching the grammar again.
- **Build jobs.** Every entry is built by a build job over the planner's stepped builder
  (`createRhythmDomainBuilder` in `rhythm-planner.ts`). One step is at most one gesture unit: one
  gesture (the rhythmic idea of measures 1-2, which measures 3-4 answer with a varied copy) with
  all its answer lists and syncopation templates. The builder produces exactly what
  `makeRhythmCandidateDomain` plus a full drain of its candidates would. A lookup miss runs the job
  to the end at once; `beginBuild` starts a resumable, cancellable job that the Worker's pre-warm
  runs in slices (see [Pre-warm](#pre-warm)). Both store an identical entry. A lookup of a setting
  whose pre-warm job is unfinished finishes that job synchronously rather than starting over; a
  lookup of another setting leaves the unfinished job to resume later. At most one unfinished job
  exists per memo: beginning one for a new setting cancels the old one, which writes nothing.
- **Per-seed ranking.** The memo never ranks anything — ranking is seed-dependent and stays outside
  it. `generation-orchestrator.ts` looks the domain up via `buildRhythmDomain`, then calls
  `rankMaterializedRhythmCandidates(domain.grammarVersion, domain.candidates, intent.seed)`
  (`candidate-ranking.ts`) fresh for every call, over the already-materialized candidate list, so a
  memo hit still produces a correct seed-specific search order without re-expanding the grammar.
- **Lifetime and bound.** `SHARED_CANONICAL_RHYTHM_DOMAIN_MEMO` is the module-level instance
  `generatePhrase` defaults to (`options.rhythmDomainMemo` can override it, which the perf harness
  and golden tests use to get a fresh, empty memo per measurement). It lives for the worker's whole
  lifetime — the worker module never reconstructs it. The finite v2 control catalog carries only
  3 note densities × 3 rhythmic varieties × 3 silence densities × 3 syncopations × 4 tension arcs =
  324 distinct rhythm settings per grammar version, but their bytes are not small. Measured as
  retained heap, the slowest setting to generate (Sixteenth / Heavily varied / Sparse / Active
  displacement / Build, 1,797 candidates) holds about 37.1 MiB, and the largest domain
  (Sixteenth / Heavily varied / Sparse / Straight / Build, 2,932 candidates) about 49.4 MiB, down
  from 38.5 MiB and 58.5 MiB before the cold-generation speed-up. So the memo is a size-bounded
  least-recently-used cache: it keeps the entry of the setting in use (the one last looked up or
  last stored by a completed pre-warm) plus 100 MiB
  (`RHYTHM_DOMAIN_MEMO_OTHER_ENTRIES_BUDGET_BYTES`) of estimated size for all other entries
  together. An entry's size is estimated when it is stored, at 1.5 bytes per character of its
  candidates' identity strings (`estimateCanonicalRhythmDomainBytes`; 0 for a no-plan result), a
  factor calibrated against the worker's retained heap measured by M5, `npm run measure:memo-heap`
  (`scripts/measure-memo-heap.mjs`), which visits every rhythm setting through `generatePhrase`.
  A lookup hit, or a pre-warm of an already-stored setting, refreshes that entry's recency; a
  lookup miss or a completed pre-warm stores its entry as the most recent, then evicts the least
  recently used others until they fit the budget. An evicted setting is rebuilt identically on its
  next lookup or pre-warm: eviction costs time only, never output. A domain already handed to a
  caller stays valid after its entry is evicted.
- **Byte-identical proof.** `tests/unit/domain/generation/orchestration/generation-outcome-golden.spec.ts`
  replays a golden fixture of 8 intents — `GENERATION_OUTCOME_GOLDEN_V2`, recorded from the
  pre-memo baseline orchestrator and re-recorded (v1 → v2) for the signed-off tension-binding
  correction, which changed exactly two of the eight hashes — against the current orchestrator and asserts
  `fnv1a32(JSON.stringify(outcome))` matches exactly in three ways: a cold call on a fresh, empty
  memo; a warm call (second `generatePhrase` call for the same intent on the same memo instance,
  i.e. a memo hit); and, for every success case, that a warm-memo call with a _different_ seed
  produces the exact same hash and deep-equal outcome as a fresh-memo cold call for that same
  seed. Together these prove the memo changes only what work is repeated, never what
  `generatePhrase` returns.
- **Memo is independent of enumeration speed.** The memo caches the _result_ of
  `makeRhythmCandidateDomain`; Step 9 itself did not touch the Step 6 enumeration. The later
  enumeration speed package (see
  [rhythm-phrase-structure.md](music/rhythm-phrase-structure.md) and
  [generation-latency.md](generation-latency.md)) makes that first materialization faster with
  byte-identical output, so the memo and the golden fixture are unaffected by it. The
  cold-generation speed-up that followed (candidates rejected before they are assembled, freezing
  only when a candidate is published, rhythm tie keys hashed incrementally, build jobs) is
  byte-identical too; the cold-generation goldens prove it over the whole catalog (see
  [Testing](testing.md#unit-fixtures-goldens-and-manifests)).

### Pre-warm

Pre-warm builds the memo entry for the rhythm setting the player is on while the workspace sits
idle, so the first Generate on that setting finds it already built. It changes only when the work
is done, never what `generatePhrase` returns: a generation on a pre-warmed memo is byte-identical
to one on a cold memo.

- **Policy.** `src/components/workspace/prewarm-policy.ts` defines `WorkspacePrewarmPolicy`
  (`'enabled' | 'disabled'`). `App.vue` reads it once from the page URL through
  `prewarmPolicyFromSearch(window.location.search)`: no `prewarm` parameter or `?prewarm=on` is
  `enabled`, `?prewarm=off` is `disabled`, and any other value throws, so a mistyped URL never
  measures the wrong mode. `?prewarm=off` is the latency measurement switch: the only way to load
  the production page with cold generation. `composeWorkspaceSession` hands the session the
  client's `prewarm` only when the policy is `enabled`; `disabled` posts nothing at all.
- **Triggers.** `createGenerationSession` (`use-generation-session.ts`) posts a pre-warm for the
  controls a phrase would be generated with right now (note density already resolved against the
  window's width): once when the session is created, after every applied `setControl`,
  `setFigureLevel` or `selectPreset`, and after a width crossing.
- **Dedupe.** `createRhythmPrewarmTrigger` (`src/composables/generation-session-prewarm.ts`) posts
  only when the width-resolved rhythm setting differs from the last one it posted. Its key,
  `rhythmSettingKeyOf`, is the same five controls the memo is keyed by, so an edit to a non-rhythm
  control (tonal center, tempo, contour and so on), or a width crossing that leaves the generated
  note density unchanged, posts nothing. A unit test pins the key to the memo's rhythm input for
  every rhythm setting.
- **Fixed identity.** Every pre-warm intent carries seed 0 (`PREWARM_SEED`) and the request id
  `workspace-prewarm` (`PREWARM_REQUEST_ID`). The rhythm domain does not depend on the seed, so
  any fixed value works, and a fixed one means pre-warm never draws from the session's seed or
  request-id providers: a queued seed sequence is drawn exactly as it would be with pre-warm off.
- **In the worker.** The client's `prewarm(intent)` posts `{ type: 'prewarm', intent }`: no id is
  consumed, nothing is awaited, and it does nothing once the worker is unusable (the next
  `generate` reports that failure). The runtime calls `beginRhythmDomainPrewarm`
  (`rhythm-domain-prewarm.ts`), which starts the memo's build job for the intent's rhythm input.
  It starts nothing when the entry is already memoized (it only refreshes that entry's recency),
  or when the intent's harmony has no legal plan (`generatePhrase` would never reach the rhythm
  domain); a setting whose entry was evicted is built again. A newer pre-warm of another
  setting cancels the unfinished one. An exception inside a slice cancels the job and is rethrown,
  so the worker fails loudly.
- **Slices and preemption.** The runtime runs the current job in slices of about 8 ms
  (`DEFAULT_PREWARM_SLICE_BUDGET_MS`), checking the clock after each step, with at most one slice
  scheduled at a time. A `generate` that arrives meanwhile is served between two slices, so it
  waits for at most about one slice. If it asks for the setting being pre-warmed, its memo lookup
  finishes the remaining build at once; otherwise the unfinished job resumes afterwards.
- **Why a `MessageChannel`.** `generation.worker.ts` schedules each slice by posting to a private
  `MessageChannel`, which yields to the worker's message queue without a timer. Measured in
  Chromium, Firefox and WebKit on the slowest setting, with a small-setting `generate` posted
  40 ms into its pre-warm, the `generate` waited at most 3 ms, 4 ms and 9 ms respectively before
  the worker picked it up, and the whole pre-warm took at most 14 ms longer than its own work.
  `setTimeout(0)` preempted as well, but browsers clamp nested timers to 4 ms, which stretched the
  pre-warm by 180-270 ms.
- **Shared with the session runner.** The session runner uses the same worker and memo (see
  [Session wiring](#session-wiring)), so a setting pre-warmed at Idle is already built when a
  practice session generates on it.

## Pre-generation at Idle

From v3.0, while the workspace is Idle with a phrase 1 a session could start from, it generates in
the background, one after another, up to four phrases that would follow phrase 1 in a session
(phrases 2 to 5), on the one generation Worker, and Start hands them to the session. The pure part,
the plan that builds each request as the session would and the engine's check before spending a
phrase, is in [Phrases pre-generated at Idle](session-engine.md#phrases-pre-generated-at-idle).
The workspace part has two pieces:

- **The Idle background slot** (`src/composables/generation-session-pregeneration.ts`, in the
  entry chunk): it holds the abort of the background attempt in flight, at most one at a time.
  `yieldingToPlayer(slot, generate)` is the Idle flow's generate seam: before posting each player
  request it calls `slot.yieldToPlayer()`, synchronously, which aborts that attempt.
- **The orchestrator** (`createWorkspacePregeneration`,
  `src/components/workspace/workspace-pregeneration.ts`, loaded with the session controller): it
  steps the plan, posts each attempt with its own abort signal through the Worker client, checks
  each success's fit, keeps the ready phrases in memory and hands them to Start.

**When it runs.** Only while the pre-generation policy is `enabled` and every session start
condition holds: the controller's start blocker is none (no session or count-in, no Review
showing, phrase 1 drawn, no Idle operation, no notation error or generation failure, a rhythm
setting that allows generation, the staff shown, no room notice; see
[Start conditions](session-engine.md#start-conditions)). The queue starts once the controller is
built, so after the prewarm the generation session posts when it is created. When a condition
stops holding, the attempt in flight is aborted and the ready phrases are kept; when they all hold
again, pre-generation resumes after the last ready phrase. So nothing runs while a Review shows.
The plan stops at four ready phrases, or at a phrase whose standalone attempt failed, and is tried
again only after a discard or a window change. Nothing is ever saved: the queue lives in memory
and is gone on reload.

**Not an operation.** A background attempt sets no operation state, locks no edit and never counts
as an Idle generation for `Start session`, so it never blocks a start. It is no pre-warm either:
it carries the plan's seed and a real request id from the page's provider.

**Yielding to the player.** Every player request at Idle (Generate, Regenerate, the retries, the
regeneration of a profile or instrument switch, the room notice's and the replacement runs, the
fresh phrase 1 after a session) goes through `yieldingToPlayer`, which aborts the background
attempt first. The Worker client then cancels it as it cancels any request: it rejects it with
`GenerationCancelledError`, terminates the Worker and starts a fresh one, posts every other
pending request again, and, with the prewarm policy enabled, posts a prewarm of the cancelled
intent. The player's request is posted after that, never cancelled and never queued behind
background work; the fresh Worker serves it between two slices of that prewarm. Unless a Vary
settings mutation landed on the cancelled phrase, its rhythm setting is phrase 1's, the one the
player's request and the restarted pre-generation both use.

**Discards and re-checks.** The queue belongs to one key: phrase 1 (the Idle result, and so its
session seed), the generation controls except tempo, the instrument included, the seven figure
levels, (v3.3) session mode's Seventh chords level, `Vary settings`, `Tension across phrases`, the
[restriction in force](music/lexicon.md#key-and-mode-restriction), none in force and one allowing
every key and mode counting as one, as Start takes them, and (v3.2) the
[rhythm lock](music/lexicon.md#rhythm-lock), its allowed rhythm changes and Vary settings' allowed
groups, whose change discards whether or not it acts on phrases then; never the preset selection itself, so
saving, renaming or deleting a preset, or choosing one, that changes none of these keeps the
queue. The orchestrator watches that key; any change aborts the attempt in flight, empties the
queue and starts again from the new phrase 1 once the change is over. A change of tempo or `Rising tempo` discards nothing: tempo never reaches a
request, so a ready phrase's intent is only stamped with the tempo of the start. On every staff
layout report at Idle (a passive observer on the Idle layout gate's port) and on every crossing of
the `bp-tablet-landscape` width, the orchestrator re-checks the ready phrases in order: each must
still re-derive identically with the window read now (the density step-down) and still fit the
layout a session would hold now, through the same staff planner and held-layout fit the session's
display uses. The first that does not is discarded with every phrase after it, and pre-generation
resumes from there. A width crossing, whose new density may change the next request, or a
re-check that discarded a phrase also aborts the attempt in flight. None of these re-checks runs
during a session (the start blocker is `session_active`): a layout report or a crossing then
re-checks nothing and leaves the ready phrases as they are, and the re-check runs once every start
condition holds again, back at Idle.

**Start's take.** `take(heldLayout)` runs inside the Start click: it aborts the attempt in flight,
never waiting for it, re-checks the ready phrases' fit against the start's held layout and drops
them from the first that does not fit, and returns the rest, which the start passes to the runner
as `SessionStart.readyPhrases`. The take does not empty the queue, so a count-in that ends back at
Idle on the same phrase 1 reuses it. Nothing is topped up during a session.

**The page-URL switch.** `pregenerationPolicyFromSearch(window.location.search)`, beside the
prewarm switch in `src/components/workspace/prewarm-policy.ts`, reads `WorkspacePregenerationPolicy`
once in `App.vue`: no `pregeneration` parameter or `?pregeneration=on` is `enabled`,
`?pregeneration=off` is `disabled`, and any other value throws. `disabled` builds an orchestrator
that never runs and whose take is always empty.

**A stale phrase 1.** At Idle an ordinary edit never regenerates phrase 1, so the settings it was
generated under can differ from the current ones (master spec §16). The Idle result records them:
`WorkspaceSessionResult.settings` holds the chosen controls and the profile selection its request
was built from (`createWorkspaceGenerate` reads them as the request is posted; the intent holds the
density the window gave, which is not a setting). The plan starts from them
(`PregenerationStart.phraseOneSettings`, built by `phraseOneSettings` in
`src/session/stale-phrase-one.ts` at the tempo in effect), so phrase 2 is planned joined to phrase 1
as after a settings change at their boundary, as the session engine joins it when the player uses
that phrase 1 ([Phrase 1's own settings](session-engine.md#phrase-1s-own-settings)). A stale phrase
1 stops nothing. Any error while the orchestrator runs, a `CarryInError` included, is a
programming error: it aborts the attempt in flight, empties the queue and stays stopped until the
key changes, and the controller throws the error out of band (a microtask), the unhandled error it
is, since there is no session to end.

## Unsupported rhythm settings

`src/domain/controls/unsupported-rhythm-settings.ts` names the six note-density + silence-density

- syncopation combinations that have no legal four-bar plan under grammar `rhythm-mvp-v1` for any
  tension arc (Quarter+Sparse+Active displacement, Quarter+Breath-heavy+Active displacement,
  Sixteenth+Sparse+Active displacement, Sixteenth+Conversational+Active displacement,
  Sixteenth+Breath-heavy+Occasional offbeats, Sixteenth+Breath-heavy+Active displacement), as a
  single deep-frozen constant, `UNSUPPORTED_RHYTHM_SETTINGS`. This is a documented grammar limit, not
  a musical judgment: deleting the constant and the block it powers is the whole migration once a
  grammar fix makes these settings playable.

* **`isUnsupportedRhythmSetting(setting)`** judges a setting as generated: its note density is the
  one the rhythm grammar receives. The list is keyed that way.
* **`isRhythmSettingBlocked(chosen, noteDensityContext)`** is the predicate every consumer (the
  session's `generate`/`regenerate`/`retryGeneration`/`selectInstrumentProfile`, the idle fit run
  before each attempt and on each width crossing, the room-notice reactions, `WorkspaceHeader`
  and `RhythmControls`) calls against the player's chosen rhythm setting. It resolves the note
  density first (`generatedRhythmSetting`), so below `bp-tablet-landscape` a combination
  unsupported only because of a chosen `Sixteenth` blocks nothing, and a crossing can block or
  unblock the same chosen setting. The suggestion is computed from the generated setting too, so
  it never proposes `Sixteenth` below the width.
* **Message.** `UNSUPPORTED_RHYTHM_SETTING_MESSAGE` is the fixed, calm sentence shown when blocked:
  "This mix of note density, silence, and syncopation can't form a four-bar phrase yet. Try a
  lighter syncopation, a different note density, or another silence setting."
* **Suggestion.** `suggestNearestSupportedRhythmChange(setting)` names the deterministic
  single-control nearest supported change — syncopation one step lighter first, then silence
  density by catalog distance, then note density by catalog distance — and
  `describeRhythmSettingSuggestion` renders it as one sentence ("Suggested change: … instead of
  …"). The suggestion is text only: nothing in the workspace ever applies it for the player.
* **Where shown.** `RhythmControls.vue` renders the message plus suggestion as an
  `.inline-alert.alert-notice` directly under its three rhythm fields, `v-show`n only while
  blocked.
* **Live region.** The same paragraph is always rendered (`role="status"` `aria-live="polite"`
  `aria-atomic="true"`), with its text emptied rather than the element removed whenever the setting
  is supported, so assistive technology reliably hears the transition in and out of the blocked
  state rather than missing an element that was never mounted.
* **Presets never land on them.** Neutral and Jazz are frozen replacement bundles
  (`Gentle diatonic/Quarter/Straight/Sparse/Arch/Middle` and
  `Gentle diatonic/Eighth/Occasional offbeats/Conversational/Wandering/Varying` respectively); by
  construction neither preset's density/silence/syncopation triple is in
  `UNSUPPORTED_RHYTHM_SETTINGS`.

## Note density below `bp-tablet-landscape`

Below the tablet-landscape layout's width (64rem), `Sixteenth` can't be chosen and a chosen
`Sixteenth` generates as `Eighth`; the chosen value is kept and applies again to the next phrase
generated at or above the width. The pieces, and why they are built this way:

- **One pure function decides the density.** `resolveGeneratedNoteDensity(chosen, context)` in
  `src/domain/controls/generated-note-density.ts` takes the chosen density and a
  `NoteDensityContext` — `belowTabletLandscape` and `sessionSteppedDown` — and returns the density
  a phrase is generated with. `resolveGeneratedControls` applies it to a whole controls object.
  The session engine will pass `sessionSteppedDown: true` once a session has generated a phrase
  with `Eighth` this way, so its density never steps back up; at Idle it is always `false`. Keeping
  the rule pure lets every case be unit-tested without a browser, and gives the session engine the
  same function the workspace uses.
- **The width comes through an injected provider, read at generation.** The session takes a
  `ViewportWidthProvider` (`src/session/viewport-width.ts`) and reads it each time it builds a
  generation intent (`freshIntentFromControls`, once per attempt of a fit run, whatever started the
  run), so a phrase takes the width the window has when that phrase is generated. It also subscribes
  to the provider's crossings and mirrors them in `state.noteDensityContext`, so the controls and
  the unsupported-rhythm block follow the window at Idle without waiting for a generation.
- **The intent stays free of browser state.** The intent receives the resolved controls: its
  `controls.noteDensity` is a plain `Eighth` or `Sixteenth`, and nothing about the window reaches
  `createGenerationIntent`, the Worker or the generator. `state.controls.noteDensity` keeps the
  chosen value; the substitution is not a manual edit, so it never makes the preset selection
  Custom.
- **A crossing never regenerates.** Neither the provider's crossing handler nor anything reading
  `noteDensityContext` starts a generation; only the player's actions do. A crossing can stop one:
  when it makes the rhythm combination blocked while a fit run is retrying or shows no score, the
  run stops at once (see [The run token](#the-run-token)). The phrase on screen is
  redrawn at the new size by `PhraseScore`, as for any resize, under its own
  `(max-width: 63.9375rem)` layout query.
- **The control shows the density generated with.** `RhythmControls` passes
  `SegmentedControl` a `Sixteenth` option with `disabled` and `describedBy` below the width, and
  checks the resolved density, so a stored `Sixteenth` shows as `Eighth`. The disabled segment is a
  native `disabled` button named by the `field-note` "Sixteenth isn't available on small screens."
  with `aria-describedby`; `SegmentedControl` skips unavailable options in arrow-key, Home and End
  selection and refuses to check one. Choosing the checked `Eighth` while it stands in for a stored
  `Sixteenth` emits nothing, so the stored `Sixteenth` is kept.

## Idle fit run and the room notice

At Idle, a phrase whose notes are too wide for the room the window gives the staff is never
drawn: the workspace generates another one with a fresh seed (the number that picks which phrase
the generator returns for the same settings) and shows the first that fits. A window with no room
for the staff at all, or a run whose attempts were all too wide, shows the "staff needs more room"
notice instead of the staff. The notation error is kept for the failures a retry of the drawing
can cure. Two sibling modules of `use-generation-session.ts` hold this:
`src/composables/generation-session-fit-round.ts` (the run) and
`src/composables/generation-session-room-notice.ts` (the reactions around the notice). Neither
owns session state: both read and write the shared state object the root composable builds.

### Fit before drawing

- **Every Idle generation is one fit run.** Generate, Regenerate phrase, Retry generation, the
  regeneration of an instrument-profile switch, the new phrase generated when the no-room notice
  clears, the replacement for a phrase a window change leaves too wide, and a round under the
  too-many-notes notice all call the runner's `run(start)`. `start` says what the staff shows
  meanwhile: `keep_screen` leaves it as it is (a phrase kept on screen, the notice kept for a
  round under it, or nothing); `no_score` drops the phrase and any notice first.
- **The check runs before anything is drawn.** Each generated attempt goes to `checkFit`, which
  runs the engraver's own planning (`planWrittenPhraseFit`, see
  [Pre-draw checks](notation-engraving.md#pre-draw-checks)) against the staff's latest layout
  inputs: the container width and, below `bp-tablet-landscape`, the height budget. It answers
  `fits`, `notes_too_wide` or `no_room`. Only a fitting attempt is set as `result` and handed to
  `notate`. A too-wide attempt drawn and then taken away would flash on screen; checked first,
  `PhraseScore` only ever receives a phrase it can draw, and a phrase kept on screen stays visible
  and untouched through the Loading until its replacement is drawn. The check is the planning code
  drawing runs, not an estimate, so the two never disagree about a phrase.
- **A draw that still fails.** The window can change between the check and the draw. A draw that
  then fails with `notation_notes_too_wide` counts as a too-wide attempt: the score is dropped and
  the run goes on to its next attempt. One that fails with `notation_no_room` ends the run on the
  no-room notice. Any other draw failure keeps that attempt as the result, with the retryable
  notation error.

### Attempts

- **Budget.** A run is the first attempt plus up to three fresh-seed retries: at most four
  attempts (`FIT_RUN_ATTEMPTS`), whatever started it (UI/UX decision D134). Each round under the
  too-many-notes notice starts a new count.
- **One seed and one request id per attempt.** Each attempt builds its own intent with
  `freshIntentFromControls`: one fresh seed and one fresh request id from the injected providers,
  so every attempt is a different phrase and the one drawn keeps its own seed, which reproduces
  it. `latestIntent` follows every attempt; `result` changes only for the attempt drawn.
- **Density read per attempt.** The same call reads the window's width, so each attempt is
  generated with the note density (the setting for the shortest common note value in a phrase)
  the width gives at that moment: a chosen `Sixteenth` generates as `Eighth` for an attempt made
  after the window crossed below `bp-tablet-landscape`, even mid-run.
- **One operation, one Loading.** `operation` stays `generating` from the run's start through
  every attempt and check, and turns `notating` only for the draw of a fitting attempt. So
  `ScorePanel` announces "Generating phrase" once per run and "Phrase ready" at most once, only
  when the run ends with a phrase shown (not on the notice, a notation error or Empty), and the
  controls stay read-only for the whole run.

### How a run ends

- **The first attempt that fits** is drawn, and any notice clears.
- **Every attempt too wide:** the notice shows with its `notes_too_wide` cause.
- **No room:** an attempt checked with `no_room` (the window narrowed during the run) ends the run
  on the notice with its `no_room` cause, with no further attempt, since no phrase can fit.
- **A generation failure** ends the run with the generation-failure banner and is not a counted
  retry: over the notice if one shows, with the kept phrase if one stayed on screen, and with no
  phrase if the Loading showed none.
- **A check that rejects** with a `NotationError` (the engraver module or its fonts did not load,
  or the staff has not reported its inputs yet) keeps that attempt as the result with the
  retryable notation error, so Retry notation can draw it once the cause is gone. Any other
  rejection is a programming error: it propagates, after the run has put the session back to idle.
- **A blocked rhythm combination:** before each attempt, and once the last attempt is too wide,
  the run checks the combination at the width now; when it blocks generation, the run ends with no
  phrase instead of another attempt or the notice (see [The run token](#the-run-token)).

### The run token

The generation Worker has no cancel: a request posted is always answered. The runner therefore
keeps a run token, which changes whenever a run starts or is stopped, and every step of an attempt
(after generating, after the check, after the draw) first checks that its run still owns the
token; a step of a stopped run does nothing.

When a width crossing makes the rhythm combination one that blocks generation while a run is
`generating`, `stopIfBlocked` decides by what the staff shows (v2.0 definition of done, item 26: a
phrase on screen stays while it fits):

- **Retries running, or no score kept.** When `retriesRunning` is true (an attempt was already too
  wide, or the run is a round under the too-many-notes notice), or no phrase is kept (`result` is
  `null`: a first Generate from Empty, or a run started with no score shown), it stops the run at
  once: the token changes, the operation returns to idle and `clearPhrase` leaves no phrase next
  to the unsupported-rhythm alert, the kept phrase, the notice and any generation-failure banner
  all gone. The Worker's response to the attempt in flight is discarded on arrival, and nothing
  from it is drawn. The workspace must show that empty state at once, not when the Worker answers,
  and the token is what lets the session stop waiting without a cancel.
- **The first attempt of a run with a phrase kept on screen** (Generate, Regenerate phrase or an
  instrument-profile switch from Ready) carries on, and the kept phrase stays visible through the
  Loading. If the attempt fits, it is drawn: the workspace is Ready, with the unsupported-rhythm
  alert since the combination is now blocked. If it is too wide, the check before the next attempt
  finds the combination blocked and ends the run on Empty.

A room check that is still waiting reads the same token (`epoch()`) to see that a run started or
stopped meanwhile.

### Layout failures outside a run

A redraw of the phrase on screen at Idle (a resize, a breakpoint crossing) or a Retry notation can
fail with a staff layout failure. `reportNotationFailure` hands it to `routeLayoutFailure` instead
of setting `notationError`:

- **`notation_no_room`** shows the notice with its no-room cause, starts no retries, and leaves a
  generation-failure banner in place.
- **`notation_notes_too_wide`** starts a replacement run with no score shown or, while the rhythm
  combination blocks generation, shows no phrase with the unsupported-rhythm alert, with no
  retries and no notice.
- **Any other code** keeps the retryable notation error.

### The room notice

`roomNotice` holds the notice's cause: `no_room` (the window has no room for the staff whatever
the notes: too narrow for the staff's fixed parts or, below `bp-tablet-landscape`, too short for
its two systems) or `notes_too_wide` (a run's attempts were all too wide). While it shows, no phrase
is shown; the phrase shown before it is dropped and never drawn again.

**Under the no-room cause.** Only the window or the key can bring room back, so the reactions run
the phrase-independent room check, `checkRoom` (`planStaffRoomForKey`). It plans from the height
budget and the width of the layout's fixed parts: the clef, key signature and time signature at
the start of the staff, and every measure at its narrowest width. The key signature (the sharps or
flats at the start of the staff that name the key) is the one the next phrase would have, spelled
from the current written tonal center and collection (`currentKeySignature`), because it sets that
leading width: seven sharps take more room than none. The check runs on:

- every change of the staff's layout inputs, that is every `layout-inputs` report;
- every change to a setting the phrase is generated from, a figure level or a preset choice that
  changes one included, but not an instrument-profile switch. Tempo, the audio mix and the theme
  change nothing the notes depend on, so they run nothing.

Once there is room, the notice clears and a run starts with no score shown; if the rhythm
combination blocks generation by then, no phrase shows, with the unsupported-rhythm alert, and
nothing generates until the player asks. An instrument-profile switch under this cause only
changes the selection: it runs no room check, and the notice and any banner stay (UI/UX decision
D134).

**Under the too-many-notes cause.** With no run active, each of these starts a round: a run with
the notice kept, dimmed, while it runs, and `retriesRunning` true from its start.

- **A wider staff container:** its width grew compared with the previous layout report. The
  reference width updates on every report, during a run too, so a widening during a run starts
  nothing and queues nothing. The room check runs first: with no room, the notice takes its
  no-room cause instead.
- **A change to a setting the phrase is generated from**, an instrument-profile switch included
  (tempo, the mix and the theme excluded).
- **Regenerate phrase**, or **Retry generation** under a banner.

If the change makes the rhythm combination one that blocks generation, no phrase shows, with the
unsupported-rhythm alert, and no round starts. A narrower window starts nothing, but it still runs
the room check, so a window narrowed to no room gives the notice its no-room cause.

**Stale room checks.** The room check is asynchronous: it may wait for the engraver module. Its
answer is dropped when a later check has started, a run has started or stopped, the operation is no
longer idle, or the notice has changed meanwhile, so only the latest check acts.

### State for the session screen

The session screen reads these read-only fields (the first two to decide whether a session can
start; see [The session screen](#the-session-screen)), so the state names them explicitly:

- **`roomNotice`**: `'no_room'`, `'notes_too_wide'` or `null`.
- **`retriesRunning`**: true from the first attempt found too wide, or from the start of a round
  under the too-many-notes notice, until the run ends.
- **`roomNoticeAnnouncements`**: goes up by one each time the notice begins and each time a round
  under it ends with every attempt too wide, and at no other time. It is a counter rather than a
  flag because the same notice must be announced again after a failed round: `ScorePanel` watches
  it, empties `notation-status`, lets the DOM update, then sets the visible sentence again.

### Decisions made while building

- **A phrase already being drawn stays.** A blocking width crossing stops a run only while it is
  `generating`. A phrase that has passed its check and is being drawn (`notating`) is drawn, and
  the workspace shows it as Ready.
- **A kept phrase outlives a blocking crossing during the first attempt.** Only the retries stop
  at once; the first attempt of a run from Ready is not a retry, so the phrase on screen, which
  still fits, is not wiped for it. The run ends on Empty only once an attempt is too wide.
- **Regenerate phrase and Retry generation under the no-room notice** run like a round: the notice
  stays while they run, and an attempt that finds no room lands back on it.
- **A change of cause is not announced.** Under the too-many-notes notice, a window narrowed to no
  room switches the cause and its sentence silently; only the notice beginning, or a failed round,
  is announced.
- **A check that rejects with a `NotationError`** keeps that attempt as a retryable notation error
  rather than retrying: the failure is the engraver's, not the phrase's, and another seed would
  meet it too.
- **The empty instruction** ("Generate a phrase to begin.") shows whenever no phrase and no notice
  show, as in v1, a Loading with no score included.

## The session screen

A practice session runs on the workspace itself: the staff starts from phrase 1, the Idle phrase,
and rolls on from there, and the header, the score toolbar and a cue row above the staff change.
The session controller decides what happens (see
[The session controller](session-engine.md#the-session-controller)); the components below only
show its state and pass on the player's clicks. Its `controller` prop is `null` until the
controller's lazy chunk has loaded, and no session can start then.

### The session action

- **The second header slot.** `button.btn.btn-lg.session-action`, right after the phrase action,
  reads `Start session` at Idle, `Stop` during a session, count-in included, and `Close review`
  while the last session's Review shows. Its width is fixed by the stylesheet, so the header
  doesn't shift when the label changes.
- **Enabled.** `Start session` is enabled only once the controller has loaded and every start
  condition holds (`controller.state.canStart`); `Stop` and `Close review` are always enabled.
  `phraseActionDisabled` (`session-action-policy.ts`) disables the phrase action while an Idle
  operation runs, under an unsupported rhythm, during a session, and in place while the Review
  shows.
- **One primary slot.** `primaryHeaderAction` (`session-action-policy.ts`) gives the
  `btn-primary` emphasis to exactly one slot, the next useful step: the session action during a
  session, while the Review shows (as `Close review`, whatever the hidden Idle state), in Loading
  (disabled until the new phrase lands), in Needs more room without a banner (disabled until the
  notice clears) and in Ready; the phrase action in Empty, and under a generation-failure banner or
  a notation error (its retry is the next step).
- **The Start click.** The header emits `start-session`, and `WorkspaceShell` handles it
  synchronously, inside the click: it closes the volume popover, calls `controller.start()`, which
  unlocks the audio and asks for the screen locks, then makes the start's one jump. Focus stays on
  the session action, which now reads `Stop`. When `controller.start()` answers `'asked'`
  instead, phrase 1 is stale: nothing started, no jump is made, and the stale-phrase prompt shows
  ([A stale phrase 1](#a-stale-phrase-1)).
- **`Start Jam`.** In Jam mode with no doodle kept the session action reads `Start Jam`, enabled
  exactly while a fresh Jam could start (`freshJamCanStart`, `session-action-policy.ts`: the
  controller loaded and a controller connected, no session, no review mode, no sheet, no
  orientation notice, Jam's staff showing its empty system); the shell passes it as `jamCanStart`.
  Its click, or the home note the cue row names, starts the Jam through `useFreshJam`
  (`use-fresh-jam.ts`), which calls Jam's `startFreshJam` under Jam's settings
  ([A fresh Jam on the audio clock](session-engine.md#a-fresh-jam-on-the-audio-clock)). The click
  makes the start's jump to Jam's own `staff-viewport` (the one holding `staff-jam`); the home note
  makes none, as a note's start in session mode. `Start Jam` names `jam-needs-controller` with
  `aria-describedby` while the cue row holds it, else `jam-notice` while Jam's staff shows it.
- **The jump.** Once, instantly, before the count-in's first click, `jumpForSessionStart`
  (`session-start-jump.ts`) scrolls the page for the layout the session holds. From
  `bp-tablet-landscape` up, it jumps to the top of the workspace only if the top edge of
  `staff-viewport` is outside the viewport. Below it, it moves by the least distance that puts the
  whole of `session-cue-row` and `staff-viewport` in view, never scrolling the cue row above the
  viewport. `WorkspaceShell` takes the scroll and the viewport's height through its `jumpView`
  prop (the window by default), so unit tests measure no real page.

### A stale phrase 1

When Start, or the starting note, meets a stale phrase 1 (master spec §16; the controller's side is
[A stale phrase 1 at Start](session-engine.md#a-stale-phrase-1-at-start)), the controller publishes
`state.stalePhrasePrompt` and `WorkspaceShell` shows `StalePhrasePrompt.vue`, in its own chunk
(`defineAsyncComponent`), outside the entry chunk. It is the design's `screens/stale-phrase-prompt/`
sheet: an `alertdialog` titled "This phrase is from before your changes", named by its title and
described by its body, with the starting note's paragraph first and its hint last when the note
opened it. It names the changed settings by their controls' labels in page order (Written key,
Collection, Instrument profile, Harmonic motion, (v3.3) Seventh chords, Tension, Note density,
Rhythmic variety, Syncopation, Silence density, Contour, Register, Leapiness, Arpeggio chaos, then
the Embellishments group's figures: Passing tone, Accented passing tone, Neighbor tone,
Appoggiatura, Diatonic enclosure, Chromatic approach, Chromatic enclosure): one, "A and B", "A, B
and C", or the first two and "{n} other settings". A figure is named when its level differs, and
Seventh chords when the Seventh chords level differs; the preset selection is never named, since
a change of selection alone changes no setting the generation reads.

- **On open** it closes the volume popover (the shell's start preparation) and puts focus on
  `Regenerate phrase`; Tab and Shift+Tab stay in the sheet.
- **`Start with this phrase`** calls `controller.useStalePhrase()` inside its click, then the
  start's jump; focus goes to the session action, now `Stop`. When a start condition no longer
  holds, nothing starts and focus goes as after a dismissal.
- **`Regenerate phrase`** dismisses it, puts focus on the phrase action and runs the session's
  `regenerate()`, the header's own action; nothing starts.
- **`Close`, Escape or a press on the backdrop** dismiss it; focus goes to the session action if
  enabled, else the phrase action if enabled, else `controller-status` (the connection sheet's
  rule). Closed by itself (the controller closes it when a start condition stops holding), focus
  goes the same way.

### The cue row

`SessionCueRow.vue` renders `session-cue-row` between the generation-failure banner's position and
`staff-viewport`, always present at one fixed height, so nothing below it moves when a cue comes
or goes. It holds at most one cue, by priority: the disconnect banner, then the count-in, then the
struggling notice, then the start line. It is not a live region, nothing in it is announced, and
its content changes with no animation.

- **The disconnect banner.** While a lost controller's countdown runs (the controller's
  `controllerLost`, see [A lost controller](session-engine.md#a-lost-controller)), a
  `p.inline-alert.alert-error.session-alert` holding `span.session-alert-text` reads
  "Controller disconnected — plug it back in to keep playing. Session ends in {n} s.", the number
  in `span.session-alert-countdown`, counting 30 down to 1. Below `bp-tablet-landscape` the
  stylesheet hides the clause `span.session-alert-clause` ("— plug it back in to keep playing"), so
  the phone reads "Controller disconnected. Session ends in {n} s.". It outranks every cue: a
  count-in under it keeps running, and shows again if the device reattaches before beat 4. `ol.count-in` of four `li.count-in-beat` reading `1 2 3 4`, all muted at
  first. The beat clicking now takes `is-current` and the beats before it `is-past`, on the audio
  clock (see [The audio-time agenda](session-engine.md#the-audio-time-agenda)); the row empties
  when the count-in ends.
- **The struggling notice.** `p.inline-alert.alert-notice.session-alert` holding
  `span.session-alert-text`, reading exactly "The generator is struggling with these settings.",
  while the controller's `strugglingNotice` is set and neither the banner nor the count-in shows.
  It never blocks anything.
- **The start line.** At Idle, while a note would start a session (the controller's
  `startingNote`, see [The starting note](session-engine.md#the-starting-note)), `p.start-note-line`
  reads "Play this note to start: {note}", the note's label in a `strong`, for example
  "Play this note to start: **B♭4**": the note in [written pitch](music/lexicon.md#written-pitch)
  with its [octave number](music/lexicon.md#octave-number). It is plain neutral text. It shows
  only with a controller connected, the connection sheet closed and `Start session` enabled.
- **The phone's actions.** From a session's start to its end, `session-cue-actions` at the row's
  trailing end holds a compact `btn btn-primary` `Stop`, which does exactly what the header's
  does, and the phone's compact `Volume`. The stylesheet shows them only below
  `bp-tablet-landscape`.
- **A fresh Jam's parts.** While a fresh Jam runs, the shell passes the row its phase and Jam's two
  parts (`jamSession`, `JamSessionCue`, from Jam's loaded code): `jam-capture` (`JamCapture.vue`,
  "Your doodle" and the numbers 1 to 4, the doodle's measures lit on the audio clock) during the
  capture, and `jam-writing` (`JamWriting.vue`) during a tentative generation measure, the
  generation measure and an extended wait (`jamCuePartOf`, `jam-session-cue.ts`). The count-in and
  the read-in measure show the controller's `count-in`; from phrase 1 the session's own cues. No
  doodle note, playhead or mark is drawn anywhere.
- **The review link.** At Idle, while the last session's Review is kept but not showing (after
  `Close review`), `btn review-link` reading "Review last session" sits at the row's trailing end,
  beside the start line or alone. The row emits `show-review`, which `ScorePanel` passes on to
  `WorkspaceShell` (see [Leaving and coming back](#leaving-and-coming-back)). A session start
  discards the Review, which removes the link.

### The audio mix

`MixControls.vue` sits in `score-toolbar`, after `generation-status`: on its own line below
`bp-tablet-landscape`, at the toolbar's trailing end from it up. It is never locked, at Idle or
during a session, and calls the audio transport's mix setters directly (see
[The mix](audio-transport.md#the-mix)). It holds two `mix-row`s: the four toggles, then the four
part switches in `mix-parts` followed by `Volume`; the stylesheet lays the rows out.

- **Toggles.** `Backing`, `Click`, `Melody guide` then `Rhythm guide`, each a `btn toggle-button`
  with `aria-pressed` and an `aria-hidden` `toggle-button-state` reading `on` or `off`, its
  accessible name the name alone. `Backing` and `Click` start on; both guides start off (a
  default, not a token). The guides sound only in a running session, from phrase 1's first beat
  (see [The guide playback](audio-transport.md#the-guide-playback)); their toggles stay usable at
  every time and keep their full labels at every breakpoint, the mix wrapping in order.
- **Part switches.** `mix-parts`, a `role="group"` named "Accompaniment parts", holds `Thirds`,
  `Counter-melody`, `Fills` then `Drums`, one `MixPartSwitch.vue` each: a `btn toggle-button`
  with `aria-pressed`, the name, its `aria-hidden` `toggle-button-state`, then its `part-light`,
  its accessible name the name alone. All four start off. Each calls the transport's
  `setPartOn` and saves its `mix.<part>On` setting with the value the transport then holds, as the
  other toggles do.
- **Sounds unavailable.** The mix reads the page's one sound-library loader through a read-only
  port, `SoundLibraryStatus` (`state` and `onStateChange`, beside the loader in
  `sound-library-loader.ts`): `createWorkspaceSession` builds the loader once, hands it to the
  transport and exposes it as `WorkspaceSession.soundLibrary`, which `App.vue` passes down through
  `WorkspaceShell` and `ScorePanel` (optional props there, none in tests). Once the loader has
  failed (its chunk failed to load, or a setup failed), the mix shows the parts unavailable: each
  part switch `disabled`, reading `off` with `aria-pressed="false"`, its light dark, and
  `aria-describedby` naming `mix-parts-note`, a `field-note` after the second `mix-row`: "Their
  sounds didn't load. Check that you're online, then reload the page." The shown state updates only
  while no session runs (`sessionTempo` null): a failure during a session changes nothing on screen
  until it ends, then shows. It is a display state only: nothing calls `setPartOn` or saves because
  of it, so the transport's mix and the saved `mix.<part>On` keep the player's choice and come back
  on the next load where the library loads (the session's end already counts failed parts off,
  see `failedParts()`). The parts' sliders stay live. While the library still loads, nothing
  shows and the switches stay usable.
- **Playing lights.** Each `part-light` (`aria-hidden`, never announced) takes `is-lit` while its
  part is lit. `ScorePanel` passes the controller's `sessionTempo` down; while it is set, the mix
  reads the lights once a frame (the browser's animation frames, a `frames` prop in tests), and
  with none it stops the loop and darkens them, so Idle costs nothing. Each frame, while the
  transport runs a session, `part-lights.ts` reads `heardPartNotes()`: a part with a note started
  and not over at `heardAt` is sounding, and a part is lit while it sounded less than one beat ago
  at the session's tempo now; a part switched off, or no session running, is dark at once and its
  hold forgotten. The heard notes are empty at Idle, in the count-in, before a Jam's phrase 1 and
  after Stop, so the lights are dark there. Below `bp-tablet-landscape` the lights show the same
  but are neither required nor checked.
- **The volume popover.** The toolbar's `Volume` button (`aria-expanded`, `aria-controls`) opens a
  `popover mix-volume-panel` with eight sliders (`range-input`), each in its `field-group`, a
  direct child of the panel: `Backing volume`, `Click volume`, `Melody guide volume`, `Rhythm guide
volume`, then `Thirds volume`, `Counter-melody volume`, `Fills volume` and `Drums volume`. The
  stylesheet's `mix-volume-panel` grid lays them in two columns of four from `bp-tablet-landscape`
  up, filled column by column, so the page and Tab order go down the first column then the
  second; one column of eight below. Their ranges, step and first-load levels come from each
  channel's `--mix-<channel>-volume-{min,default}` tokens and the shared `--mix-volume-max` and
  `--mix-volume-step`: backing, both guides and the four parts from 0, click from 0.2 so the click
  is never silent, up to 1, in steps of 0.05; backing, click and melody guide at 0.8 at first,
  rhythm guide at 0.6, thirds and counter-melody at 0.5, fills and drums at 0.6. These values are
  placeholders (ux Q31, v3.2 HG). A slider stays live while its channel is off, and a part's while
  its sounds are unavailable; a part's slider calls the transport's `setPartVolume` and saves
  `mix.<part>Volume` on release.
- **One popover, two openers.** `createMixVolumePopover` (`mix-volume-popover.ts`), built once by
  `WorkspaceShell`, holds which `Volume` opened the popover: the toolbar's, or the phone's compact
  one in the cue row. The popover opens anchored under that button, and exactly one popover
  element is ever in the page. Opening focuses the first slider. Escape closes it and returns focus
  to the `Volume` that opened it; a pointer press outside, or Tab out of it, closes it and leaves
  focus where it is; a click on the open `Volume` closes it.
- **Sessions.** A session start closes the popover, returning focus to its `Volume` only if focus
  was inside it, without scrolling. A session end closes a popover opened from the compact
  `Volume`, which leaves the page with the session.
- **Levels.** They live in the transport, so they hold for the page and survive closing and
  reopening the popover; each is saved when its slider is released (during a session, at its
  end), so it comes back after a reload.

### During a session

- **Locks on screen.** `WorkspaceShell`'s `controlsReadonly` (`use-shown-settings.ts`) is true
  during a session, count-in included, as during any Idle operation, so every musical control, tempo
  included, takes the same read-only treatment through the existing `readonly` prop: `is-readonly`,
  `aria-readonly`, still focusable, values at full contrast. The theme control stays interactive,
  `tempo-readout` shows the exact tempo in effect (the controller's `sessionTempo`: the starting
  tempo, then each sounding phrase's own), and the phrase action is disabled. The mix and `Stop`
  stay live. The "During a session" options, `Rising tempo`, `Tension across phrases` and
  `Vary settings`, take the same read-only treatment; `Rising tempo` keeps the availability the
  session started with (see [On screen](session-engine.md#on-screen)).
- **What the controls show.** The shell renders them from the controller's `shownSettings`: the
  start settings in the count-in, then what the phrase now sounding was generated with, so a
  setting `Vary settings` changed appears at the first beat of the phrase generated with it, with
  no highlight, scroll or announcement. The Tension control is the one exception: it shows the tension
  in effect, the player's own or the value `Vary settings` set, never the step `Tension across
phrases` gave the sounding phrase, since the engine never reports a step as a settings change. Nothing moves: `control-summary` stays on one line, and
  `preset-select`, read-only like every control and never a live region, keeps its fixed inline
  size while it may turn to "Custom, based on {name}". The preset bar's description line keeps the
  text of the session's start settings (the controller's `startSettings`, through
  `useShownSettings`) for the whole session, so nothing under it moves. At the end the controls
  show the player's own settings again, which no session writes (see
  [In the workspace](session-engine.md#in-the-workspace)). The tempo stepper shows the
  controller's `sessionTempo`, the exact tempo in effect, off the stepper's list once a rising
  tempo has moved it; the player's own tempo shows again at the end, and the tempo field then notes
  the tempo a rising-tempo session reached.
- **The header during a loss.** `controller-status` keeps the form it showed at the start, except
  while a lost controller's countdown runs: it then shows the error-toned `disconnected` badge, and
  the frozen form returns when the same device reattaches (see
  [Facts and forms](controller-connection.md#facts-and-forms)).
- **Screen locks.** The screen wake lock and the landscape orientation lock are asked for inside
  the Start click (or the starting note's start) and released at every end. A refusal, an unsupported browser or a lock the
  browser drops shows nothing and changes nothing. A wake lock the browser drops while the session
  runs and the page is visible (power saving, for example) is asked for again, silently, whatever
  the answer; a refused second ask is final until the browser drops a granted lock again (spec
  D187). The orientation lock is never asked for again.
- **The staff.** It rolls: `PhraseScore` takes the controller's `sessionStaff` through its
  `session` prop and, while it is set, draws that instead of the Idle phrase, in the layout held
  for the session (what goes where is in
  [The rolling display](session-engine.md#the-rolling-display)). The Idle fit retries, the room
  notice and the resize regeneration do not act on it (see
  [The Idle layout gate](session-engine.md#the-idle-layout-gate)).
  - **The start.** Phrase 1 is the very phrase Idle drew, in the same layout, so a start redraws
    nothing and no note moves.
  - **The start marker, at Idle.** While the start line shows, a small accent triangle,
    `path.start-note-marker`, apex down, points at the starting note on the staff, which makes its
    octave unambiguous. `ScorePanel` hands it to `PhraseScore` as the `overlays` prop's
    `startMarker`, from the controller's `startingNote`, and `score-overlays.ts` draws it into the
    engraved SVG without re-engraving. It leaves, with no animation, when the session starts.
  - **Two systems.** In the one-system layout whole phrases alternate between the top and bottom
    systems; in the split layout bars 1–2 are always on top and bars 3–4 below, each system
    refilled with half of the next phrase. From `bp-tablet-landscape` up, phrase 2 fades in below
    phrase 1 as soon as it is ready, usually during the count-in; in the split layout it waits
    until the playhead reaches phrase 1's bar 3.
  - **Refills.** A system whose content changes is refilled on its own, with the
    [motion rules](../ui_ux/motion.md#rules)' phrase-replacement fades: its `staff-content` unit
    takes `is-fading-out` at once (the `--duration-fade-fast` fade-out), loses its marks, is hidden
    from assistive technology, and leaves once its fade has finished; the new material, engraved
    off-screen meanwhile, enters as a new unit with the `--duration-fade` entrance. Under reduced
    motion both are instant. The system being read never changes. Each unit carries
    `data-phrase-number` and `data-system-part` (`whole`, `opening` or `closing`).
  - **A resize.** A change of the layout inputs re-engraves every system shown at the new size,
    in place, with no fade, swapping them only once every one has succeeded; the positions are
    sized for the held layout in the window's height budget. A browser toolbar showing or hiding
    redraws nothing.
  - **The playhead.** `rect.playhead-band` lies behind the measure being played, on the playhead's
    phrase only, and steps to the next measure at each barline without gliding (see
    [The playhead](audio-transport.md#the-playhead)). During the count-in there is none, and the
    session draws no start marker.
  - **Acknowledged notes.** In a session read from a controller, each expected note the player
    acknowledges is lit at once: its notehead, stem, flag, accidental and dot take the `note-ack`
    class (`--color-note-ack`), a tied continuation with its attack, while beams, ledger lines,
    tie arcs and chord symbols keep the staff ink. `ScorePanel` passes the controller's
    `acknowledged` list as the `overlays` prop's `acknowledged`, and the session staff lights the
    ones on its systems (`session-staff-marks.ts`). A note stays lit until its system is
    refilled. Nothing marks a missed or wrong note. `ScorePanel` builds the overlays through
    `useScoreOverlays` (`use-score-overlays.ts`), which keeps the same overlays object while
    neither the marker nor the list changes, so an unmatched note never redraws the score.
  - **Assistive technology.** Each phrase on screen is named once, on its first system shown, its
    other system hidden; the hidden description follows the playhead's phrase (phrase 1 during the
    count-in).
  - **Failures.** A session never shows the notation error. In its session mode `PhraseScore`
    emits neither `engraved` nor `notation-error`, only `session-staff-failed`, and a failure never
    clears the staff; the session then ends with `staff-not-shown`. A window change that leaves a
    phrase shown or waiting unable to fit ends it the same way (see
    [Ends](session-engine.md#ends)).
  - **The end.** Leaving session mode drops every refill under way and draws phrase 1, the Idle
    phrase, again in the layout the window now gives, which reports to Idle as usual. After an
    end during the count-in, that is what the player sees. Once phrase 1 has sounded, the Review
    shows in the staff's place, and Idle replaces the played phrase at once with a fresh one,
    out of sight (see [The last-session Review](#the-last-session-review) and
    [The end once phrase 1 has sounded](session-engine.md#the-end-once-phrase-1-has-sounded)).
  - **The code.** `PhraseScore.vue` keeps the Idle engraving and switches modes;
    `session-staff-positions.ts` keeps the two positions' content, at Idle and during a session
    (refills, the in-place re-engrave, the staging host); `session-staff-marks.ts` draws a
    session's overlays and accessible names; `session-staff.ts` holds the `SessionStaff` type and
    its small pure rules. All are in `src/components/notation/`.

### Focus at the end

`WorkspaceShell` watches the session end (`useWorkspaceFocus`, `use-workspace-focus.ts`) and, once
the screen shows the Idle state it ends in, moves focus to the target `sessionEndFocusTarget`
(`session-end-focus.ts`) names:

- **the session action**, now `Close review`, once phrase 1 has sounded: the Review shows,
  whatever the hidden Idle state (its room notice is hidden with the staff);
- **`room-notice`** after an end during the count-in, whenever the Idle rules show Needs more room;
- **the session action**, now `Start session`, after any other end during the count-in;
- **`controller-status`** after an end during the count-in when the Idle rules regenerate phrase 1
  (Loading): both header actions are disabled then, and `controller-status` is always enabled
  outside a session.

In Jam mode `jamSessionEndFocusTarget` names it instead: `Close review` once phrase 1 has sounded;
before it, `controller-status` after a lost controller (`Start Jam` is disabled and the row shows
`jam-needs-controller`), Jam's `room-notice` when Jam's staff shows Needs more room
(`focusRoomNotice` on Jam's view), else `Start Jam`. Only an end with no phrase 1 by the deadline
(`no-phrase-one`) leaves `jam-notice` on Jam's staff (`#jam-notice`, under `jam-instruction`), until
the next start, a change of a Jam setting or the instrument, or leaving Jam mode.

After an end during the count-in the staff draws phrase 1 again in the layout the window now
gives. After a window end, finding no room there can show Needs more room only after focus has
moved. `awaitsLateRoomNotice` keeps watch: when the notice then lands, focus moves to it once,
unless the player has moved focus since or an Idle operation has started; in Jam mode it watches
Jam's staff for the same. An end once phrase 1 has
sounded keeps no such watch, since the Review hides the notice. The same end closes a volume
popover the compact `Volume` opened.

## The last-session Review

When a session ends once phrase 1 has sounded, the workspace shows the last session's Review: every
phrase that started sounding, in order, engraved as it was shown, with its number and tempo, and
the generated-notes export. The session controller decides when a Review exists and whether it
shows (`state.review`, see
[The end once phrase 1 has sounded](session-engine.md#the-end-once-phrase-1-has-sounded)); the
components below show it. The design is in the
[review-and-export flow handoff](../ui_ux/flows/review-and-export/handoff.md) and the
[last-session-review screen handoff](../ui_ux/screens/last-session-review/handoff.md).

- **Exists.** From a session end once phrase 1 has sounded until the next session starts, which
  discards it without confirmation, or the page is reloaded or closed. Only the most recent
  session's Review exists. A session ended during its count-in opens none and restores no earlier
  one.
- **Showing.** At that session end, and again after `Review last session`.
- **Kept.** After `Close review`: the workspace as at Idle, with `review-link` in the cue row.

### While it shows

`ScorePanel` renders the lazily loaded review area (`ReviewArea.vue`, through `loadReviewArea()`)
after `score-toolbar`, in the staff area's place, while the review mode shows; the area mounts
`ReviewPanel`, or the session list in its place (see [The session list](#the-session-list)). It
hides the rest of that area without unmounting it:

- **Out of sight, not hidden (ux D149).** `staff-viewport` takes the class `is-out-of-sight` and
  the `inert` attribute, not `hidden`. The staff keeps running the Idle rules underneath: the
  fresh phrase is engraved and the room and fit checks keep measuring. In a `display: none`
  subtree (`hidden`) the geometry they read (`getBBox`, `clientWidth`, the ResizeObserver, the
  frame's computed `max-block-size`) would be zero. `.staff-viewport.is-out-of-sight` gives it no
  block size, clips it and sets `visibility: hidden`, so it keeps its normal inline size and its
  content its real geometry, but paints nothing and is out of hit testing and the accessibility
  tree; `inert` keeps every descendant out of the tab order. `inert` is bound as present or
  absent, never `"false"`.
- **Hidden.** The generation-failure banner, `session-cue-row` and `score-title` take the `hidden`
  attribute (Tailwind's preflight `[hidden] { display: none !important }` beats the cue row's flex
  display). The controller names no starting note while the Review shows, so neither the start
  line nor the start marker is drawn.
- **Still usable.** `score-toolbar`'s audio mix, `control-section` (tempo and every setting, a
  profile switch regenerating the hidden phrase as at Idle), `controller-status` (the connection
  sheet and its transposition check work, since connecting is allowed between sessions) and
  `theme-control`.
- **The header.** The session action reads `Close review`, primary and always enabled; the phrase
  action is disabled in place, secondary. No session starts, by the Start click or by any MIDI
  note (the controller's `review_showing` start blocker).
- **Live regions silent.** As the Review opens, `generation-status` and `notation-status` empty,
  cancelling a room-notice announcement still to come. While it shows they announce nothing about
  the hidden staff: no "Generating phrase", no outcome of the fresh phrase's run, no notation
  error, no room notice. Closing it announces nothing either: the player sees the staff, and
  focus lands as below.

### A Jam session's doodle section

A Jam session's Review (one begun in Jam mode whose phrase 1 sounded; never a session kept before
v3.2) opens with `ReviewDoodleSection.vue` between `review-view` and `review-list`. Its header
("Your doodle", the capture tempo) shows at once; the doodle itself is Jam's code
(`src/jam/review/ReviewDoodle.vue`, exported by `src/jam/jam-mode.ts`), which the review area asks
for as each Jam session's Review opens (`use-review-jam-code.ts`, through `loadJamMode`, or at
once through `loadedJamMode()` when it has loaded in the visit). While it loads, `review-staff`
holds "Loading your doodle."; when it cannot load, the failure sentence, never error-toned, and the
rest of the Review works; the next Jam session's Review opened asks again.

- **Engraving.** `src/jam/doodle-engraving.ts` turns the quantized doodle into a four-measure
  written phrase (its measures, then whole rests; no chord symbol), in the written key and
  collection of phrase 1's intent, for its instrument and in its clef; the engraver lays it out
  as a phrase's system, and each drawn system is then clipped at the doodle's last barline, so its
  measures keep a phrase's width and the rest of the position stays blank. The engraver's note
  identities are removed: nothing in the doodle is an expected note. Its SVG is named "Your
  doodle, …, {n} measures." In the split layout a doodle of one or two measures reserves the top
  position only.
- **Order.** Once Jam's code has loaded, the doodle is the list scheduler's first item
  (`review-list-observers.ts` takes it before the list's children); the scheduler restarts once
  when it joins.
- **Lanes.** Its lanes hold the raw doodle notes (`SessionDoodle.playedNotes`, timed from its first
  barline at its capture tempo) over its own measures only, labelled "Played notes, your doodle";
  they count in the session's pitch scale. A note played just before the first barline starts at
  the lane's start (O267 is open on this; the lane follows its proposal as closely as the lane's
  time axis allows). In a Jam on the kept doodle they are empty.
- **Room.** `room-notice` stands in for the section with the list; focus on one of the
  section's controls then moves to `review-title` (`ReviewPanel`).
- **Its controls.** The review area fills the section's two slots (`ReviewPanel` passes them on
  as `doodle-tools` and `doodle-suggestion`) through `use-review-doodle-tools.ts`, over the
  workspace's Jam that `WorkspaceShell` provides under `REVIEW_JAM_PORTS`
  (`review-jam-ports.ts`): `Jam again on this doodle` at the header's trailing end, disabled
  while Jam's code loads or after it failed (named then by the section's note), and the key and
  mode suggestion, Jam's `SuggestionRow.vue`, last, once Jam's code has loaded.
- **The suggestion.** `src/jam/review/use-key-suggestion.ts` works it out again from the
  quantized doodle (`suggestKeyAndMode`, `src/jam/key-suggestion/`) whenever the Review opens and
  whenever Jam's key or mode changes, against Jam's key and mode (`useJamSettings`'
  `reviewKeyAndMode`: Jam's settings', or, before they exist, the load's Jam records or session
  mode's current values, saving nothing) for the selected instrument; never the session's stored
  suggestion, which a kept session does not hold. Offering: the answer named as the Written key
  and Collection controls label them, `Jam in {answer}` and `Keep {key} {mode}`. `Jam in
{answer}` calls `changeFromReview`, which makes Jam's settings first when they do not exist yet,
  with no first value saved (`createJamSettings`' `firstValuesDeferred`; change set W4, option
  (a)); Jam mode, as it first shows, saves the first values still pending. Only Jam's key and mode
  are saved; session mode's never move. The row then reads "Jams now play in {answer}.", focused,
  until Jam's key or mode changes again, then leaves for the rest of the Review. `Keep {key}
{mode}` calls `controller.declineSuggestion` (kept with the session); focus then moves to `Jam
again on this doodle`. No fit: one sentence naming no note. When the row's buttons leave under
  focus by a change of Jam's key or mode, focus moves to `review-title`.
- **Jam again on this doodle.** Over Jam mode it does what `Close review` does; over session mode
  `closeReview` opens Jam mode between the close and the focus move, as a press of `Jam`, so focus
  lands by Jam mode's idle state. Keeping the doodle and writing phrase 1 from it are chunk 24's.

### Leaving and coming back

`useReviewNavigation` (`use-review-navigation.ts`) runs both moves for `WorkspaceShell`:

- **`Close review`** (the header emits `close-review`): `controller.closeReview()`, then the page
  scrolls instantly to its top (`WorkspaceShell`'s `scrollToPageTop` prop, the window's own by
  default), then, once the staff area has rendered again, focus moves by `reviewCloseFocusTarget`
  (`session-end-focus.ts`): it stays on the session action if it is enabled (`Start session` in
  Ready); else `room-notice` in Needs more room, either cause; else the phrase action if enabled;
  else `controller-status`. The header reports which of its actions are enabled through
  `sessionActionEnabled` and `phraseActionEnabled`. So from a session end, in Ready, Space closes
  the Review and Space again starts the next session.
- **`Review last session`** (the cue row emits `show-review`): `controller.showReview()`, the page
  scrolled instantly to its top, then focus on `review-title`, at once if the panel is mounted,
  else as soon as its chunk has loaded and it has mounted (`ScorePanel.focusReviewTitle`). A
  Review closed meanwhile drops the pending focus.
- **A start from a focused cue-row link.** The starting note can start a session while
  `review-link` or `sessions-link` has focus, with no click on the page. The start removes the
  link, so focus would fall to the page; a watcher sees the link focused as the session starts
  and, once the header has rendered, moves focus to the session action, now `Stop`.

### The session list

The review mode's second level (`flows/kept-sessions/`, `screens/session-list/`): the controller's
`state.listShowing`, which the header (`Close review`), the cue row and the start conditions read
as the review mode, as they read a showing Review.

- **Ways in.** The cue row's `sessions-link` ("All sessions", after `review-link`; both decided by
  `cue-row-links.ts`: at Idle, never while the review mode shows, `sessions-link` while the list
  has a row) emits `show-sessions`; the shell's `showSessions()` (`use-review-navigation.ts`) calls
  `controller.showList()`, scrolls the page to its top and focuses the list's title. A Review's
  `All sessions` (`review-nav`) shows the list in its place, focus on that session's row title, or
  the list's title when it has none. `Review last session` whose read fails lands on the list, that
  session's row failed to open, focus on the list's title (spec D307). `Delete session` confirmed
  in a Review lands on the list too, focus on its title.
- **The list** (`SessionList.vue`, `SessionRow.vue`, their text in `session-row-text.ts`) ships in
  the review area's chunk, so nothing of it reaches the entry chunk. Its rows are the controller's
  `state.keptRows`, newest first (see
  [The kept sessions' rows and their openings](storage.md#the-kept-sessions-rows-and-their-openings));
  the most recent session's row says " · Last session". A row's title opens its session
  (`openSession`, `is-loading` while read; the latest press wins; `Close review` cancels): once
  read its Review replaces the list, focus on `review-title`; a failed read keeps focus on the
  title button and shows the row's note. `Pin` / `Unpin` and `Delete` go through
  `use-session-list.ts`; `Unpin` with favorites and `Delete` open the area's one confirmation
  sheet, as the Review's do.
- **Focus after a confirmation** (`review-area-focus.ts`): a row's deletion moves focus to the
  next row's title, else the previous row's, else the list's title over `sessions-empty`; the way
  back returns it to the button that opened the sheet. A deletion whose sheet the player closed
  while it ran finishes; when it ends, focus moves by that deletion's rule only if it sat on a
  control the deletion removed, and a refusal then moves nothing (ux D316).

### The panel

`ReviewPanel` is loaded as its own chunk through `loadReviewPanel()`
(`src/components/review/load-review-panel.ts`, the only importer of `ReviewPanel.vue`) and mounted
with `defineAsyncComponent`, so the panel, its items and their engraving scheduler stay out of the
entry chunk.

- **Warm-up at the session start.** `useReviewHost` (`use-review-host.ts`) calls
  `loadReviewPanel()` when a session starts, without waiting for it, so the Review opening at the
  end doesn't wait for a fetch. The loader keeps one promise, so the warm-up and the mount share one
  load. A failed warm-up is not reported: the loader forgets the failed promise and the mount
  calls `import()` again.
- **A failed load at mount** has no designed state: the staff area shows nothing in the panel's
  place, `Close review` still works, and the next showing calls `import()` again. Whether that
  fetches the chunk again is up to the browser: Chromium keeps a failed module for the page's life,
  so there the panel stays missing until the page is reloaded. The chunk is precached with every
  other built chunk, so this takes a load before the precache has finished while offline, or a
  broken deploy; a reload recovers.
- **What it is given.** `useReviewHost` gives the panel, from the Review's history only (never the
  current controls): the phrases, in the order they started sounding; the session's instrument
  profile name; the workspace staff's latest viewport, from every `layout-inputs` report
  `ScorePanel` passes through; whether the staff has no room (the no-room cause only), live; and
  the export's format, its accompaniment tracks option (the backing track plus one track per part
  on at the session's end, for MIDI) and file action.
- **Header.** `review-title`, "Last session" (an `h2` with `tabindex="-1"`, focused by
  `Review last session`), `review-summary`, "{n} phrases · {instrument profile}. Kept until the next
  session starts or the page is closed." (shown from `bp-tablet-landscape` up), and the export
  (see [From the Review to a download](export.md#from-the-review-to-a-download)).
- **The list.** `review-list`, an `ol` of `ReviewPhrase` items: "Phrase {n}" and "{tempo} BPM",
  then the phrase's `review-staff`, engraved lazily (see
  [Review Engraving](notation-engraving.md#review-engraving)). A repeat looks like any other
  phrase, and no played note, acknowledgement, start marker or playhead is drawn.
- **No room.** While the workspace staff has the no-room notice, a `room-notice` (no `tabindex`,
  never announced) stands in for the list, with the staff's own sentences
  (`room-notice-copy.ts`); the list returns when the staff has room again. The too-many-notes
  cause never replaces the list.
- **Format and accompaniment tracks** belong to the page session, not to one Review:
  `useReviewHost` holds them (`MusicXML`, accompaniment tracks off, at first), keeps them across
  Reviews and sessions, and saves each one as a review preference when it changes, so they come
  back after a reload; the accompaniment tracks keep v3.4's key `review.backingTrack`, so a choice
  saved for `Backing track` carries over.

## Jam's controls

While Jam mode shows (Jam's code loaded and Jam's settings made, `use-jam-settings.ts`),
`WorkspaceShell` renders Jam's `JamControls` (`src/jam/JamControls.vue`, reached through
`jam-mode.ts` like Jam's view, so none of it is in the first load) in `ControlPanel`'s place, and
`ControlPanel` comes back on returning to session mode. "Shape your Jam" holds three
`control-group`s (master spec C5.16; the phrase-workspace handoff, Jam's controls):

- **Foundation**: Jam's tempo (`TempoStepper` over `JAM_TEMPO_VALUES`, 60 to 180 BPM in steps of
  10; `Tap tempo` joins it in chunk 32), written key, collection, the shared instrument (its range
  summary and `instrument-actions` as in session mode), harmonic motion, (v3.3) Jam's own Seventh
  chords level (session mode's control: `seventhChordsOptions`, `Off` to `Always`, and
  `SEVENTH_CHORDS_NOTE` from `control-options.ts`; its value `jam.seventh-chords`, never session
  mode's level, carried by every phrase of a Jam), tension, and one Embellishments level (`Off`,
  `Rarely`, `Often`, `Very often`, the figure levels' options) given to all seven figures
  (`jamFigureLevels`).
- **Following your doodle**: Drift (`Close`, `Near`, `Free`) and Jam's own rhythm lock, the same
  `RhythmLockField` as session mode's with Jam's note (its `note` prop), its allowed rhythm changes
  under it.
- **From your doodle**: `DoodleReadings`, the seven readings of `readDoodleControls` in their
  session controls' option words; "(default)" where the doodle left a value unsaid; a rhythmic
  variety the supported-combination step raised reads "(to work with the other rhythm values)"
  instead (ux D355); below `bp-tablet-landscape` a Sixteenth reads "Eighth (Sixteenth on larger
  screens)". No reading depends on the width: only that wording follows the window. While no
  doodle is kept the shell gives `readings: null` and the note "They show here once you've played a
  doodle." stands in, except while a fresh Jam runs from phrase 1's entry, when it gives the
  readings taken from its doodle (`useFreshJam`); they empty again when the Jam ends, as no doodle
  is kept until chunk 24.

There is no preset bar, no key and mode mark and no "During a session" option; arpeggio chaos is
held at `Varied` (`jamGenerationControls`). The control-summary line reads "{key} {mode} · Drift:
{drift} · Rhythm lock: {On or Off}".

The component is props-in, events-out (`JamControlsProps`, `src/jam/jam-view-types.ts`): a change
of Jam's own settings is `change` (a partial `JamSettings`), which the shell hands to
`jamSettings.change`, saved by Jam's code among the `jam.*` records alone (`docs/storage.md`);
the instrument is `select-instrument-profile`, session mode's own selection, which
`holdInstrumentSwitches` keeps owed while Jam mode shows and applies on returning as an instrument
switch (the phrase written again, the prepared phrases discarded). Read-only (`is-readonly`)
exactly when session mode's controls are: during Loading, opening Jam mode included, and for a
whole session; `instrument-actions` is disabled as session mode's is.

## E2E workspace harness and DI seam

The session factory in `src/components/workspace/create-workspace-session.ts` is deliberately split
into an explicit-dependency builder and a production entry:

- **`composeWorkspaceSession(deps: WorkspaceSessionDependencies)`** takes the identity/seed
  providers (`GenerationIntentProviders`), the raw orchestration-outcome `generate` seam, and its
  teardown, and wires them to the same notation coordinator and profile-switch policy production
  always uses. It is the one seam a caller can vary; everything downstream of it is real production
  wiring.
- **`createWorkspaceSession({ prewarmPolicy, pregenerationPolicy })`** is the production entry:
  it calls `composeWorkspaceSession` with a real `createBrowserGenerationWorker()`-backed client
  (its `generate` and `prewarm`), the given prewarm and pre-generation policies, the cryptographic
  `nextCryptoSeed` provider (`crypto.getRandomValues`), and a monotonic request-id provider.
- **`WORKSPACE_SESSION_FACTORY`** is a Vue `InjectionKey<() => WorkspaceSession>` exported from the
  same module. `src/App.vue` reads it with `inject(WORKSPACE_SESSION_FACTORY, ...)`, whose default
  calls `createWorkspaceSession` with the prewarm and pre-generation policies read from the page
  URL, so any caller that never provides the key (production `src/main.ts`) gets the real production
  factory unchanged, while a caller that does provide it (a test, or an e2e harness's own entry
  point) can substitute a `composeWorkspaceSession` call built from deterministic or
  failure-injecting dependencies instead.

This is the one DI seam the whole workspace has, and it exists precisely so an e2e harness can
mount the real, unmodified `App` component tree while replacing only where randomness, timing, and
faults come from.

### `tests/e2e/workspace-harness/`

`tests/e2e/workspace-harness/main.ts` is the harness's own page entry point (built by
`vite.workspace-harness.config.ts`, served by Playwright on port 4175 as
`playwright.config.ts`'s third `webServer` entry). It mounts the exact same `App.vue` tree
production's `src/main.ts` does, and calls `app.provide(WORKSPACE_SESSION_FACTORY, ...)` with a
`composeWorkspaceSession` call wired to:

- **A deterministic seed queue and request-id provider.** `queueSeeds` pushes onto a queue
  `nextSeed()` drains first-in-first-out, falling back to a plain incrementing counter once the
  queue is empty; request ids are `workspace-harness-request-<n>`, monotonic per page load. A spec
  can queue an exact seed and later assert the exact seed/request id a generation produced.
- **A generation gate.** `holdGeneration()`/`releaseGeneration()` control a promise the harness's
  `generate` wrapper awaits before ever delegating to the real worker-backed client, so a spec can
  deterministically assert in-flight state (read-only controls, disabled primary action, the
  `generating` operation) without racing real generation latency.
- **One-shot generation failure injection.** `failNextGeneration(code, skip?)` arms exactly one
  call to return a real `{ kind: 'generation_failure', code, diagnostics }` outcome shape — the
  same shape orchestration itself produces, with a minimal but real `GenerationDiagnostics` value —
  instead of ever fabricating a component-level result. `skip` lets that many calls through for
  real first, so a spec can fail a fit run's second or third attempt.
- **One-shot notation failure injection.** `failNextNotation(code?)` arms exactly one forced
  failure, with `notation_engraving_failed` (the default) or one of the two staff layout failure
  codes, at the next `engraveWrittenPhrase()` call, injected through a harness-only substitute for
  `@/notation/vexflow-engraver-loader` that `vite.workspace-harness.config.ts`'s `resolve.alias`
  swaps in for every import of that loader. `tests/e2e/workspace-harness/vexflow-engraver-loader-seam.ts`
  always delegates to the real loader and its real dynamic `import()`, then wraps the resolved
  module's own `engraveWrittenPhrase` so the forced failure surfaces through `PhraseScore`'s genuine
  `redraw()` catch/`emit('notation-error')` path and its real Retry-notation path, rather than
  faking a component result. The wrap happens at the call, not at module load, because `PhraseScore`
  memoizes the loaded module after its first successful load — a load-time rejection could only ever
  be observed before any phrase had engraved.
- **Forced fit verdicts.** `queueFitVerdicts(verdicts)` queues `fits` or `notes_too_wide` answers
  for the next pre-draw fit checks, through the same loader seam, which wraps
  `planWrittenPhraseFit`; once the queue is empty the real planner answers. A forced
  `notes_too_wide` is what the real planner answers for a dense phrase in a small window, so a
  spec can drive the fit retries with any phrase; real no-room comes from real window sizes. The
  counters `seedsDrawn`, `fitChecks`, `engravings` and `roomChecks` let a spec prove how many
  attempts, checks and draws happened.
- **`snapshot()`.** Reads the mounted session's current `operation`, `presentation.notationMode`,
  and (when a result exists) the result's `requestId`, `seed`, and a `JSON.stringify` of its concert
  timeline — the read side every determinism/isolation assertion polls — plus `latestSeed` (the
  latest attempt's seed, drawn or not) and the room notice's state: `roomNotice`,
  `retriesRunning` and `roomNoticeAnnouncements`.
- **The production prewarm policy, counted.** The harness reads the prewarm policy from its page
  URL exactly as `App.vue` does (`?prewarm=off` disables it), forwards every pre-warm to the real
  worker client unchanged, and counts it for `prewarmCount()`, which stays 0 with `?prewarm=off`.
- **Pre-generation off unless asked for.** With no `pregeneration` parameter the harness disables
  the pre-generation policy, unlike production, so no spec meets background attempts unless it
  loads the page with `?pregeneration=on`; a value given is read by production's parser. A
  background gate (`holdBackgroundGeneration()`/`releaseBackgroundGeneration()`) holds only the
  background attempts, and `backgroundGeneration()` counts them by how they settled (see
  [The workspace harness](testing.md#the-workspace-harness)).

`tests/e2e/workspace-harness-window.d.ts` is the ambient declaration of the published
`window.__workspaceHarness` API, its audio and sound-library types in
`tests/e2e/workspace-harness-audio-window.d.ts` (`queueSeeds`, `holdGeneration`, `releaseGeneration`,
`failNextGeneration`, `failNextNotation`, `queueFitVerdicts`, the `seedsDrawn`/`fitChecks`/
`engravings`/`roomChecks` counters, `snapshot`, `prewarmCount`, and the `audio`, `midi`,
`screenLocks`, `page`, `windowShape` and `session` seams, which
[`docs/testing.md`](testing.md#the-workspace-harness) lists in full),
shared by the harness page and every spec
under `tests/e2e/release/` (via `tests/e2e/release/harness-helpers.ts`'s thin `page.evaluate`
wrappers) and `tests/e2e/accessibility.spec.ts`'s harness-backed cases.

The lazy VexFlow engraver, the real generation Web Worker, and real notation engraving all run for
real in this harness; only randomness, timing, and fault injection are made deterministic.
**Production code carries no test-only branches** — `WORKSPACE_SESSION_FACTORY` is an ordinary,
always-present Vue injection point with a real production default, not a conditional the harness
flips; the notation-failure seam is a build-time Vite alias substitution external to `src/`, not a
runtime flag inside it; and `composeWorkspaceSession` itself has no awareness that a harness or test
exists.

## Accessibility

- **Radiogroup roving tabindex.** `SegmentedControl.vue` renders `role="radiogroup"` /
  `role="radio"` with `aria-checked` on each segment. Exactly one segment carries `tabindex="0"`
  (the roving tab stop) and the rest `tabindex="-1"`. Arrow keys move the roving stop and the
  selection together (`ArrowRight`/`ArrowDown` next, `ArrowLeft`/`ArrowUp` previous, wrapping);
  `Home`/`End` jump to the first/last option. Arrow/Home/End navigation always moves focus, even
  while read-only — only pointer/keyboard _selection_ is suppressed for a read-only group, per the
  "read-only but focusable" rule below.
- **Read-only-but-focusable during operations.** `SegmentedControl` and `TempoStepper` render
  `aria-readonly="true"` and their `select()`/`moveTo()` handlers become no-ops while
  `state.operation !== 'idle'` or a practice session runs (each control group's wrapping `.field-group` carries a matching
  `is-readonly` CSS class for the same condition) — but the control stays in the tab order and
  keeps its keyboard navigation, matching the "read-only but focusable" requirement rather than
  removing focusability outright.
- **Tempo spinbutton.** `TempoStepper.vue` is `role="spinbutton"` with `aria-valuenow`/
  `aria-valuemin`/`aria-valuemax`/`aria-valuetext` (`"<n> BPM"`), plus `ArrowUp`/`ArrowRight` to
  increment, `ArrowDown`/`ArrowLeft` to decrement, and `Home`/`End` to jump to the catalog's
  bounds.
- **Live regions.** `ScorePanel`'s `.generation-status` (`role="status"` `aria-live="polite"`
  `aria-atomic="true"`) announces exactly three transitions — "Generating phrase" on the start of a
  full generate/regenerate/retry-generation cycle, "Phrase ready" on that cycle's success, and
  "Generation failed. Try again." on its failure — never for a standalone notation-mode switch,
  profile-switch redraw, or Retry notation, each of which only ever passes through the `notating`
  operation state silently. A fit run announces once however many attempts it makes, and a run
  that ends on the room notice announces no "Phrase ready". The notice speaks through
  `.notation-status` instead: its visible sentence each time `roomNoticeAnnouncements` goes up
  (the region is emptied first, so the same sentence announced again is heard), and nothing when
  the notice clears. Both regions empty as the last session's Review opens and stay silent while
  it shows and as it closes (see [While it shows](#while-it-shows)). `RhythmControls`' unsupported-setting notice is its own
  always-mounted, `aria-live="polite"` region (see Unsupported rhythm settings above). The preset
  bar announces nothing: choosing a preset, or the box turning Custom during a session, is carried
  by `preset-select`'s own value alone (see [During a session](#during-a-session)).
  The session cue row is deliberately not a live region: the count-in and the struggling notice
  are never announced (see [The cue row](#the-cue-row)).
- **44px targets.** `.segment`, `.stepper-button`, and `.btn` all set `min-block-size: 2.75rem`
  (44px), and `.segment` also sets `min-inline-size: 2.75rem` so a single-letter pitch-class
  segment stays a full-size target (`components.css`).
- **Focus visibility.** `theme.css`'s `:focus-visible` rule applies `--shadow-focus` (a
  `0.1875rem` ring in `--color-focus-ring`) and removes the native outline, uniformly across every
  interactive element.
- **Reduced motion.** `components.css`'s `@media (prefers-reduced-motion: reduce)` rule collapses
  every animation/transition duration to `--duration-reduced` (1ms) and removes the primary
  button's `:active` press transform.
- **Portrait notice below 90rem.** `@media (max-width: 89.9375rem) and (orientation: portrait)`
  hides `.layout-app` and reveals `.orientation-notice` instead; `OrientationNotice.vue` itself
  carries no responsive logic, only the static copy. A desktop-width portrait (≥90rem) is left
  usable rather than blocked, since the guard is a device-orientation problem, not a viewport-width
  one. The session controller applies the same condition in code (`isPortraitBelowDesktop`, with
  `BREAKPOINT_DESKTOP_REM`): while the notice shows, a session cannot start, and a running one
  ends.
- **Theme via `data-theme`.** `applyThemePreference` sets/clears `document.documentElement.dataset.theme`
  (`'light'` / `'dark'` / removed for System); `theme.css` defines the full light/dark token
  palette under `[data-theme='dark']`, `[data-theme='light']`, and the `prefers-color-scheme: dark`
  media query scoped to `:root:not([data-theme])`, so an explicit choice always wins over the OS
  preference.
- **Axe coverage in both themes.** `tests/e2e/accessibility.spec.ts` runs an `AxeBuilder` scan
  against the running app, one of them with the audio mix's volume popover open. Workspace-specific Playwright coverage for the behaviors above —
  roving-tabindex navigation, read-only-but-focusable state, the tempo spinbutton, live-region
  announcements, 44px targets, focus visibility, reduced motion, the portrait notice, and axe scans
  in both themes — lives under `tests/e2e/workspace/` (a work in progress at the time of writing;
  consult that directory directly for the current file names and coverage).

## Styling source of truth

`src/styles/theme.css` (Tailwind 4 `@theme` tokens: typography, the 8pt spacing grid, radii,
shadows, motion durations, the three named responsive breakpoints, and the full light/dark color
palette) and `src/styles/components.css` (`@layer components`: every component class this
workspace renders, its interactive states, and its breakpoint/portrait/reduced-motion rules) are
the canonical, buildable production styling source, imported through `src/styles/index.css`.
`ui_ux/versions/v1/ui_common.css` is a frozen design reference kept only for the `ui_ux/versions/v1/mockups/` prototype; it
is not imported by the application and is not buildable truth. Per `ui_ux/README.md`, a token or
component-style change is decided in the `ui_ux` handoff documents first, then applied to
`theme.css`/`components.css` as the canonical production source; application code consumes those
classes and tokens and never inlines a raw visual value, and `ui_ux/versions/v1/mockups/`/`ui_common.css` are
updated only when they themselves need to stay representative — otherwise their staleness relative
to a later production styling decision is expected, not an error.
