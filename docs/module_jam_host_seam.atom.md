---
id: module_jam_host_seam
status: REVIEW
human_name: Jam Host Seam
type: MODULE
version: 0.1
priority: 1
tags: [v4.1, jam, performance, workspace]
parents:
  - [[module_jam_code_boundary]]
  - [[rule_jam_code_loaded_on_demand]]
layer: ARCHITECTURE
dependents: []
---

# Jam Host Seam

## INTENT
Draw the line between what the workspace shell keeps of Jam in the first load and what it reaches only once Jam's code has loaded, so the first load holds the mode switch and nothing else of Jam's.

## THE RULE / LOGIC
Code counts as Jam's by what it serves, not by its directory: a module that exists only for Jam mode or a Jam session is Jam's, wherever it lives, and loads with Jam's code. Jam's by this rule: the Jam host and what it builds (the kept doodle's phrase 1, its host and its Jam part, and its staff; Jam's Idle cue; a fresh Jam's start and its cue, which carries the part its phase gives, so the cue row reads it and imports only its types; Jam's settings' handling; the Jam bar; Jam's pre-generation; the view props; the tap-in host) and the factory of the workspace's Jam ports for the review.

The shell keeps in the first load only the seam: the workspace's mode (the mode switch, its loading state while Jam's code loads, and the notice a failed load gives with Try again and Dismiss), the controls' read-only, and the host once made; the memoized loader itself; the review's Jam ports' injection key, inject helper and types; the two element ids the header and the cue row name; and what Jam shares with the rest of the app (the data shapes, the settings records' list of Jam's keys, written and read undecoded, and type-only imports, which the build erases).

The host is made by a factory Jam's loaded entry hands, once in a visit, inside an effect scope of the shell's that stops with the shell, the first time Jam's code loads through the seam, before the mode or the review sees the loaded code. The shell's setup-only seams (the visit's saver, the review's provided ports) are taken at setup and handed in. The shell's reactive state binds to the host through the seam's readings, each giving its before-the-load value until the host exists: nothing of Jam's, so no staff state, no cue, no kept phrase, no bar and no Jam controls.

Jam's code loads the first time the mode button is pressed in a visit or a Jam session's Review opens. The review reaches Jam's code through the workspace's Jam ports, which the seam provides at setup and which go through the one memoized loader: whichever of the mode switch and a Jam session's Review loads Jam's code first makes the host, and the ports forward to it.

The kept doodle's staff is a component the loaded entry hands; the score panel draws the component it is given beside the kept phrase. Before the load no doodle can be kept, so the score panel shows nothing in its place.

The build's boundary check reads the build's module graph and fails when any of the host modules Jam's by this rule, outside src/jam/, is in the entry chunk or a chunk it imports statically.

## TECHNICAL INTERFACE
src/components/workspace/load-jam-mode.ts stays the one door (loadJamMode, loadedJamMode). Jam's loaded entry, src/jam/jam-mode.ts, re-exports `useJamHost` (src/components/workspace/use-jam-host.ts) and `KeptDoodleStaff` (src/components/workspace/KeptDoodleStaff.vue). src/components/workspace/use-jam-host-seam.ts, first-load code: `useJamHostSeam(deps)` holds `useWorkspaceMode` (src/components/workspace/use-workspace-mode.ts), the controls' read-only and the host, making the host with the loaded `useJamHost` inside the shell's effect scope, and gives the shell its readings, each with its before-the-load value. src/components/workspace/review-jam-ports.ts, first-load code, keeps REVIEW_JAM_PORTS, its inject helper and its types, the ports gaining `loaded` and `load`; their factory moves to src/components/workspace/workspace-review-jam-ports.ts, Jam's code. src/components/workspace/jam-cue-ids.ts, first-load code, holds the element ids `jam-needs-controller` and `jam-notice`. Jam's code, outside src/jam/: use-jam-host.ts, use-kept-doodle-phrase.ts, use-jam-idle-cue.ts, use-fresh-jam.ts, use-jam-settings.ts, KeptDoodleStaff.vue, use-jam-bar.ts, workspace-review-jam-ports.ts, use-jam-pregeneration.ts, jam-pregeneration.ts, use-kept-doodle-host.ts, use-kept-doodle-jam.ts, use-jam-view-props.ts, use-tap-tempo-host.ts and jam-session-cue.ts, all in src/components/workspace/; WorkspaceShell.vue, ScorePanel.vue and the rest of the first load import none of them at run time. scripts/verify-boundaries.mjs adds a first-load check over that list, read from dist/.vite/module-graph.json like the upgrade steps' check.

## EXPECTATION
- The build's start-up files hold none of the host modules listed as Jam's; the build's boundary check fails when one of them is in the entry chunk or a chunk it imports statically.
- Before Jam's code loads, the shell shows nothing of Jam's: no staff, no cue, no kept phrase, no Jam bar and no Jam controls.
- Pressing the mode button the first time in a visit, or opening a Jam session's Review, loads Jam's code and makes the host once; whichever comes first, the other finds it, and Jam behaves as before.
- A failed load leaves session mode as it was and offers Try again and Dismiss.
- Unmounting the shell stops the host's effects.
