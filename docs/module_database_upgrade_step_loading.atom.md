---
id: module_database_upgrade_step_loading
status: DRAFT
parents:
  - [[req_on_device_storage]]
  - [[rule_earlier_kept_sessions_carried_over]]
  - [[rule_outdated_tab_reads_what_it_can]]
  - [[rule_outdated_tab_stops_saving]]
dependents: []
type: MODULE
layer: ARCHITECTURE
version: 0.1
human_name: Upgrade Steps Loaded Only When Due
priority: 2
tags: [v4.1
---

# Upgrade Steps Loaded Only When Due

## INTENT
Keep the kept-session readers that only upgrades need out of the app's first load, while every earlier database still opens, upgrades and reads as before, in every tab state.

## THE RULE / LOGIC
Opening the database first reads the stored data version, then imports the upgrade steps above it only when that version is below the code's data version. A database already at the code's data version, and one that is newer, never load a step; neither does a fresh install, which needs no record carried over. The steps are imported before the upgrade starts, never during it, since an upgrade transaction cannot wait on a fetch: it commits as soon as it has nothing pending. The code's data version is known without loading the steps, and stays the number of steps. Nothing about the upgrade itself changes: the same steps run in the same order, from the stored version up, in one upgrade transaction, with the same records rewritten. The outdated-tab rules hold unchanged: a database a newer app upgraded is opened for reading only, a version change event or a newer data version met by a write makes the port outdated for good, and a deleted database is never recreated by a read. No data version changes. Open points, for the chunk owner to settle and capture before code: how the stored version is read without creating or upgrading the database (a version-less open whose creation is rolled back, as the read-only reopen does, or the factory's list of databases), and what a fresh install then runs; how the step that adds the presets store creates it on a fresh install without importing its record carry-over (split store creation from the step, or keep that step's module light); what happens when the stored version changes between the read and the versioned open (another tab upgraded it, or deleted the database so the open meets an upgrade from nothing with the steps not loaded): abort and reopen after importing, or another rule; how the code's data version is fixed without the step list (a constant checked against the list by a test); whether a failed import of the steps is an unavailable database, retried, or reported otherwise; where the import lives (the port's open, or the production step list as one lazily imported module).

## TECHNICAL INTERFACE
src/storage/database.ts: the versioned open reads the stored version first and imports the steps (src/storage/migrations/kept-sessions-v2.ts, settings-v3.ts, kept-sessions-v4.ts, presets-and-kept-sessions-v5.ts) only below the code's data version; DATABASE_DATA_VERSION no longer derives from a statically imported step list. Names are the chunk owner's to settle at capture.

## EXPECTATION
- A fresh install and a database at the current data version open without loading any upgrade step or kept-session reader; the readers are absent from the start-up files.
- Databases at data versions 2, 3, 4 and 5 open, upgrade and give the same records as before.
- A tab opened after a newer app upgraded the database reads what it can and saves nothing; a version change during the visit makes it outdated.
- A database another tab deleted is never recreated by a read.
