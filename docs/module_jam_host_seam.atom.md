---
id: module_jam_host_seam
status: DRAFT
human_name: Jam Host Seam
type: MODULE
version: 0.1
priority: 1
tags: [v4.1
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
Code counts as Jam's by what it serves, not by its directory: a module that exists only for Jam mode or a Jam session (its host wiring, its Idle cue, its settings' handling, a fresh Jam's start, the kept doodle's phrase 1 and its staff) is Jam's, wherever it lives. The shell keeps in the first load only the mode switch: the mode button, the loading state while Jam's code loads, and the notice a failed load gives with its retry; the memoized loader itself; and what Jam shares with the rest of the app (the data shapes, the settings records' list of Jam's keys, written and read undecoded, and type-only imports, which the build erases). Everything else the shell needs for Jam reaches it through the loader: the Jam host and the kept doodle's wiring load with Jam's code, the first time the mode button is pressed in a visit or a kept Jam session's review opens, and the shell holds no Jam state before then. A part of the shell that would show something of Jam's before the load (a staff, a cue, a setting) shows nothing of it until the load ends. Open points, for the chunk owner to settle and capture before code: the host's shape once loaded (a factory in Jam's loaded entry taking the shell's seams, or a separate lazily imported host), and how the shell's reactive state binds to it after the load; where the kept doodle's staff mounts once loaded (an async component, or a component handed by the loaded entry), and what the score panel shows in its place before; how the review's use of the loader and its Jam code share the one memoized import; which of the smaller workspace modules beside the named ones are Jam's by this rule (the bar, the ports, the pregeneration, the kept doodle's host and Jam part, the view props, the session cue, the tap-in host); how their absence from the start-up files is checked while they stay outside src/jam/.

## TECHNICAL INTERFACE
src/components/workspace/load-jam-mode.ts stays the one door (loadJamMode, loadedJamMode). src/components/workspace/WorkspaceShell.vue and ScorePanel.vue keep no static runtime import of use-jam-host.ts, use-kept-doodle-phrase.ts, use-jam-idle-cue.ts, use-fresh-jam.ts, use-jam-settings.ts or KeptDoodleStaff.vue. Names of the loaded host are the chunk owner's to settle at capture.

## EXPECTATION
- The build's start-up files hold none of Jam's host or kept-doodle modules; only the mode switch, the loader and shared data shapes remain.
- Pressing the mode button the first time in a visit, or opening a kept Jam session's review, loads the host with Jam's code, and Jam behaves as before.
- A failed load leaves session mode as it was and offers a retry.
