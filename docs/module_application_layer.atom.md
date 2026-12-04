---
id: module_application_layer
status: DRAFT
type: MODULE
version: 0.1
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
src/components/workspace holds components and the composables bound to them; it holds no application code. The application code has its own directory under src/: the workspace session controller and its types, the session sides (the session's start, its run, its MIDI, its phrases, its end and its save, the kept sessions' reads and edits the workspace makes, and the other workspace-session modules), the pregeneration (the Idle pregeneration queue and Jam's pregeneration), and the Jam host with the modules Jam's host seam counts as Jam's. Files move without being rewritten: no behaviour changes, no seed gives another phrase, the staff draws the same, the first load keeps its weight within about one kilobyte, and every @spec-link and @test-link moves with the code it tags.

The types the interface, the application code, storage and Jam share (the session controller's types, the review's types, and the control options Jam reads) live in one neutral module that imports no component and no application module, so a lower part can name them without depending on the interface.

One import-direction rule holds: no file under src/storage/, src/jam/, src/audio/, src/midi/ or src/notation/ imports from src/components/. The build's boundary check enforces it by resolving each import path, as the library's and the session core's lines are checked, and fails naming the file, the line and the import. The library's line and the session core's line stay as they are. The lazy-load fences follow the moved files: the lint rules that keep Jam's code, the lexicon page and the other on-demand parts out of the first load name the files' new paths, and Jam's first-load check covers the Jam host in its new place, so moving it cannot pull it into the first load.

Open points, for the chunk owner to settle and capture before code: the directory's name (src/workspace/ or src/app/) and its inner layout; the neutral module's place and name, and whether it holds the control options' values (control-options.ts exports functions and constants Jam uses at run time) or only types; whether type-only imports count against the rule, as they do for the library's and the session core's lines; how Jam's views, which today import the shared controls (RhythmLockField, SegmentedControl, TempoStepper, the segmented control's option type), the notation helpers (room-notice-copy, staff-viewport-reading), the review's played-notes lane and staff style, and jam-cue-ids from src/components/, comply (the shared pieces move to a place the rule allows, or the rule takes a stated exception for Vue components); whether Jam's code and the application code may import each other, and in which direction, given that Jam's loaded entry re-exports the Jam host and the kept doodle's staff; whether the memoized loaders (load-jam-mode.ts, load-lexicon-page.ts, the sheets' loaders) and the browser seams are application code or stay with the components; which use-* composables count as bound to a component and stay; whether storage's setting-defaults.ts reads its types from the neutral module.

## TECHNICAL INTERFACE
Not built yet. scripts/verify-boundaries.mjs gains the import-direction check beside its library, session-core and first-load checks; its first-load Jam host check (firstLoadJamHostViolations) names the Jam host's new paths. eslint.config.js's lazy-load fences name the moved files. README.md's Directory Boundaries states the application directory and the direction rule. Directory, module and check names are the chunk owner's to settle at capture.

## EXPECTATION
- The boundary check fails on a file under src/storage/ (and under src/jam/, src/audio/, src/midi/, src/notation/) that imports from src/components/, naming the file and the line, and passes on the real tree.
- No .ts file but a composable bound to a component stays in src/components/workspace.
- Every seed gives the same phrase, the staff draws the same, the first load keeps its weight within about one kilobyte, and Jam's code stays out of the first load.
- Every moved file keeps its @spec-link and @test-link tags.
