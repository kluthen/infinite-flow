---
id: module_application_layer
status: REVIEW
type: MODULE
version: 0.3
priority: 1
tags: [v4.1, workspace, structure]
dependents: []
layer: ARCHITECTURE
human_name: Application Layer
parents:
  - [[req_rolling_practice_session]]
  - [[rule_jam_code_loaded_on_demand]]
---

# Application Layer

## INTENT
Give the application code, the code that wires a practice session and Jam's host to the interface, a directory of its own, apart from the interface's components, with one enforced import direction, so the app's lower parts never depend on its components.

## THE RULE / LOGIC
src/components/workspace holds components and the composables bound to them; it holds no application code. A use-* composable is bound to a component, and stays, when it holds a component's state and logic and only components and other bound composables import it by value. The application code has its own directory, src/workspace/: src/workspace/session/ holds the workspace session controller, its seams, the session sides (the session's start, its run, its MIDI, its phrases, its end and its save, and the other workspace-session modules) and the kept sessions' reads and edits the workspace makes; src/workspace/pregeneration/ holds the Idle pregeneration queue and its module; src/workspace/jam-host/ holds every module Jam's host seam counts as Jam's outside src/jam/, Jam's pregeneration among them. The rest of the application code sits at src/workspace/'s root: the Jam host seam and the workspace mode, the review's Jam ports, the Jam cue ids, the memoized loaders of the on-demand parts, the browser seams, and the copy, focus, layout and policy helpers. The kept doodle's staff is Jam's and lives in src/jam/. Files move without being rewritten: no behaviour changes, no seed gives another phrase, the staff draws the same, the first load keeps its weight within about one kilobyte, and every @spec-link and @test-link moves with the code it tags.

The types and values the interface, the application code, storage and Jam share (the session controller's types, the review's types, and the control options, with the functions and constants Jam uses at run time) live in one neutral module, src/shared/. It imports no component, no application module and no Jam module by value; it may name their types, type-only imports being erased.

One import-direction rule holds: no file under src/storage/, src/jam/, src/audio/, src/midi/ or src/notation/ imports from src/components/, whether statically, by re-export, dynamically or for types only. The one exception: a Jam view, a Vue component under src/jam/, is an interface component and may import the shared interface pieces under src/components/ outside src/components/workspace/ (the shared controls, the notation helpers, the review's played-notes lane and staff style). The build's boundary check enforces the rule by resolving each import path, as the library's and the session core's lines are checked, and fails naming the file, the line and the import; it also fails on a value import of src/components/, src/workspace/ or src/jam/ from src/shared/. The library's line and the session core's line stay as they are.

Jam's code may import the application layer: its loaded entry re-exports the Jam host from src/workspace/jam-host/ and imports nothing under src/components/. The application layer reaches Jam's code only through Jam's memoized loader and type-only imports. The lazy-load fences follow the moved files: the lint rules that keep Jam's code, the lexicon page and the other on-demand parts out of the first load name the loaders' new paths, and Jam's first-load check covers the whole of src/workspace/jam-host/, so no module of that directory can enter the first load.

## TECHNICAL INTERFACE
src/workspace/ (the application layer): session/ (the workspace session controller, workspace-session-controller-seams.ts, the workspace-session-* sides, workspace-kept-sessions-seam.ts, the kept sessions' reads and edits, use-kept-sessions.ts); pregeneration/ (the Idle pregeneration queue and its module); jam-host/ (use-jam-host.ts, use-jam-settings.ts, use-jam-idle-cue.ts, use-fresh-jam.ts, use-jam-bar.ts, use-jam-pregeneration.ts, jam-pregeneration.ts, use-kept-doodle-host.ts, use-kept-doodle-jam.ts, use-kept-doodle-phrase.ts, use-jam-view-props.ts, use-tap-tempo-host.ts, jam-session-cue.ts, workspace-review-jam-ports.ts); at the root: use-jam-host-seam.ts, use-workspace-mode.ts, review-jam-ports.ts (REVIEW_JAM_PORTS and its inject helper), jam-cue-ids.ts, the memoized loaders load-jam-mode.ts, load-lexicon-page.ts, load-preset-sheet.ts and load-my-instrument-sheet.ts, the browser-*.ts seams, and the copy, focus, layout and policy helpers. src/jam/KeptDoodleStaff.vue; src/jam/jam-mode.ts re-exports useJamHost from src/workspace/jam-host/use-jam-host.ts and KeptDoodleStaff from src/jam/. src/shared/ (the neutral module): workspace-session-controller-types.ts, review-types.ts, control-options.ts; src/storage/records/setting-defaults.ts reads GeneratedNotesFormat from src/shared/review-types.ts. The 27 composables bound to a component stay in src/components/workspace/: use-app-notices, use-connection-sheet, use-controller-connection, use-controller-status, use-control-panel-actions, use-lexicon-page, use-my-instrument, use-my-instrument-confirmations, use-my-instrument-sheet, use-player-presets, use-preset-sheet, use-review-area, use-review-doodle-tools, use-review-exports, use-review-host, use-review-jam-code, use-review-navigation, use-review-played-notes, use-review-session-tools, use-rising-tempo-control, use-score-overlays, use-session-list, use-session-options, use-shown-settings, use-workspace-focus, use-your-data, use-your-data-sheet. scripts/verify-boundaries.mjs holds the import-direction check (directionImportViolations per file, scanDirectionBoundary over the .ts and .vue files under the lower parts: static, re-export, dynamic and type-only imports, each path resolved by scripts/import-specifiers.mjs, reporting file, line and specifier, with the Jam-view exception) and the neutral module's check (sharedImportViolations, scanSharedBoundary: no value import of src/components/, src/workspace/ or src/jam/ from src/shared/), beside its library, session-core and first-load checks; its first-load Jam host check, firstLoadJamHostViolations, covers every module under src/workspace/jam-host/. eslint.config.js's lazy-load fences (jamImportPattern's one allowed loader among them) name src/workspace/load-jam-mode.ts and the other loaders' new paths. README.md's directory boundaries state src/workspace/, src/shared/ and the direction rule.

## EXPECTATION
- The boundary check fails on a file under src/storage/ (and under src/jam/, src/audio/, src/midi/, src/notation/) that imports from src/components/, statically, by re-export, dynamically or for types only, naming the file, the line and the import, and passes on the real tree.
- The boundary check passes a Vue component under src/jam/ importing a shared interface piece under src/components/ outside src/components/workspace/, and fails it importing from src/components/workspace/, or a .ts file under src/jam/ importing from src/components/.
- The boundary check fails on a value import of src/components/, src/workspace/ or src/jam/ from src/shared/, and passes a type-only one.
- Jam's first-load check fails when any module under src/workspace/jam-host/ is in the first load.
- No .ts file but a composable bound to a component stays in src/components/workspace; src/jam/jam-mode.ts imports nothing under src/components/.
- Every seed gives the same phrase, the staff draws the same, the first load keeps its weight within about one kilobyte, and Jam's code stays out of the first load.
- Every moved file keeps its @spec-link and @test-link tags.
