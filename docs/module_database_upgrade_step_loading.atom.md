---
id: module_database_upgrade_step_loading
status: STABLE
parents:
  - [[req_on_device_storage]]
  - [[rule_earlier_kept_sessions_carried_over]]
  - [[rule_outdated_tab_reads_what_it_can]]
  - [[rule_outdated_tab_stops_saving]]
dependents: []
type: MODULE
layer: ARCHITECTURE
version: 0.2
human_name: Upgrade Steps Loaded Only When Due
priority: 2
tags: [v4.1]
---

# Upgrade Steps Loaded Only When Due

## INTENT
Keep the kept-session readers that only upgrades need out of the app's first load, while every earlier database still opens, upgrades and reads as before, in every tab state.

## THE RULE / LOGIC
Opening the database imports the upgrade steps above the stored data version only when that version is below the code's data version. A database already at the code's data version, one that is newer, and a fresh install never load a step. The steps are imported between opens, never inside an upgrade transaction, since an upgrade transaction cannot wait on a fetch: it commits as soon as it has nothing pending.

The stored version is read by the versioned open itself, at the code's data version, from its upgrade event's old version; there is no separate open. With no upgrade event, the database is current: nothing is loaded and it opens once, as before. A version error means a newer database: it is reopened without a version for reading only, outdated, as before, and nothing is loaded.

A fresh install (old version 0) gets, in that same upgrade, the eight stores created directly (meta and the seven data stores, out-of-line keys, no index) and meta written at the code's data version; no step runs and none is loaded. The result is the same stores and meta that steps 1 to 5 give from an empty database.

When steps are due (old version 1 to 4), that upgrade is aborted at once, so the database stays untouched at its version; the steps are then imported and the versioned open is retried with them, running the same steps in the same order from whatever old version the retry finds, in one upgrade transaction, as before. A change between the two opens is handled by the retry itself: a database another tab upgraded gives no upgrade or a version error, handled as above; a database another tab deleted makes the retry run steps 1 to 5 from nothing.

The code's data version is a constant equal to the number of production steps; a loaded step list that disagrees with it is a configuration defect and the open fails. A failed import of the steps fails the open: the port is unavailable for the visit (reads refused, Delete everything still runs), the database is left untouched at its old version, and a reload retries; there is no retry within the visit.

An open given an explicit list of steps runs it eagerly, as before; without one, the port uses the production steps on demand. Nothing about the upgrade itself changes: no data version, stored record or upgrade result changes, and the outdated-tab rules hold (a database a newer app upgraded is opened for reading only, a version change event or a newer data version met by a write makes the port outdated for good, a deleted database is never recreated by a read).

## TECHNICAL INTERFACE
- src/storage/database.ts: `DATABASE_DATA_VERSION = 5` (constant); the migration runner; step 1 `CREATE_STORES`, now exported; `loadProductionMigrations()`, which dynamically imports src/storage/migrations/production-migrations.ts. The port's open options still accept a list of steps, run eagerly; without one, the production steps are loaded on demand.
- src/storage/migrations/production-migrations.ts (new, loaded only on demand): exports `PRODUCTION_MIGRATIONS` (steps 1 to 5) and statically imports the four step modules (kept-sessions-v2.ts, settings-v3.ts, kept-sessions-v4.ts, presets-and-kept-sessions-v5.ts), whose export shape is unchanged.
- `migrationsDataVersion` of `PRODUCTION_MIGRATIONS` equals `DATABASE_DATA_VERSION` (unit test); a loaded list that does not reach it throws `MigrationListError`, a defect like `MigrationStepError`: `openStoragePort` rejects rather than giving an unavailable port.
- A failed import: the port is `unavailable` for the visit; reads are refused with `other`.

## EXPECTATION
- A fresh install and a database at the current data version open without loading any upgrade step or kept-session reader; the readers are absent from the start-up files.
- A fresh install gives the same stores and meta as steps 1 to 5 run from an empty database.
- Databases at data versions 1 to 4 have their upgrade aborted untouched, then upgrade on the retry after the import and give the same records as before; a database at 5 opens without loading.
- DATABASE_DATA_VERSION equals the number of production steps; a disagreeing loaded list fails the open.
- A failed import of the steps leaves the port unavailable for the visit (reads refused with `other`, Delete everything still runs) and the database untouched at its old version.
- A database another tab upgraded between the two opens opens current or for reading only; one another tab deleted is rebuilt by the retry from nothing.
- A tab opened after a newer app upgraded the database reads what it can and saves nothing; a version change during the visit makes it outdated.
- A database another tab deleted is never recreated by a read.
- An explicit list of steps given to the open runs eagerly, as before.
