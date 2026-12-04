# On-device storage

This document records how the app keeps data on the player's device: the one directory that
touches browser storage, the port the rest of the app reaches it through, the database and its
stores, how stored records are versioned and migrated, what happens in a tab that a newer version
of the app has overtaken, the app version every record carries, the records a kept session is
stored as, and the save policy that decides when a write reaches the port. Its declared intent is
the ATD atom [`module_on_device_database`](module_on_device_database.atom.md).

As built in v3.0 chunks 4, 5, 9, 7 and 8, this is the storage core, the save policy, the
kept-session codec, the load of the saved settings before the first draw, the saves of the
player's settings as they change, and the notices that tell the player about saving. See
[Not here yet](#not-here-yet).

## Words used here

- **Port**: the interface the app sees, `StoragePort`. The app is handed one and never opens the
  browser's storage itself.
- **Store**: an IndexedDB object store, one per kind of record.
- **Record**: one stored value, written under a string key.
- **Data version**: an integer naming a stored shape. The database has one; each store's record
  shape has its own.
- **Codec**: the pure code that turns one kind of record into stored values and back
  (`src/storage/records/`: the settings codec, the player preset codec and the kept-session codec
  so far).
- **Kept session**: a finished session stored on the device, as up to three records under one key.
- **Outdated tab**: a tab running an older app than the one that last wrote the data. It still
  reads, and never writes.
- **Batch**: a list of writes and deletes, possibly across stores, applied in one transaction.
- **Save policy**: the code between the app and the port that decides whether a write is saved at
  once, held until the session ends, or skipped because saving is off.
- **Start-up wait**: how long the first draw waits for the saved data before starting from the
  defaults.
- **Load outcome**: whether the visit started from the saved data read or from the defaults.

## One directory, one port

Everything that touches IndexedDB or the storage manager (`navigator.storage`) lives in
`src/storage/`: the database adapter and the codecs, so what the app saves can be audited in one
place. The ESLint and source-scan boundary gates allow those APIs there and nowhere else (see
[Runtime Constraints](../README.md#runtime-constraints)).

The rest of the app reaches the data only through an injected `StoragePort`, the pattern
`src/audio/` and `src/midi/` already use. `src/session/` and `src/export/` never import
`src/storage/` at all: the session history and the export modules stay storage-free. An ESLint
`no-restricted-imports` override for those two directories rejects `@/storage`, `@/storage/…` and
any relative path into a `storage` directory.

| File                                | What it holds                                                                                                                                                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage-port.ts`                   | `openStoragePort(options)`, the `StoragePort` interface, `StorageChange` (one change of a batch), `StorageError` and its kinds, and `browserStorage()`, which gives the browser's own IndexedDB factory and storage manager. |
| `save-policy.ts`                    | `createSavePolicy(port)`, the `SavePolicy` interface, the saving states, the save outcomes and the failure kinds.                                                                                                            |
| `save-policy-requests.ts`           | The policy's requests beyond saving: persistent storage, the space used, whether the data is persistent, and Delete everything.                                                                                              |
| `database.ts`                       | The database name, the stores, step 1, the migration runner and the on-demand load of the production steps, and the raw IndexedDB transactions, over a small hand-written promise wrapper (no `idb` or other library).       |
| `migrations/production-migrations.ts` | `PRODUCTION_MIGRATIONS`, the production steps 1 to 5; imported only when an upgrade is due.                                                                                                                                |
| `record-envelope.ts`                | `RecordVersions`, the two version fields every record carries, the envelope reader `readEnvelope` and the write check `assertWritableVersions`.                                                                              |
| `app-version.ts`                    | `APP_VERSION`, the running app's package version.                                                                                                                                                                            |
| `records/settings-record.ts`        | The settings codec, which reads its records through the envelope.                                                                                                                                                            |
| `records/preset-record.ts`          | The player preset codec: `encodePresetRecord`, `decodePlayerPresets`, which reads the `presets` store tolerantly, record by record, and `carriedOverPresetRecord`, which only the upgrade to data version 5 uses.            |
| `records/kept-session-record.ts`    | The kept-session codec: `encodeKeptSession`, `decodeKeptSession`, the decoded `KeptSession` and `KeptPhrase`, and the facts and records they take and give.                                                                  |
| `records/kept-session-summary.ts`   | The session-wide record, its allowlist of keys, and `decodeKeptSessionSummary`, which reads it alone.                                                                                                                        |
| `records/kept-session-body.ts`      | The body record, the allowlist of a kept phrase's keys, its writers (the data version 2 and 4 writers only for the upgrade steps) and the data version 1 and 2 readers the upgrade steps use.                                |
| `records/kept-session-body-read.ts` | `parseKeptSessionBody`, the reader of a current body with its doodle and played-notes clock, and `parseKeptSessionBodyV4`, the reader of v3.2's body, which only the upgrade to data version 5 uses.                         |
| `records/kept-played-notes.ts`      | The played-notes record and the allowlist of a kept note's keys.                                                                                                                                                             |
| `records/kept-phrase-parsers.ts`    | `parseKeptHarmony`, its events' sevenths read or refused by the data version, `parseKeptProfileSelection`, and `isKeptPhraseRefusal`, the test of what counts as a refusal.                                                  |
| `records/kept-intent-parsers.ts`    | `parseKeptIntent`, the reader of a data version 5 intent, and `parseKeptIntentV4`, `parseKeptIntentV2` and `parseKeptIntentV1`, the readers the upgrade steps read earlier intents with.                                     |
| `records/kept-record-shape.ts`      | `KeptRecordError` and the shape readers the kept-session validators share: the record validation kit's throwing mode, bound to it.                                                                                         |
| `records/kept-reading.ts`           | The data version of each kept-session shape, the `KeptReading` a decode gives, and `readKept`, which reads the envelopes first.                                                                                              |

Every stored record's shape is checked with the record validation kit,
`src/domain/validation/record-shape.ts` (a library file, so the Jam, worker, export and request
parsers use it too): its predicates (`isPlainRecord`, `hasExactKeys`, `unknownKeyOf`,
`missingKeyOf` and the like), its throwing mode `recordChecks(fail)`, which throws the caller's own
error, and its per-field fallback mode (`fieldsOrEmpty` and a reader per field). Each parser keeps
its error class and wording, and which records throw and which fall back per field is unchanged.

The port takes its IndexedDB factory and storage manager as options (`factory`,
`storageManager`), with the running app's version (`appVersion`), and optionally its migration
steps (`migrations`) and the database name (`databaseName`). The app passes `browserStorage()`;
unit tests pass an in-memory factory (see
[Fake IndexedDB and storage manager](testing.md#fake-indexeddb-and-storage-manager)).

## The database and its stores

There is one database, named `infinite-flow`. The browser scopes it to the site's origin and the
browser profile; the code adds nothing for that.

| Store              | Holds                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `meta`             | One record, under the key `database`: `{ dataVersion, appVersion }`.                        |
| `settings`         | One record per setting, so each loads and fails on its own.                                 |
| `instrument`       | My instrument.                                                                              |
| `controller`       | The remembered controller.                                                                  |
| `sessionSummaries` | What a list row and Your data's counts show for each kept session.                          |
| `sessionBodies`    | A kept session's phrases, read only when the session is opened.                             |
| `playedNotes`      | One record per session, in a store of its own so the opt-in and the deletions are provable. |
| `presets`          | One record per player preset, under its id; the built-in presets are never stored.          |

Keys are strings the caller supplies, kept outside the record (out-of-line keys). No store has an
index: any ordering, such as kept sessions by date, is done in memory over the summaries. Data
version 1 has the first seven stores; `presets` is added at data version 3 by its own migration
step (step 3). A store added later needs its own migration step too.

`meta` holds the database's data version and the version of the app that last upgraded the
database. The port never exposes it: `read`, `readAll`, `readKeyed`, `readKeys`, `write`, `delete` and each
change of a batch take one of the seven data stores (`StoreName`), and any other name throws a plain `Error`, a
caller defect.

## Data versions

One numbering covers the whole database:

- **The database's data version** is one integer, `DATABASE_DATA_VERSION`: 1 in v3.0, 3 in
  v3.1 (step 2 for the kept sessions, step 3 for the presets and the levels), 4 in v3.2 (step 4
  for the kept sessions), 5 from v3.3 (step 5 for the player presets and the kept bodies). It is
  the IndexedDB version the database is opened with, the `dataVersion` held in `meta`, and the
  number of migration steps.
- **A record's data version** is the data version at which its store's current record shape was
  introduced, so it is never above the database's. Each codec owns that number for its store
  (`SETTINGS_DATA_VERSION` for the settings); in v3.0 every one is 1. The kept body and the player
  preset record (`PRESET_RECORD_DATA_VERSION`) are at 5 from v3.3, the shapes that hold the
  Seventh chords level (the body at 4 in v3.2 and 2 in v3.1, the preset record at 3 in v3.1 and
  v3.2); the kept session-wide record is at 4 from v3.2 (at 2 in v3.1; see
  [Kept sessions](#kept-sessions)); in `settings`, the `presetSelection` record and the seven
  `figureLevels.*` records (`PRESET_SETTINGS_DATA_VERSION`, by `settingDataVersion(key)`) are at
  3; every other shape, the kept played notes and every other setting included (v3.3's
  `chordFamilies.seventh-chords` and v4.0's eight records of the parts in the mix too, added with
  no step), still at 1.
- **A migration to data version N rewrites only the stores whose shape changes at N**, giving
  their records data version N. The records of every other store keep their number, so an older
  tab still reads them.

Every record also carries `appVersion`, the non-empty package version of the app that wrote it.

## The record envelope

`RecordVersions` (`dataVersion`, `appVersion`) is defined once, in `record-envelope.ts`, and every
codec builds its records on it.

Reading is tolerant. `readEnvelope(value, shapeVersion)` classifies a stored value against the
shape version its codec reads, in exactly one of three readings:

| Reading      | When                                                                                                                                   | What the codec does                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `current`    | A plain object with an integer `dataVersion` ≥ 1 equal to the shape version, and a non-empty `appVersion`.                             | Reads it.                                              |
| `newer`      | The same, but the data version is above the shape version.                                                                             | Leaves it unread: a newer app wrote it, never misread. |
| `unreadable` | Not a plain object; a version field missing, ill-typed or empty; or a data version below the shape version, which no migration leaves. | Treats it as a value it cannot use.                    |

It never throws for anything stored. "Rejected on read" always means unreadable, handled by the
codec's tolerant loading, never an exception.

Writing is strict. Before every write the port runs `assertWritableVersions(record, dataVersion)`:
a record without valid versions, or with a data version above the database's, throws a plain
`Error` before anything is stored. That is a defect of the caller, not stored data, so it crashes
early rather than being reported as a `StorageError`. Each write of a batch gets the same check.

## The keyed read

`readKeyed(store)` gives every entry of a store as a `StoredEntry`, its `key` and its raw `value`,
in key order, read in one read-only transaction (`getAllKeys` and `getAll` in the same
transaction, so they pair up one to one). An entry whose key is not a string is left out, never
thrown on: the app writes string keys only. It is refused as `readAll` is: with `other` on an
unavailable or deleted port; an outdated tab still reads. `readAll` stays, for stores whose
records carry their own key (`settings`) or need none.

The load reads the kept sessions' summaries this way, and so does the session's save (see
[The session's save](#the-sessions-save)): a kept session's key is in no record, so only the
keyed read can name the body to open or the records to delete.

`readKeys(store)` gives only the keys a store holds, in key order (`getAllKeys` alone, never a
value), a key that is not a string left out; it is refused as the other reads are. Deleting every
kept played note reads the `playedNotes` store this way, so it never reads a played note (see
[Changes after the session's save](#changes-after-the-sessions-save)).

## Batches

`apply(changes)` applies a list of `StorageChange` values, each a write (`store`, `key`, `record`)
or a delete (`store`, `key`), in one readwrite transaction spanning `meta` and every store the
batch names. The changes run in list order, so a later change to the same key wins.

It is all or none. The transaction reads `meta` first, as a single write does; when it finds a
newer data version, or a put fails for lack of space or anything else, nothing of the batch is
stored. It is refused like `write`: with `outdated` in an outdated tab, `other` on an unavailable
or deleted port, `quota` when the browser lacks space.

Before anything is stored the port checks every change. An empty batch, a store that is not a data
store, an unknown kind of change, or a write without valid versions throws a plain `Error`: a
defect of the caller, and nothing is written.

## Migrations

A migration step is `{ toVersion, migrate(upgrade) }`, where `upgrade` gives the database being
upgraded, its upgrade transaction, the app version the database is opened with, which a step
writes into the envelopes it rewrites, and `hold`. When opening finds a stored version below the
code's, the runner, inside the upgrade transaction, runs in order every step whose `toVersion` is
above the stored version, each after the work of the one before is done, then writes `meta` with
the code's data version and the running app's version.

A step whose work goes on in request callbacks, a cursor walk, calls `hold()` and calls the
release it gets back when the walk ends. The runner starts the next step only once the step has
returned and every hold it took is released, so each step sees every record the one before wrote:
a v3.0 database reaches data version 5 through data versions 2 and 4, step 4 reading what step 2
wrote and step 5 what step 4 wrote.
Releasing twice counts once. The steps that rewrite records share one guarded cursor walk,
`src/storage/migrations/rewrite-each.ts`.

- **Step 1**, from an empty database, creates data version 1's seven stores (`meta` and every
  data store but `presets`). `PRODUCTION_MIGRATIONS` held it alone in v3.0.
  `CREATE_STORES` stays in `database.ts`; the list lives in
  `src/storage/migrations/production-migrations.ts`.
- **Step 2** (v3.1, `src/storage/migrations/kept-sessions-v2.ts`) carries the kept sessions over
  to their data version 2 shapes (see
  [The upgrade to data version 2](#the-upgrade-to-data-version-2)).
- **Step 3** (v3.1, `SETTINGS_V3`, `src/storage/migrations/settings-v3.ts`) creates the
  `presets` store, empty, and carries v3.0's musical-profile selection over (see
  [The upgrade to data version 3](#the-upgrade-to-data-version-3)).
- **Step 4** (v3.2, `KEPT_SESSIONS_V4`, `src/storage/migrations/kept-sessions-v4.ts`) carries the
  kept sessions over to their data version 4 shapes, with no Jam part (see
  [The upgrade to data version 4](#the-upgrade-to-data-version-4)).
- **Step 5** (v3.3, `PRESETS_AND_KEPT_SESSIONS_V5`,
  `src/storage/migrations/presets-and-kept-sessions-v5.ts`) carries the player presets and the
  kept bodies over to their data version 5 shapes, with the Seventh chords level at Off (see
  [The upgrade to data version 5](#the-upgrade-to-data-version-5)).
- **Every step runs at the open only**, inside the upgrade transaction, once per database: a
  record is never mapped to a newer shape when it is read.
- **The steps must run 1, 2, … N without a gap.** `migrationsDataVersion` checks the list when the
  port opens and throws otherwise, before any database is created: a configuration defect.
- **A step that throws**, when it runs or when a release runs it from a request callback, rolls
  the upgrade back and makes the open reject with a `MigrationStepError` naming the step: a
  defect, never reported as a storage failure. No later step runs.
- **An empty app version** also makes the open reject.

The production list is the default, loaded only when an upgrade is due (v4.1): without a
`migrations` option, the port opens at `DATABASE_DATA_VERSION` with no step. A fresh install gets
the eight stores and `meta` directly, the same as steps 1 to 5 from empty; a current database
opens as is; a newer one opens for reading, outdated. A database at data version 1 to 4 has that
upgrade aborted untouched, then `loadProductionMigrations()` imports the list and the open is
retried with it, running the steps as above. The import never happens inside an upgrade
transaction. A failed import leaves the port `unavailable` for the visit; a loaded list that does
not reach `DATABASE_DATA_VERSION` makes the open reject with a `MigrationListError`, a defect. The
steps stay out of the first load, which `npm run verify:boundaries` checks, and the kept-session
readers they use leave it with them.

A caller may pass its own list through the port's `migrations` option, run as given on every
open; the unit tests use that to add a synthetic step 1 → 2, so no test-only branch exists.

To change the stored data later, add a step; never edit a released one, since databases in the
field have already run it:

1. A new store, or a new record shape for an existing store, is a new step with the next
   `toVersion`, appended to `PRODUCTION_MIGRATIONS`. `DATABASE_DATA_VERSION`, a constant, is raised
   to match, and the fresh install's stores in `database.ts` follow any new store.
2. The step creates the new store, or rewrites the records of each store whose shape changes,
   giving them the new data version. It leaves every other store alone.
3. The codec of each changed store raises its own shape version to the new number.
4. A unit test opens a database at the old version holding old records and checks what the step
   leaves, the untouched stores included.

## Outdated tabs and the port's states

`status()` gives the port's state:

| Status        | Meaning                                                                      | Reads                           | Writes, deletes, batches | Delete everything       |
| ------------- | ---------------------------------------------------------------------------- | ------------------------------- | ------------------------ | ----------------------- |
| `ready`       | Open at the code's data version.                                             | Yes                             | Yes                      | Yes                     |
| `outdated`    | A newer app has written data. Permanent for that port.                       | Yes, through a versionless open | Refused with `outdated`  | Refused with `outdated` |
| `unavailable` | The open failed for any other reason (storage blocked, a damaged `meta`, …). | Refused with `other`            | Refused with `other`     | Yes                     |

Opening never rejects for a storage failure: it gives an `unavailable` port instead, so a visit
whose read failed can still offer Delete everything, which needs no open connection. It rejects
only for the defects listed under [Migrations](#migrations).

The port becomes outdated on any of four triggers:

1. **At open, a `VersionError`**: a newer app has already upgraded the database past the code's
   data version. The port reopens it without a version, for reading only.
2. **At open, a newer `meta`**: `meta` holds a data version above the code's.
3. **While open, a `versionchange` event**: another connection is upgrading the database (a newer
   tab) or deleting it (another tab's Delete everything). The port closes its connection so it
   never blocks that change.
4. **While open, a newer `meta` in a write, delete or batch**: every write, delete and batch runs
   in a transaction that reads `meta` first. When a newer tab has raised the data version without an
   upgrade, the transaction aborts, touches nothing, and the call is refused with `outdated`.

Once outdated, every write, delete, batch and Delete everything is refused with `outdated` and touches
nothing. Reads still work: after a `versionchange` closed the first connection, the next read
reopens the database without a version, on demand. That reopening never creates the database:
when another tab deleted it, the read is refused with `other`, so deleted data never comes back as
an empty database.

`onOutdated(listener)` tells each listener once when the port becomes outdated later in the visit,
after it opened `ready`, so the save policy can turn saving off; it returns an unsubscribe
function. A port that opens outdated tells nobody: its caller reads `status()`.

After Delete everything the port is in a fourth, internal state, deleted: `status()` reports
`unavailable`, and every later call is refused with `other`. The page then reloads.

## Errors

Every refusal is a `StorageError` whose `kind` is one of:

- `quota`: the browser refused a request or its transaction for lack of space (a
  `QuotaExceededError`);
- `outdated`: the tab is outdated (see above);
- `other`: any other storage failure, an unavailable or deleted port, or a missing storage
  manager.

The browser's own error is kept as the refusal's `cause`. Defects of the caller (an unknown store,
a record without valid versions, an empty batch, migration steps with a gap) throw a plain `Error`
instead.

## Delete everything

`deleteEverything()` closes the port's connection and deletes the whole `infinite-flow` database.
It runs on a `ready` or `unavailable` port and is refused with `outdated` on an outdated one, since
an outdated tab offers no deletion of any kind. Other tabs see a `versionchange`, close their
connections and become outdated. Every later call on the port is refused with `other`.

## Space and persistence

`estimate()`, `persisted()` and `persist()` go to the injected storage manager: the space used and
available, whether the browser keeps the data under storage pressure, and the request to make it
so. Without a storage manager (an insecure context), all three are refused with `other`. The port
does not refuse `persist()` in an outdated tab: when to ask is the save policy's decision (see
[Persistent storage](#persistent-storage)).

## Kept sessions

A kept session is stored as up to three records, all under one key: the session-wide record in
`sessionSummaries`, the body in `sessionBodies`, and the played notes in `playedNotes`, only when
the player keeps them. The key is `session-{startedAt}-{sessionSeed}`, both in decimal (the
session's wall-clock start in epoch milliseconds and its session seed), minted once by the
session's save (`keptSessionKey`). It is in no record, and no code reads a fact back from it.

`src/storage/records/kept-session-record.ts` is the codec:
`encodeKeptSession(history, facts, appVersion)` gives the records, and
`decodeKeptSession(stored)` reads them back. It is pure: it never opens the database, reads a
clock or draws a seed.

Each shape holds its own data version (`kept-reading.ts`): the session-wide record
(`KEPT_SESSION_SUMMARY_DATA_VERSION`) is at 4 from v3.2, the body
(`KEPT_SESSION_BODY_DATA_VERSION`) at 5 from v3.3, and the played notes
(`KEPT_PLAYED_NOTES_DATA_VERSION`), whose shape has not changed since v3.0, at 1. Every time in them is in seconds, never on the audio clock: from phrase 1's scheduled
start, except a fresh Jam's played-notes clock and played notes, which count from its count-in's
first beat (a fresh Jam is one whose doodle was played in the session, not a kept doodle).

### What each record holds

Each record holds the envelope's two versions, then exactly these keys, and no other:

| Record       | Keys                                                                                                                                                                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session-wide | `startedAt`, `lengthSeconds`, `phraseCount`, `presetLabel`, `instrument`, `startingTempo`, `tempoReached`, `pinned`, `favoritesCount`, `comment`, `playedNotesKept`, `recordedByAppVersion`, `sessionSeed`, `isJam`, and `suggestionDeclined` on a Jam session only.                                            |
| Body         | `phrases`, in sounding order, each with `phraseNumber`, `startsAt`, `request`, `timeline`, `harmony`, `intent`, `tempo`, `isRepeat`, `repeatOf` (only on a repeat), `favorite`, `clef`; `doodle` on a Jam session only; `playedNotesClock` on a fresh Jam only; `accompaniment` on a session kept from v4.0 on. |
| Played notes | `notes`, in onset order, each with `pitch`, `velocity`, `onset`, `release`.                                                                                                                                                                                                                                     |

The session-wide record holds what a list row shows:

- `startedAt`: the session's wall-clock start, in epoch milliseconds.
- `lengthSeconds`: from phrase 1's scheduled start to the end of the last phrase that sounded
  (four measures at its tempo).
- `phraseCount` and `favoritesCount`.
- `presetLabel`: the preset label of the selection at Start, a stored string: "Neutral", "Jazz",
  or "Custom, based on Neutral" / "Custom, based on Jazz" when it was customized. It is written by
  `presetLabel` (`src/domain/controls/preset-label.ts`), the one label function the upgrade to
  data version 2 uses too, from the profile selection the session history keeps from its start.
  A snapshot: nothing later rewrites it.
- `instrument`: its `id` and its `displayName` as shown then.
- `startingTempo`, phrase 1's, and `tempoReached`, the last phrase's.
- `pinned`, `comment` (at most 500 characters, empty until written) and `playedNotesKept`.
- `recordedByAppVersion`: the app version that recorded the session. It is the session's own
  fact: the envelope's `appVersion` names the app that last wrote the record, and a migration
  rewrites it; this one never changes.
- `sessionSeed`: kept mainly for debugging. Nothing derived from it is stored.
- `isJam`: whether the session is a Jam session. `suggestionDeclined`, on a Jam session only:
  whether the player declined its key and mode suggestion.

A body phrase holds the generation request and the concert timeline as shown, the harmony its
chord symbols come from, and its generation intent, with the instrument profile as data and the
Seventh chords level (`chordFamilies`, at any level, Off included, right after `figureLevels`).
A harmony event in seventh form holds its `seventh` (`pitchClass` and `quality`), and the request's
and the intent's carry-in may carry a seventh chord, as the outcome and the intent hold them. Its
`clef` is the clef the session history recorded the phrase in: the clef of the written phrase Idle
showed at Start, treble for a built-in instrument, treble or bass for my instrument. It is copied
from the history, never looked up from my instrument as it is now, so a later change of my
instrument's clef leaves a kept session as it was. When the phrase had them, its request and its
intent hold v3.2's request inputs: the rhythm lock group (`rhythmLock`), the steering block
(`steering`), and a carry-in from the phrase before or, on a Jam's phrase 1 only, from no phrase
(the doodle's join into phrase 1). Only the writers of data versions 2 and 4, which the upgrade
steps alone run, leave the Seventh chords level out, and refuse an intent above Off rather than
store it as Off.

A Jam session's body holds its `doodle`: the quantized doodle (`quantized`), which holds no tempo,
and `captureTempo`, the tempo it was captured at. A fresh Jam's body also holds its
`playedNotesClock`: `doodleFirstBarline`, the doodle's first barline, and `phraseOneStart`,
phrase 1's start, both in seconds from the count-in's first beat. A Jam on a kept doodle has no
clock. The body keeps the doodle and the clock whether or not the played notes are kept.

A session kept from v4.0 on holds its `accompaniment`: exactly `arrangerVersion`, the version of
the accompaniment arranger whose rules render its parts (1), and `partsOn`, the accompaniment parts
that were on when the session ended, read from the mix's part switches, each once in the
arranger's part order (`thirds`, `counter-melody`, `fills`, `drums`), empty when every part was
off. Nothing rendered is kept: a review or an export renders the parts again from each phrase's
timeline, harmony and seed. The key is optional, so the body's data version stays 5 and no upgrade
step runs: a body without it is a session kept before v4.0, read with no accompaniment (its
accompaniment the backing only), and a favorite rewrite keeps it as stored, absent staying absent.
The data version 4 reader, which only the upgrade step to data version 5 runs, refuses the key.

Nothing else is kept: no acknowledgement, no rhythm or tension provenance, no diagnostics. The
encoder copies every field by name onto fresh records, so what the history holds beyond them never
reaches storage. A played note is kept when it falls in a phrase. One played before phrase 1 is
kept only in a fresh Jam: its raw doodle notes, played during the count-in and the doodle. A fresh
Jam's played notes, the raw doodle notes included, are timed from its count-in's first beat;
every other session's from phrase 1's start. The played-notes record's shape is the same either
way: the body's clock says which.

### Encoding

The encoder takes the finished session's history and the facts the history does not hold:
`pinned`, the numbers of the favorite phrases, the comment, whether the played notes are kept,
and, for a Jam session only, its Jam facts (`jam`): the doodle with its capture tempo, whether the
suggestion was declined, and, for a fresh Jam, its count-in's first beat, its doodle's first
barline and its raw doodle notes, on the audio clock. It throws a plain `Error`, a defect of the
caller, for:

- a history with no phrase, or an empty app version;
- a comment over 500 characters;
- a favorite that is not a phrase of the session, or is listed twice;
- a phrase played on another instrument than the session's;
- a fresh Jam whose doodle starts before its count-in, whose phrase 1 starts at or before the
  doodle's first barline, or with a raw doodle note before the count-in or at or after phrase 1's
  start.

### Decoding

`decodeKeptSession` gives a `KeptReading`: `current` with the value, `newer` or `unreadable`. It
reads the envelopes first, of every record stored:

- any newer record leaves the whole session unread, as `newer`, whatever the others hold;
- otherwise any unreadable envelope makes it `unreadable`.

Current records are then validated, and anything invalid or inconsistent makes the session
`unreadable`. Nothing is repaired, defaulted or partly read. Every field is checked by the domain's
own parser where one exists: `parseGenerationRequest`, `parseConcertEventTimeline`,
`parseQuantizedDoodle` and `parseConcertPitch`, with `isInstrumentClef` for the clef.
`kept-phrase-parsers.ts` adds `parseKeptHarmony`, and `kept-intent-parsers.ts` `parseKeptIntent`,
for what no domain parser covers. A data version 5 intent holds the seven figure levels
(`figureLevels`) and no musical profile; one holding a `musicalProfile` is refused. It holds its
Seventh chords level, read by `parseChordFamilies`: an absent one reads Off, and an invalid one
(an unknown family or level, or a value that is no object) makes the session unreadable. The
stored request is read by `parseGenerationRequestTakingSeventh` and the intent's carry-in by
`parseCarryIn` taking a seventh, so a phrase joined after a carried seventh chord reads back with
it; a harmony event's `seventh` is read only as exactly a pitch class and a quality, the seventh
stacked on that event's triad into a seventh chord of that quality, and refused otherwise. The
earlier readers (`parseKeptIntentV4`, `parseKeptIntentV2`, `parseKeptIntentV1`, and the triad
reading of `parseKeptHarmony`), which only the upgrade steps use, give the intent they read at Off,
refuse a stored intent holding the level as an unknown field and read every chord as a triad,
refusing a seventh. When the phrase had them, the intent also holds its carry-in, its rhythm lock
group and its steering block, each read through the generation request's own parsers; a carry-in
from no phrase is read only beside a steering block. An intent's instrument profile is read from the data it holds, through the
domain's profile parser, and never rebuilt from its id, so a phrase reads back as it was played.
A played-notes clock holds exactly its two moments, each finite and at least 0. An accompaniment
holds exactly its two keys: `arrangerVersion` exactly 1, and `partsOn` a list of distinct parts in
the arranger's part order; anything else makes the session unreadable.

The records must also agree:

- the body holds the summary's phrase count and favorites count;
- every phrase was played on the summary's instrument;
- a played-notes record exists exactly when `playedNotesKept` is true;
- the body holds a doodle exactly when the summary says the session is a Jam, the summary holds
  `suggestionDeclined` exactly on a Jam, and a clock is held only beside a doodle;
- each phrase's request and intent agree on the request id and the seed, on whether they hold a
  rhythm lock group, on whether they hold a steering block, and on the carry-in's origin (none,
  from a phrase, or from no phrase). Only presence is compared, never the groups' values: the
  request is the intent resolved, kept for display, and the phrase replays from its intent;
- a carry-in from no phrase is held on phrase 1 only;
- phrase numbers and starts strictly increase, from phrase 1 at 0;
- `repeatOf` is present exactly on a repeat, and names an earlier phrase;
- a clock's phrase 1 starts after the doodle's first barline;
- the notes are in onset order, none before 0, none released before its onset. Without a clock, 0
  is phrase 1's start, so a session without a clock holding a note before phrase 1 is
  unreadable.

Only a refusal of a stored value turns into `unreadable`: an error that `isKeptPhraseRefusal`
recognizes, from the kept-session validators or the domain parsers they call. Any other error is a
defect and is thrown.

The decoded value is a `KeptSession`: the `summary`, the `phrases`, each a `KeptPhrase`, `jam`,
null for a session that is no Jam, and `accompaniment`, null for a session kept before v4.0. A
`KeptPhrase` is a `ReviewedPhrase` with its repeat mark, its favorite mark and its clef. Its
outcome holds only what the records hold: the `result` (the request id and seed of the stored
request, and the timeline), `provenance.harmony` and the stored `request`, whose register and
register window place the accompaniment parts (`arrangerPhraseOf`). A
Jam's `jam` holds its `doodle` with its capture tempo, its `playedNotesClock` (null for a Jam on a
kept doodle) and its `rawDoodleNotes`. With a clock, the played notes are split at
`phraseOneStart` (`splitAtPhraseOne`): those before it are the raw doodle notes, kept as read, in
seconds from the count-in's first beat; every other note is counted from phrase 1's start. Without
a clock, or when the played notes are not kept, there is no raw doodle note. The notes from phrase
1 on are placed in the phrases by `withPlayedNotes`, exactly as the session history places them.

`decodeKeptSessionSummary` reads the session-wide record alone, the same way, for the session list.

### What the review and the exports read

`ReviewedPhrase` and `ReviewedOutcome` (in `src/session/session-history.ts`) are the parts of a
phrase the review and the exports read. `SessionHistoryRecord` extends `ReviewedPhrase`, and the
review components, the export modules and `ExportableHistory` take the narrower type. So a decoded
kept session reviews and exports exactly as the live history did, byte for byte.
`src/session/` and `src/export/` still never import `src/storage/`.

### The upgrade to data version 2

Step 2, `KEPT_SESSIONS_V2` (`src/storage/migrations/kept-sessions-v2.ts`), runs once, inside the
upgrade transaction, when v3.1 first opens a database at data version 1. It walks
`sessionSummaries`, then `sessionBodies`, and rewrites each record it can read:

- a version 1 session-wide record, read by `parseKeptSessionSummaryV1`, is written back at 2 with
  its `musicalProfile` selection replaced by its `presetLabel` ("Neutral", "Jazz", or "Custom,
  based on …" when the selection was customized, read from the record's own selection: there is
  no fallback to phrase 1); its `recordedByAppVersion` is kept;
- a version 1 body, read by `parseKeptSessionBodyV1`, is written back at 2 with each phrase's
  intent holding its figure levels only. The version 1 reader takes the three phrase shapes data
  version 1 holds: the levels only, a musical profile only (v3.0's, mapped to that profile's levels through `profile-to-levels.ts`), or both (kept by v3.1's development builds before data version 2), kept when the levels are the profile's. Timelines and every other field are copied as
  read, so a carried-over session reviews and exports byte for byte as before.

Each rewritten envelope's `appVersion` is the upgrading app's (`MigrationUpgrade.appVersion`, the
opening's). The played notes, and every other store, are left alone.

A record the step cannot read (a damaged value, a selection without its customized mark, levels
that disagree with the profile beside them) is left as it is, at data version 1, and the codec
then reads its session as unreadable. The step never throws for a stored value, in its cursor
callbacks either: a throw there would escape the runner's `MigrationStepError` guard, abort the
upgrade, and make every later open fail on the same record. A failing request (a quota error, say)
is not caught: it aborts the upgrade, and the next open runs it again. An older tab open meanwhile
is closed by the version change and turns outdated.

### The upgrade to data version 3

Step 3, `SETTINGS_V3` (`src/storage/migrations/settings-v3.ts`), runs once, inside the upgrade
transaction, when v3.1 first opens a database below data version 3, after step 2 when the
database is at data version 1. It creates the `presets` store, empty (out-of-line keys, no
index), then reads v3.0's musical-profile selection record (`profileSelection`) from `settings`:

- when it can read it, it writes the seven `figureLevels.*` records, the levels of the profile's
  built-in preset (Neutral's or Jazz's, the ones v3.0's profile generated with), and the
  `presetSelection` record, that built-in selected or, when v3.0's selection was customized,
  Custom based on it, all at data version 3 with the upgrading app's `appVersion`; then it deletes
  `profileSelection`;
- when it cannot read it (missing or damaged), it writes nothing and leaves the record as it is:
  the load then gives the first-load selection and levels.

The step compares no saved control with the preset's: the load's "the saved values win" rule
does that at every load, so a v3.0 Jazz selection with a changed Tension opens as Custom based on
Jazz. Every other settings record, the controls included, and every other store are left alone.
Like step 2, it never throws for a stored value; a failing request aborts the upgrade, and the
next open runs it again.

### The upgrade to data version 4

Step 4, `KEPT_SESSIONS_V4` (`src/storage/migrations/kept-sessions-v4.ts`), runs once, inside the
upgrade transaction, when v3.2 first opens a database below data version 4: alone on v3.1's data
at data version 3, after steps 2 and 3 on v3.0's at data version 1, then reading the records step
2 wrote. It walks `sessionSummaries`, then `sessionBodies`, holding the upgrade until both walks
end, and rewrites each data version 2 record it can read:

- a version 2 session-wide record, read by `parseKeptSessionSummaryV2` (exactly v3.1's keys, no
  Jam mark), is written back at 4 with `isJam` false and no `suggestionDeclined`; every other
  field is kept as stored, its `recordedByAppVersion` included;
- a version 2 body, read by `parseKeptSessionBodyV2`, is written back at 4 with no `doodle` and
  no `playedNotesClock`; every phrase, favorite mark and field, the timelines included, is kept as
  read, so a carried-over session reviews and exports byte for byte as before. The version 2
  reader takes v3.1's phrase shape: an intent read by `parseKeptIntentV2`, with its figure levels
  and a carry-in only from a phrase, in v3.1's exact form; and a request read by the generation
  request's parser, refused when it holds a rhythm lock group or a steering block, as v3.1's
  reader refused it.

Each rewritten envelope's `appVersion` is the upgrading app's. The played notes, whose shape did
not change, and every other store are left alone.

A record the step cannot read is left as it is, at data version 2, and the codec then reads its
session as unreadable: a damaged value, a body holding a doodle key, or a version 2 record whose
stored request or intent holds a rhythm lock group or a steering block, which v3.1 never wrote. A
record at any other data version is left alone too. Like steps 2 and 3, the step never throws for
a stored value: reading a value and writing its rewrite back are each guarded (`rewrite-each.ts`).
A failing request (a quota error, say) is not caught: it aborts the whole upgrade, the database
keeps its old data version for that visit, and the next open runs the steps again. An older tab
open meanwhile is closed by the version change and turns outdated.

Step 4 writes v3.2's body, at data version 4, through its own writer
(`rewrittenKeptBodyRecordV4`), its intents without the Seventh chords level; step 5 then carries
it on.

### The upgrade to data version 5

Step 5, `PRESETS_AND_KEPT_SESSIONS_V5` (`src/storage/migrations/presets-and-kept-sessions-v5.ts`),
runs once, inside the upgrade transaction, when v3.3 first opens a database below data version 5:
alone on v3.2's data at data version 4, after every earlier step on older data, then reading what
they wrote. It walks `presets`, then `sessionBodies`, holding the upgrade until both walks end, and
rewrites each record it can read:

- a player preset record at data version 3 that the preset codec can read at all (a record under
  its own id, not a built-in's, with a valid envelope) is written back at 5 by
  `carriedOverPresetRecord`, with `chordFamilies` at Off and every other stored field kept as it
  is, never read and written again, so nothing a tolerant read would change is changed: each
  player preset loads with the same values;
- a body at data version 4, read by `parseKeptSessionBodyV4` (exactly v3.2's keys, every intent at
  Off, every chord a triad), is written back at 5 by the codec's writer: each phrase's intent with
  `chordFamilies` at Off, every phrase, favorite mark and field (the harmonies, the timelines, the
  carry-ins and the requests), the doodle and the played-notes clock as read, so a carried-over
  session reviews and exports byte for byte as before.

Each rewritten envelope's `appVersion` is the upgrading app's. The session-wide records (at 4),
the played notes (at 1), the settings records and every other store are left alone. A v3.2 tab
reads each carried-over record as newer and leaves it unread.

A record the step cannot read is left as it is and the codecs then read it as unreadable: a
damaged value, a v3.2 body whose intent holds a `chordFamilies` key or whose harmony or carry-in
holds a seventh, which v3.2 never wrote, or a record at any other data version. A player preset
record left at data version 3 is not listed. Like the earlier steps, the step never throws for a
stored value: reading a value and writing its rewrite back are each guarded (`rewrite-each.ts`,
whose walk hands each rewrite the record's key, for the preset's id check). A failing request
aborts the whole upgrade, the database stays at data version 4 for that visit, and the next open
runs the step again.

### Size

A 30-minute session at 240 BPM in Jazz with Sixteenth density measured 4.07 MB (UTF-8 JSON) for
its session-wide record and body at data version 1, about 9 KB a phrase: each phrase keeps its
timeline, harmony and intent in their domain form; at data version 5, each intent holding its
Seventh chords level, it measures 4.150 MB. The v3.0 spec estimated about 3.5 MB. Its played
notes, at one note per shown note, add about 1.47 MB.

## The save policy

`createSavePolicy(port)` wraps an open port. The app saves through the policy, never through the
port directly, and the policy decides what reaches the port. It is pure: the port is injected, and
it keeps no clock.

### Saving states

`state()` gives one of three saving states, and `onStateChange(listener)` tells each change; it
returns an unsubscribe function.

| State            | Meaning                                             | Entered                                                                                           |
| ---------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `on`             | The visit saves.                                    | At creation, over a `ready` port.                                                                 |
| `off-outdated`   | A newer version of the app has written data. Final. | At creation over an `outdated` port; when the port's `onOutdated` fires; on a refusal `outdated`. |
| `off-unreadable` | The saved data could not be read at start-up.       | At creation over an `unavailable` port; on `stopSavingUnreadable()`.                              |

The app calls `stopSavingUnreadable()` when the start-up read fails or takes too long. Both off
states last for the rest of the visit. `off-outdated` is final: newer data wins over a failed read,
so `off-unreadable` can still turn `off-outdated`, never the other way.

While saving is off, every write, delete and batch is skipped and reaches no database.

### Writing

`write(store, key, record)`, `delete(store, key)` and `save(changes)`, a batch, go to the port at
once while saving is on and no session runs. An empty batch is a defect and throws a plain `Error`.
Each resolves with one outcome:

- `saved`: the port stored it;
- `held`: a session runs, and it waits for the session's end;
- `skipped`: saving is off, or the port refused it as `outdated` (saving then turns `off-outdated`);
- `failed`: the port refused it for lack of space or another failure; it is reported.

A refusal never rejects: the call resolves `skipped` or `failed`. A defect of the caller, such as a
record without valid versions, still throws a plain `Error`.

### The session hold

`hold()` is called when a session starts, at Start; `release()` when it ends. Holding twice, or
releasing without a hold, is a defect.

While held, nothing reaches the database. Each write, delete and batch is queued and resolves
`held`; a later change to the same record (same store, same key) replaces the earlier one, so only the latest
change per record is kept. `release()` flushes the queue as one batch, in one transaction, and
resolves with its outcome: `saved` when nothing was held, without a call to the port. A defective
change held throws its plain `Error` here.

When saving turns off during a session, the queue is dropped and never flushed; `release()` then
resolves `skipped`. A flush the port refuses is not retried: its changes are lost, and the refusal
counts like any other. After the release, saves go to the port at once again.

### Failure report

`onFailure(listener)` takes one listener at a time; a second one is a defect. It returns an
unsubscribe function, after which a new listener may be set.

The listener is told the kind of a failed save, `quota` or `other`, and whether the report starts
a run (`listener(kind, startsRun)`); an `outdated` refusal is never reported. A run of refusals
with no successful save between them is told at its first refusal (`startsRun` true), and again
each time a refusal's kind differs from the last one told in the run (`quota` after `other`, or the
reverse; `startsRun` false); a refusal of the same kind as the last one told is not told again.
The first refusal after a success starts a new run. A refusal made while no listener is attached
still counts toward its run. A release with nothing held reaches no port, so it does not end a
run. `startsRun` is what lets the notice row keep a dismissed notice away for the rest of its run
(see [The notices](#the-notices)).

### Persistent storage

`requestProtection()` asks the browser to keep the saved data under storage pressure, at most once
per visit. It resolves with one outcome:

- `granted` or `refused`: the browser's answer;
- `already-protected`: the data already is persistent, so nothing was asked;
- `not-asked`: saving is off, or the visit has already asked;
- `failed`: the storage manager refused the call, for example when there is none. It is not
  reported as a failed save.

It is never asked while saving is off, and a call made then does not use up the visit's request.
During a session the request waits for the release, and runs right after the session's saves are
flushed; when saving turns off meanwhile, it is not asked.

### Your data and Delete everything

`estimate()` and `persisted()` go straight to the port, for Your data. So does
`readKeptSession(key)`, the read of one kept session's records (summary, body and played notes,
raw, `undefined` where none is stored) for its review; saving off does not stop it, and a refusal
goes to the caller.

`deleteEverything()` runs while saving is on and in `off-unreadable`, so a visit whose saved data
could not be read still offers it. In `off-outdated` it is refused with `outdated` without reaching
the port. During a session it is a defect and throws a plain `Error`. Its refusal goes to the
caller, not to the failure listener.

After a successful Delete everything the port refuses every later write with `other`; the app
reloads the page then.

### The Your data sheet

`YourDataSheet.vue`, with its model `use-your-data-sheet.ts` and its words `your-data-copy.ts`
(all in `src/components/workspace/`), loads on demand through `use-your-data.ts`, the only part in
the entry chunk: the footer's `Your data` (`LayoutFooter.vue`), the session list header's (through
`injectOpenYourData`) and the storage-full notice's open it, each disabled during a session. While
it is open no MIDI note starts a session; once it closes, focus returns to its opener while that is
still shown and enabled, else to the workspace's fallback.

- **Its form** follows the load outcome and the saving state (`yourDataForm`), as it changes
  while the sheet is open: `on` gives the Overview; `off-unreadable` the unreadable notice with
  Space used, Protection and Delete everything; `off-outdated` the outdated notice, in its
  saved-data or defaults wording, with no deletion. Another tab's Delete everything closes this
  tab's connection (`versionchange`), so it turns `off-outdated` and shows the saved-data wording
  (spec D331). A confirmation open when the visit stops saving closes, deleting nothing, and focus
  goes to `Done`; a deletion already running finishes.
- **Its counts** come from the session controller's rows (`state.keptRows`), the sessions the list
  shows: a session with no row is not counted, though Delete every session deletes it. The played
  notes count is the rows saying their played notes are kept; the played notes already kept that
  turning the switch off offers to delete are counted at the switch, from the device.
- **Space used** is the IndexedDB part of the browser's estimate (`usageDetails.indexedDB`, which
  leaves out the app's offline copy of its own files), in binary units (1 KB = 1024 bytes); a
  browser that gives no `usageDetails` gets "Couldn't be measured." **Protection** is
  `persisted()`; a refusal reads as not protected. Both are read when the sheet opens and again
  after each deletion that does not reload.
- **Its Presets section** (`YourDataPresets.vue`) lists the player presets the preset box lists,
  in its Your presets order (`playerPresetsInBoxOrder`, `preset-bar-model.ts`), from the same
  player presets composable the preset bar uses (`usePresetSheet` hands it on as `playerPresets`);
  a record the load could not read is neither counted nor listed. A row's `Delete` opens the
  preset's confirmation, and its deletion goes through `deletePreset` (`use-player-presets.ts`)
  exactly like Delete preset: the record is deleted first, then the preset leaves the list, and a
  selection that was it, or based on it, becomes Custom with no base, its values kept. The section
  is absent while saving is off. Delete everything removes the `presets` store with the whole
  database, an unreadable record included.
- **Its deletions**, one per confirmation (five: every session, all played notes, the played notes
  already kept, a preset, everything), go through the controller (`deleteEverySession`,
  `deleteEveryKeptPlayedNote`), the player presets (`deletePreset`) or the save policy
  (`deleteEverything`, then the page reloads). A refusal keeps the confirmation open with its
  error line, the confirming action trying again.

## The load before the first draw

`src/storage-bootstrap.ts`, beside `main.ts`, loads the saved data before the workspace is first
drawn. `main.ts` registers the service worker, then calls `loadSavedData(browserSavedDataLoad())`
and mounts the app with what it gives (`App.vue`'s `savedData` prop); until then the page shows
only its background, in the system's light or dark theme. The workspace is then drawn once, with
the loaded values, and no control changes value after it is drawn. Nothing is generated until the
player asks, as before. The workspace harness runs the same loader (see
[Saved data in the harness](testing.md#saved-data-in-the-harness)).

### What the load reads

`loadSavedData(dependencies)` opens the port, creates the visit's save policy over it, and reads,
in parallel, every record of `settings`, `instrument` and `controller`, and every entry of
`presets` and of `sessionSummaries` with its key (the keyed read). The player presets go through
the player preset codec (`decodePlayerPresets`, `records/preset-record.ts`), each record and each
field on its own: a record it cannot read at all is left in the store and not listed. The player
preset record holds its Seventh chords level (`chordFamilies`, by family id), which
`encodePresetRecord` writes at any level; a missing, unknown or invalid one loads Off, every other
field still loading. A refused or late read of `presets` is a failed read of the whole visit, like
one of the settings: the visit starts from the defaults and lists the built-in presets only. The settings go
through the settings codec (`decodeSettings`), each checked on its own: an unknown or no longer
valid value takes its setting's default, silently, and every other value is kept. My instrument's
record is decoded by its own codec (see [My instrument](#my-instrument)), and whether it loaded is
given to the settings codec, so a saved selection of my instrument holds only when my instrument
loaded and falls back to the default instrument otherwise. The saved preset selection is then
judged against the built-in presets and the player presets read (see
[The loaded preset selection](#the-loaded-preset-selection)). The summaries,
with their keys, and the controller's records are handed on raw, for the session list, the most
recent session and the remembered controller to decode.

Its dependencies are injected: `openPort`, `startupWait` (a promise that resolves when the wait
ends) and `mixDesign` (the audio mix's defaults and range, from the stylesheet's `--mix-*`
tokens). `browserSavedDataLoad()` gives the app's: the port over the browser's IndexedDB at
`APP_VERSION`, the browser's timer, and the loaded stylesheet.

### The outcomes

The load races the open, then the read, against the start-up wait (`STARTUP_WAIT_MS`, 2 s). It
never rejects for a storage failure; it rejects only for a defect, of the open (see
[Migrations](#migrations)) or of the read (an error that is not a `StorageError`).

| Case                                                               | Settings | Saving state     | Load outcome            |
| ------------------------------------------------------------------ | -------- | ---------------- | ----------------------- |
| A read within the wait (a first visit, nothing saved, included)    | Saved    | `on`             | `saved-data-read`       |
| A port that opened outdated, and read                              | Saved    | `off-outdated`   | `saved-data-read`       |
| A read refused (any `StorageError`), or an unavailable port        | Defaults | `off-unreadable` | `started-from-defaults` |
| A read still running when the wait ends                            | Defaults | `off-unreadable` | `started-from-defaults` |
| A port that opened outdated, whose read fails or outlasts the wait | Defaults | `off-outdated`   | `started-from-defaults` |
| A port that opens only after the wait                              | Defaults | `off-unreadable` | `started-from-defaults` |
| A port that opens outdated only after the wait                     | Defaults | `off-outdated`   | `started-from-defaults` |

When the read fails or the wait ends first, the load calls `stopSavingUnreadable()`, so a failed
read never overwrites what is kept; an outdated port's policy is already `off-outdated` and stays
so. A read that finishes after the wait is ignored for the visit. A port that opens after the
wait gets its policy then, and `stopSavingUnreadable()` at once. A port that turns outdated later
in the visit turns the policy `off-outdated` through `onOutdated`, whatever the outcome.

### What the load gives

`loadSavedData` resolves with a `SavedDataLoad`:

| Field                  | Holds                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `outcome`              | The load outcome, `LoadOutcome`: `'saved-data-read'` or `'started-from-defaults'`.                                                            |
| `settings`             | Every setting the workspace is first drawn with (`SavedSettings`): saved, or its default.                                                     |
| `myInstrument`         | My instrument (`MyInstrument`) when its record loaded; null otherwise, and when the visit started from the defaults.                          |
| `playerPresets`        | The player presets read (`Preset[]`, in key order); empty when the visit started from the defaults. An outdated tab lists the ones it read.   |
| `keptSessionSummaries` | The kept sessions' summaries as `StoredEntry` values, key and raw value, in key order; empty when the visit started from the defaults.        |
| `jamSettingsRecords`   | Jam's settings records (the `jam` group of the `settings` store), raw and undecoded; empty when the visit started from the defaults.          |
| `rememberedController` | The remembered controller's records, raw; empty when the visit started from the defaults.                                                     |
| `savePolicy`           | `Promise<SavePolicy>`: settled before the first draw when the port opened within the wait; otherwise once the port opens, saving already off. |

The load outcome is the one fact the saving state cannot carry: `off-outdated` comes both with the
saved data read and with the defaults on screen. The outdated-tab notice reads it for its wording.
The app reaches the load through `App.vue`'s `savedData` prop and, below it, the workspace
session's `savedData` (`composeWorkspaceSession` passes it on unchanged).

### Where the loaded values go

Each place gains its initial value; the saves come from the player's change handlers (see
[Saving the player's settings](#saving-the-players-settings)).

| Setting                                                                                       | Enters at                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The 14 controls, the figure levels, the Seventh chords level, the preset selection, the theme | The Idle generation session's first state (`initialSettings`); `App.vue` applies the theme from that state before the first draw. A visit started from the defaults starts at Off. |
| The player presets                                                                            | The Idle generation session's `presets` (the built-ins, then `initialSettings.playerPresets`), which the selection, its label and the restriction in force are judged against.     |
| My instrument                                                                                 | The Idle generation session's first state (`initialSettings.myInstrument`), from which `App.vue` sizes the staff and the screen reads its profile.                                 |
| The audio mix                                                                                 | The audio transport's `loadedMix`, read on its first use, its volumes checked against the design's range.                                                                          |
| The "During a session" options                                                                | The session controller's creation (`savedSessionOptions`), never through its actions; until its chunk has loaded, the controls show the loaded values.                             |
| The review's preferences                                                                      | The review host's first values (`WorkspaceShell` and `ScorePanel`'s `savedReviewPreferences`).                                                                                     |
| `Keep my played notes`                                                                        | Decoded, not used yet.                                                                                                                                                             |

The "During a session" options are six records in the `sessionOptions` group: `varySettings`,
`tensionAcrossPhrases` and `risingTempo`, then, from v3.2, session mode's `rhythmLockOn`,
`allowedRhythmChanges` (the kinds allowed, each once in `RHYTHM_CHANGE_KINDS` order) and
`allowedGroups` (Vary settings' six groups, each on or off). The v3.2 records are new keys of the
same shape at data version 1, with no upgrade step: a store written by v3.0 or v3.1 has none, and
each loads its default (the lock off, no change allowed, all six groups on); an older tab skips
them as keys it does not know. A stored Rhythm group loads as stored while the lock disables it.

The Seventh chords level of session mode is one record, `chordFamilies.seventh-chords`, of a
`chordFamilies` group (one record per chord family, in `CHORD_FAMILY_IDS` order), holding the
level's internal id (`off`, `sometimes`, `favored` or `stronglyFavored`, never the interface's
label). v3.3 adds it at the settings' data version 1, with no upgrade step and no change of the
database's data version, as v3.2 added its records: a store written before v3.3 has none, and the
level loads Off; an absent, damaged, newer or unknown record loads Off too, every other setting
still loading; an older tab skips it as a key it does not know. Jam's own level is not this
record.

A saved `Rising tempo` `On` loads even with no MIDI controller attached, which is the usual state
at load: the controller's flag holds the stored `On`, the option shows `Off` and disabled while it
is unavailable, and `On` again as soon as a controller attaches.

### The loaded preset selection

The settings codec decodes the preset selection, the 14 controls, the seven figure levels and the
Seventh chords level each on its own, so one of them can fall back to its default alone. Then the
values win (B7): a selected preset whose ten controls, seven levels or Seventh chords level differ
from the loaded ones, or whose restriction leaves out the loaded written key and collection, loads
as Custom based on it (a saved level of Often with Jazz selected loads as "Custom, based on
Jazz"); a
selected preset, or Custom's base, that no longer exists loads as Custom with no base. Loading
never moves a control, the key and the mode included. An unreadable selection falls back to
Neutral, judged by the same rule, so with Jazz's values it loads as Custom based on Neutral.
Silent, like every fallback of the load.

## Saving the player's settings

Each setting of the master spec's §4.2 table is saved when the player changes it, one record per
setting in the `settings` store, through the save policy. The saves come from the player's change
handlers only, never from a watcher on control values: a watcher would also save a setting
`Vary settings` changed during a session, the end-of-session restore and the rising tempo's reset,
none of which the player chose.

`src/storage/settings-saver.ts` builds the visit's saves over the policy the load hands over:
`createVisitSaves(savePolicy, appVersion)` gives `saveSettings(changes)`, which encodes one record
per changed setting and submits them as one batch (one transaction), and the session's `hold()`
and `release()`. Calls made before the policy promise settles wait in order; once it has, they
reach the policy at once, so the hold takes effect inside the Start click.
`composeWorkspaceSession` builds it once; `App.vue` provides `saveSettings` to the components
(`SAVE_SETTINGS`, `src/components/workspace/save-settings-injection.ts`).

| Setting                                                                            | Saved from                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The 14 controls, the figure levels, the Seventh chords level, the preset selection | The generation session's `setControl`, `setFigureLevel`, `setChordFamilyLevel`, `selectPreset` and `selectInstrumentProfile`: what each change changed (`chosenControlChanges`), so a preset choice that changes the level saves it with the selection. |
| The theme                                                                          | The generation session's `setTheme`, when the theme changed.                                                                                                                                                                                            |
| The audio mix                                                                      | `MixControls` (each on/off) and `MixVolumePanel` (each volume, on the slider's release: its `change` event, not each `input`).                                                                                                                          |
| The "During a session" options                                                     | `useSessionOptions`, once the session controller accepted the change.                                                                                                                                                                                   |
| The review's preferences                                                           | The review host's `setFormat`, `setBackingTrack` and `setPlayedNotesShown`.                                                                                                                                                                             |
| Jam's own settings                                                                 | Jam's settings change handlers at Jam's Idle (`createJamSettings`, `src/jam/jam-settings.ts`): one `jam.*` record per setting a change changed.                                                                                                         |

**The parts in the mix (v4.0).** The audio mix holds a switch and a volume for each of the four
accompaniment parts, eight records of the `mix` group beside the click's, the backing's and the
guides': `mix.thirdsOn`, `mix.thirdsVolume`, `mix.counterMelodyOn`, `mix.counterMelodyVolume`,
`mix.fillsOn`, `mix.fillsVolume`, `mix.drumsOn` and `mix.drumsVolume`, each at data version 1,
added with no step and no change of the database's data version, as v3.2's guide records were. A
store saved by v3.4 has none of them, so the codec's tolerant read loads each part off at its
first-load level (`--mix-{thirds,counter-melody,fills,drums}-volume-default`, read with the rest of
the mix design), every other setting as saved; a value that cannot be read falls back the same
way. They are saved through `saveSettings` like the mix's other records; the screen's switches
and sliders that call it arrive with the parts' mix controls.

A visit that saves nothing (an outdated tab, a visit whose read failed) writes no level, as it
writes no other setting, and Delete everything removes the record with the database, so the next
visit starts at Off.

The values saved are the player's choices: a chosen `Sixteenth` below `bp-tablet-landscape` is
saved as `Sixteenth`, though phrases are generated with `Eighth` there. The tempo a Rising-tempo
session reached is never saved.

### Jam's settings: the `jam` group

Jam's own settings (master spec C5.16, C10.2) are ten records of a `jam` group in the same
`settings` store, beside session mode's: `jam.tempo`, `jam.tonalCenter`, `jam.collection`,
`jam.harmonicMotion`, `jam.tension`, `jam.embellishments` (one figure level for all seven),
`jam.drift`, `jam.rhythmLockOn`, `jam.allowedRhythmChanges` and `jam.seventh-chords`. They are new
records of the same kind, at the settings' data version 1, with no upgrade step and no change of
the database's data version.

`jam.seventh-chords` is Jam's own Seventh chords level, added in v3.3 and named by its chord
family's capability name, never by a label; its value is the level's internal id (`off`,
`sometimes`, `favored` or `stronglyFavored`). It comes like the others: no upgrade step and no
change of data version. A store written before it has none and the level loads Off, as an absent,
damaged, newer or unknown value does, every other Jam setting still loading. It is Jam's alone:
Jam's code never reads or writes session mode's `chordFamilies.seventh-chords`, and session mode's
decoding skips `jam.seventh-chords` as it skips the rest of the group. `src/storage/records/settings-record.ts` lists their keys (`JAM_SETTING_KEYS`) and the
saver writes their values as given; session mode's decoding (`decodeSettings`) skips them, and an
older app's skips them too, as records naming no setting it knows.

The load hands them on undecoded (`jamSettingRecords`, then `SavedDataLoad.jamSettingsRecords`),
as it hands the kept sessions' summaries, so the first load decodes nothing of Jam's. Jam's code,
loaded on demand, decodes them the first time Jam mode shows in the visit
(`useJamSettings`, `src/workspace/jam-host/use-jam-settings.ts`, calling
`createJamSettings`): each on its own, a missing, damaged, newer or invalid record giving that
setting its first value. The key, the mode and the tempo then start from session mode's current
values (the tempo kept inside 60 to 180 BPM) and are saved at once, so a later visit finds the
same ones. A visit that saves nothing keeps them in memory; Delete everything removes them with
the database.

The session controller calls `hold()` when it accepts a Start and `release()` in the teardown
every end and every undone start runs, so a theme or mix change made during a session is written
when it ends (see [The session hold](#the-session-hold)).

## The session's save

A session that ends with a review (phrase 1 sounded) is saved once, as its review opens, and every
older kept session that is not pinned is deleted in the same save. A session ended in its count-in
and a start undone part-way save, read and delete nothing.

`src/components/workspace/workspace-session-save.ts`, beside the session's ends, builds it:
`saveEndedSession(saves, page, history, saving)` loads the kept-session codec on demand (a lazy
chunk: the first draw never needs it) and hands the visit's saves a `SessionChanges` function with
the page-leaving signal (the watch `page.watch()` it took as it started, see
[A session cut short by the page going away](#a-session-cut-short-by-the-page-going-away)). The end calls it
without waiting (`workspace-session-ends.ts`), so a slow or refused save never delays the end or
the review. It runs in this order:

1. The settings flush: `release()`, a transaction of its own for the settings changed during the
   session, none when nothing changed.
2. The keyed read of `sessionSummaries`, at the save rather than from the load, so a session
   another tab saved meanwhile is counted. A refused read gives no summaries: nothing is deleted,
   and the new session is still saved.
3. One batch (`keptSessionChanges`), one transaction, all or none: first the deletion of the
   summary, body and played notes of every readable kept session that is not pinned, then the new
   session's summary and body under its new key, and its played notes only when they are kept:
   `Keep my played notes` on at the session's end and the session holding a played note in a
   phrase or, in a fresh Jam, a raw doodle note (`endedSessionSave`, which also mints the key
   once). Every kept session whose summary is
   damaged (the codec reads it as `unreadable`) is deleted in the same batch, pinned or not, and
   once the batch is saved `saveEndedSession` resolves how many it deleted (`damagedDeleted`),
   which the end and the retry tell (`tellDamagedDeleted`; see
   [Damaged kept sessions](#damaged-kept-sessions)). A summary a newer app wrote is never damaged:
   it is left in place with its records. The deletions come first, so a kept session under the
   very same key is replaced, never deleted after the write.

The policy's `saveSession(changes, pageGoingAway)` runs steps 2 and 3, once no session holds the saves and the
release's flush has been applied; session saves run one after the other. If a new session starts
before the save has read, it waits for that session's end, then reads again. It resolves a
`SessionSaveOutcome` to its caller, apart from the failure listener (`saveEndedSession` adds
`damagedDeleted` to a saved one):

| Outcome                       | When                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `{ status: 'saved' }`         | The batch was applied. It ends a run of refusals, as any successful save does.           |
| `{ status: 'refused', kind }` | The port refused the batch, `quota` or `other`: nothing was written or deleted.          |
| `{ status: 'saving-off' }`    | Saving is off for the visit, or the batch was refused as `outdated`, which turns it off. |
| `{ status: 'abandoned' }`     | Its page-leaving watch was set before the read or the batch: nothing more was done.      |

Only a `quota` refusal of the session's save is also told to the failure listener, so the notice
row raises Storage full; an `other` refusal is the caller's alone and raises no notice (Save
failed is for saves other than the session's own), and it leaves the run of refusals as it was.
While saving is off (an outdated tab, or a visit started from the defaults), the session's save
reads, writes and deletes nothing, and every kept session stays.

### A session cut short by the page going away

A session cut short by reloading or closing the page is lost, never saved, and the kept sessions
stay exactly as they were (master spec §5.1, spec D309). The page-leaving port
(`PageLeaving` in `src/session/session-browser-ports.ts`, its adapter
`createBrowserPageLeaving` in `src/components/workspace/browser-page-visibility.ts`) listens from
the load for the window's `pagehide`, which marks the page as going away, and `pageshow`: one
with `persisted` true (the back-forward cache bringing the page back) clears the mark, and one
without it (the first load) changes nothing (spec D328). The mark is never read directly: each
save takes its own watch, `page.watch()`, as it starts, before the codec loads (the retry of a
refused save as the retry starts). The watch reads set at once if the page is going away then, or
else once a `pagehide` fires after it, and once set it stays set, even after the page comes back,
so a save the page's leaving reached, at its start or while it runs, is abandoned for good and
never resumed. `src/storage/` reads no browser event: the watch reaches the policy with the
session's own save, as `saveSession`'s `pageGoingAway` argument (through
`SessionSaveHold.saveSession`), never through the policy's construction.

The save checks its watch after loading the codec, and the policy before each of its transactions
(the keyed read, the batch). Once it is set the save stops there and resolves `abandoned`: nothing more
is read or written, the failure listener hears nothing, and the end holds the session in memory
as not saved (the keep line reads "Not saved on this device: export it to keep it."); no row is
added to the session list. The settings flush at the end is unchanged.

- **A reload or close of a visible page** fires `pagehide`, then `visibilitychange` to hidden in
  the same task; the hidden page ends the session, and its save never starts its first
  transaction.
- **A page already hidden** (a tab switch ended the session, then the tab closed): a save still
  running stops at its next step.
- **A page the back-forward cache brings back**: the session the `pagehide` cut short stays not
  saved for good (its save is never resumed or retried, and its review keeps reading not saved),
  and the later sessions of that page are saved as any session is, deleting the older kept
  sessions that are not pinned. A save that a later `pagehide` reaches is abandoned in turn.
- **A tab or app switch** never fires `pagehide`: it still ends the session, opens its review and
  saves it.

### A Jam session's save

A Jam session is saved through the same save, at its end, as any session with a review; a Jam
ended before phrase 1 saves nothing. `endedSessionSave(history, keep, presets, jam)` takes the
reviewed session's Jam part (`ReviewedJamPart`, `session-jam-part.ts`) and gives its
`EndedSessionSave` a `jam` (`KeptJamSave`, from `keptJamSave`): the quantized doodle with its
capture tempo, and its fresh moments (`keptFreshJam`: the count-in's first beat, the doodle's
first barline and the raw doodle notes, on the audio clock). `keptSessionChanges` hands the codec
these Jam facts with the decline from the held facts (`HeldSessionFacts.suggestionDeclined`, false
at the end), so the session-wide record holds `isJam` and `suggestionDeclined`, and the body the
doodle and the played-notes clock, whatever `Keep my played notes` says; the raw doodle notes go
into the played-notes record only when the played notes are kept. Raw doodle notes are played
notes: a Jam in which only the doodle was played keeps them under the opt-in, at its end or when
the switch is turned on in its review (`keepSessionPlayedNotes(saves, key, history, fresh)`), and
`Delete played notes` then shows for it. A retry of a refused save rebuilds the Jam facts from the
held session's Jam part, with its decline as held then.

## Changes after the session's save

Every change the player makes to a kept session after its own save is one batch through the save
policy (`src/components/workspace/kept-session-changes.ts`, its runner in
`src/storage/save-policy-kept-changes.ts`): keeping or deleting one session's played notes and
deleting every kept played note here; a favorite, a pin or an unpin, the comment and
`Delete session` through the same `keptSummaryChanges`. The plain `save(changes)`,
which reads nothing, is never used for them.

- **In line with the session saves.** `policy.changeKept(changes, refusal)` runs in the same line
  as `saveSession`, so a change made while the session's own save runs applies after it, to what
  it saved. It waits, as that save does, until no session holds the saves and the release's flush
  has been applied; a session started while it read makes it read again after that session.
- **Read at the change.** `changes` is a `KeptChanges` function: given a `KeptRecordsReader`
  (`read`, `readKeyed`, `readKeys` over the port), it reads what it rewrites now and returns the
  batch, only the player's change applied to what was read, so a fact another tab stored since the
  load stays (a session pinned there stays pinned). The read and the batch are separate
  transactions, the narrow window the session's own save accepts too. A session-wide record that
  is no longer stored, or cannot be read, gives an empty batch: nothing is written or recreated,
  and the change resolves `unchanged`.
- **Named by its key.** A session is named by the key its own save minted (`ReviewedSession.key`),
  or the one it was read by; never by a key rebuilt from its facts.
- **Encoded again.** `rewriteKeptSummary(stored, edit, appVersion)` rewrites a stored session-wide
  record with only `edit` applied (`playedNotesKept`, `pinned`, `favoritesCount`, `comment`,
  and a Jam's `suggestionDeclined`), the
  app version that recorded the session kept; `encodeKeptPlayedNotes(history, appVersion)` gives
  the very played-notes record the session's save writes when they are kept.
- **What each change writes.** Keeping a session's played notes writes its `playedNotes` record and
  its summary saying so; deleting them deletes the record and rewrites the summary; both in one
  batch, so the two never disagree. A Jam session's raw doodle notes are in its played-notes record, so
  keeping or deleting its played notes keeps or deletes them too; its body, with its quantized
  doodle and its clock, stays. A Jam session's `Keep mine` (`changeKeptDecline`, from the
  controller's `declineSuggestion`) rewrites its summary with `suggestionDeclined` true and nothing
  else; refused, it holds in memory for the visit, and while saving is off nothing is written. Deleting every kept played note reads the keys of every
  `playedNotes` record and every summary with its key, then deletes every played-notes record (an
  unreadable session's included) and rewrites every readable summary that said they were kept; an
  unreadable summary and its body are left as they are.
- **Its outcome** resolves to the caller (`KeptChangeOutcome`): `saved`, `unchanged`,
  `refused` with its kind, or `saving-off` (saving off for the visit, or a refusal as `outdated`,
  which turns it off); a refused read applies nothing and resolves `refused` too. Under `notice`
  a refusal is also told to the failure listener, so the notice row tells it once the player is
  back at Idle (keeping a session's played notes, the change holding in memory); under `caller`
  it is the caller's alone (a deletion, whose sheet tells it and stays open).
- **A read alone.** `policy.readKept(read, refusal)` reads on the same terms and in the same line:
  whether played notes are kept with any session, which decides whether turning
  `Keep my played notes` off opens its confirmation, is the count of `playedNotes` keys read at the
  switch, whichever tab kept them.
- **While saving is off**, nothing is read, written or deleted: a change holds for the visit only.

The session controller's side (`workspace-kept-played-notes.ts`) holds `Keep my played notes`
(`state.keepPlayedNotes`, from the saved setting) and `state.savingOff`, which follows the
policy's state, so the deletions a Review offers leave the moment the tab turns outdated.
Turned on, the setting keeps the played notes of the most recent session when they are still in
memory and the session is kept (`ReviewedSession.playedNotesKept` turns true in memory at once).
Turned off, it resolves the deletion to confirm when played notes are kept with some session.
A deletion resolves `deleted` (also when nothing was left to delete), `refused` or `saving-off`;
once deleted, a held session that kept its played notes loses them from memory too, the Review
and the most recent session drawing the very same new history. A session whose own save failed is
never changed through this path.

### The Review's other changes

The Review's favorites, pin, comment and `Delete session` are built in
`src/components/workspace/kept-session-review-changes.ts` and held by the controller's side
`workspace-kept-session-edits.ts`. Each applies at once in memory (`ReviewedSession.pinned`,
`favorites`, `comment`, and `keeping` following the pin unless the session is not saved), then is
saved when made:

- **A favorite mark** reads the summary and the body; `rewriteKeptBodyFavorite(stored,
phraseNumber, favorite, appVersion)` rewrites the body with that one mark, every other field as
  read, and gives the favorites count the body then holds, which the summary is rewritten with
  (pinned too when marking). Removing the last favorite leaves the pin as it is.
- **A pin, an unpin and the comment** rewrite the summary only (the comment trimmed, at most 500
  characters; an unchanged one saves nothing).
- **`Delete session`** deletes the summary, the body and the played notes in one batch, when the
  summary is stored and readable; its refusal is the caller's (its sheet tells it). A session held
  in memory only because its save failed is deleted from memory alone. It is never offered while
  saving is off.
- **The retry.** In a session whose own save was refused, the next favorite, pin, unpin or comment
  runs that save again (`saveEndedSession` with the held facts: pinned, favorites, comment), under
  the same key, the unpinned sessions to delete read at the retry; once saved, `keeping` takes
  `pinned` or `not-pinned`. A failed retry changes nothing shown. A change made while a retry runs
  waits for it, then goes through the change path.
- **Persistent storage.** A favorite marked and a pin each ask the policy's `requestProtection()`,
  which asks the browser at most once per visit (see [Persistent storage](#persistent-storage)).

In the Review (`use-review-played-notes.ts`, the review area's side in `use-review-area.ts`, loaded
on demand with the Review's code), `Keep my played notes` and
`Delete played notes` sit in `review-view` after `Played notes`. Turning the switch saves the
`keepPlayedNotes` setting through the visit's saves, then hands it to the controller; a deletion
the controller asks for, or `Delete played notes`, opens the shared confirmation sheet
(`ConfirmationSheet.vue`, its words in `review-confirmation-copy.ts`), which a refused deletion
keeps open with its error and which closes, deleting nothing, when saving turns off. A deletion
under way when the player closes its sheet finishes all the same (ux D316).

## The most recent session

The session controller holds the most recent session in `state.mostRecent`, a slot the next Start
does not clear (Start still hides the Review, `state.review = null`): within a visit, the last
session that ended with a review, saved or held in memory only; after a reload, the readable kept
session with the latest start. A session ended in its count-in leaves it as it was, so
`review-link` returns to it; only the next session that ends with a review replaces it.

- **At the end** (`workspace-session-ends.ts`), the Review opens over the session's history
  (`session-review-state.ts`), and the same session, its instrument named from phrase 1's own
  intent, never by id, becomes the most recent one. How it is kept starts as `not-pinned`, or
  `not-saved` at once while saving is off. Saving off is read from the load outcome and the
  policy's state (`keptSessionsOf` in `workspace-kept-sessions-seam.ts`), never by waiting on the
  save's promise, which a port that opens late or never does not settle. When the save resolves,
  `saved` keeps `not-pinned`, and `refused` or `saving-off` turns both the most recent session and
  its Review to `not-saved`.
- **After a reload**, the controller decodes the summaries the load read (`mostRecentKept` in
  `workspace-kept-session-read.ts`, in the controller's own chunk) and keeps the key of the
  readable one with the greatest start; a summary a newer version wrote, or one that does not
  decode, is passed over. `Review last session` then reads that session by its key
  (`readKeptSession`), `readingMostRecent` showing the read under way (`review-link` takes
  `is-loading` and `disabled`). The kept-session codec, loaded on demand, decodes it into the
  session the Review draws: its phrases and start, the summary's instrument name, its tempo reached
  and whether it is pinned. Once read it is held in memory, so showing it again reads nothing. A
  refused read, records all absent, records a newer version wrote, or a session started meanwhile
  show nothing; a read that does not give the session also marks its row as failed to open
  (below). Records the codec reads as `unreadable` are damaged: the session is deleted while the
  visit saves, and the list shows in its place ([Damaged kept sessions](#damaged-kept-sessions)).
- **The keep line** (`ReviewPanel.vue`): "Pinned: kept until you unpin or delete it.", "Not
  pinned: deleted when your next session is saved." or "Not saved on this device: export it to keep
  it."; below `bp-tablet-landscape` (the workspace staff's split layout) only the last. The title is
  "Last session" for the most recent session and the session date otherwise; the summary starts
  with the session date (`session-date.ts`) when the title does not hold it.

## The kept sessions' rows and their openings

The session controller reaches every kept session, not only those it holds in memory
(`module_kept_session_reach`).

- **The rows** (`use-kept-sessions.ts`, built by the controller in its own chunk) come from the
  summaries the load read (`KeptSessionsSeam.summaries`), newest first, and are never read from the
  device again. A summary this version reads gives a `current` row with its facts; one a newer
  version wrote gives a `newer` row holding what `readNewerKeptSummary`
  (`kept-session-summary.ts`) can read of it, field by field, and cannot be opened, pinned or
  deleted; one that cannot be read gives no row. The controller exposes them as
  `state.keptRows`. A row's facts include whether it is a Jam session (`isJam`, read from a newer
  record too): its detail line then begins with "Jam" and has no preset part
  (`session-row-text.ts`), though the record keeps its preset label (spec D460). A newer row whose
  Jam mark cannot be read has no detail line; a session kept before v3.2 is never a Jam session.
- **A kept Jam session read back** (`readKeptReviewedSession`, `workspace-kept-session-read.ts`)
  gives the reviewed session a Jam part (`ReviewedJamPart`) of the shape a just-ended Jam's has,
  every time on its phrases' clock (phrase 1 at 0): the quantized doodle with its capture tempo,
  its first barline and its end barline (its measures at its capture tempo), its count-in's first
  beat, its raw doodle notes when its played notes are kept (none otherwise), its decline as
  stored, and no suggestion and no controls taken from the doodle, which the records do not hold
  (`suggestion` and `doodleControls` null): Jam's code works the suggestion out again from the
  doodle. A Jam on a kept doodle, whose body holds no clock, is not written yet (chunk 24) and its
  read throws. The review's summary reads the Jam mark from the reviewed session
  (`use-review-area.ts`'s `isJam`, `ReviewPanel.vue`): "Jam" first after the date, no preset part.
- **Your data** counts Jam sessions with the others, in the same words. When one of the sessions
  whose played notes are kept is a Jam session (by the rows), its `Delete all played notes` and
  `Played notes already kept` confirmations end their first paragraph with "Doodles stay as the
  app wrote them." (`confirmationCopy`'s `jamKeepsPlayedNotes`).
- **Kept current.** The session's own save and its retry reach the visit's saves through
  `rows.savingThrough(saves, held)`, which keeps the batch the policy built: once it resolves
  `saved`, the rows of the session-wide records it deleted leave and the saved session's row is
  added with the facts held in memory then (a pin or a comment made while it ran). A refused save,
  or one made while saving is off, changes no row. A pin, a favorite mark, the comment and the
  played-notes changes edit their row at once, as they change the session held in memory, and the
  row stays so for the visit when the device refuses them; a deletion removes its row once the
  device has made it.
- **Opening by key** (`workspace-kept-session-opening.ts`): `openSession(key)` shows a session
  held in memory at once, else reads it by its key (`readKeptReviewedSession`), `openingKey`
  naming it meanwhile; the latest opening wins, and `closeReview()` cancels a pending one (its read
  then resolves `superseded` and shows nothing). A read that does not give the session resolves
  `failed` and marks the row `failedToOpen` until the session next opens. Once read, the session is
  the Review's, with its row's pin and comment, and the most recent session too when its key is
  that one's.
- **Pin, unpin and Delete session from a row** of a session not held in memory go through the
  change path keyed by the row (`changeKeptPinned`, `deleteKeptSession` in
  `kept-session-review-changes.ts`), which reads the session-wide record only, never the body.
  Deleting the most recent session leaves none for the visit.
- **Delete every session** (`deleteEverySession()`, `workspace-kept-sessions-deletion.ts`), from
  Your data, is one change with refusal `caller`: `deleteEverySessionChanges` reads only the keys
  of `sessionSummaries`, `sessionBodies` and `playedNotes` and deletes every key found, so a
  session with no row goes too, with no filter on the version that wrote it (spec D333). Once it
  resolves `saved`, or `unchanged` when no key was found (spec D332), every session held in memory
  goes, the most recent one included, and every row leaves through `rows.removed(keys)`; a showing
  Review gives way to the list, and an opening still pending is cancelled (`cancelOpening`), so
  the session it reads never shows. A refusal changes nothing. It throws during a session and
  while saving is off.

## Damaged kept sessions

A kept session is damaged when the kept-session codec reads it as `unreadable`: at load and at the
session's save from its summary alone; at an opening from all its records (any of them
unreadable, refused in content, missing, or disagreeing with another). A summary a newer version
wrote is never damaged, and neither is a read the device refuses or a session whose records are
all absent. While the visit saves, a damaged session is deleted, its summary, body and played
notes in one batch, pinned or not; while saving is off nothing is deleted (an outdated tab keeps
the failed-to-open path at an opening).

- **At load** (`createDamagedSessionDeletions` in `workspace-damaged-session-deletions.ts`, run
  once the session controller is built, so in the controller's chunk, never the entry chunk): only
  when a summary the load read is damaged (`damagedSummaryKeys`), so a visit with nothing damaged
  opens no transaction for it. One change through the kept-change line, `changeKept(changes,
'caller')`, never `save()`: `damagedSessionsCleanUp()` (`workspace-kept-session-read.ts`)
  re-reads `sessionSummaries` at the change and deletes every session damaged then, one damaged
  since the load included; with none, the batch is empty and nothing is told. Queued like every
  kept change, it runs after the session saves asked for before it and waits for a running
  session's end. The rows leave with it, and when the most recent session was one of them while
  still a kept session not read into memory, the readable kept session that started last among the
  summaries the re-read found becomes the most recent at once (`mostRecentKept`), or none (spec
  D334); one held in memory stays.
- **At the session's save**, in its own batch (above).
- **At an opening** (`Review last session`, a list row): `readKeptReviewedSession` gives a
  `KeptSessionRead`, `read` with the session, `damaged`, or `not-read`. A damaged one is deleted
  through the same line (`damagedSessionChanges`, which reads the session's records again at the
  change and deletes them only while they still read as damaged); the opening stays under way
  (`readingMostRecent`, `openingKey`) until the batch settles, then resolves `damaged`: its row
  leaves, `Review last session` shows the list, and when it was the most recent session the
  readable kept session that started last among the rows becomes the most recent (spec D327).
  A deletion that resolves `unchanged` or `saving-off` takes the failed-to-open path instead.
- **A refused deletion** changes nothing stored: the sessions it named still leave the rows for
  the visit, counted nowhere, an opening lands as after the deletion, and the next load tries
  again.
- **The reports.** Each committed deletion is told with how many sessions it deleted
  (`{ status: 'deleted', count }`), each refused one with its kind and how many it named
  (`{ status: 'refused', kind, count }`); a refused session save tells none, its keep line telling
  it. They go through a `DamagedSessionReports` channel, built by `createDamagedSessionReports()`
  (`workspace-kept-sessions-seam.ts`) in `composeWorkspaceSession` before the controller's chunk
  loads, handed to `keptSessionsOf` (the seam's `reports`) and exposed on `WorkspaceSession` as
  `damagedSessionReports`. The refusals never reach the save policy's failure listener.

The `controller` store holds at most one record, under the key `remembered`
(`src/storage/records/controller-record.ts`): the record envelope (data version 1) and the input
port's `id`, `name` and `manufacturer`. The `id` is the one identity matched at load, the one a
device that comes back within a page is recognised by; the name and the manufacturer are for
display only, since two identical devices share them.

- **Read.** The load hands the store's records on raw (`rememberedController`);
  `composeWorkspaceSession` decodes them with `decodeRememberedController`, tolerantly: a record
  this version cannot read, or one a newer version wrote, gives no remembered controller. The
  workspace session hands it to the shell as `rememberedController`, with its saves.
- **At load** (`useControllerConnection`, at the shell's setup), the MIDI controller's `reselect`
  makes it the remembered controller; only when the permission query reads `granted` is MIDI
  access requested, one request that cannot prompt. The input whose `id` equals the record's is
  selected at once, or stays `away` until it appears and is then attached as a device that comes
  back within a page. With nothing remembered, no permission is read and nothing is requested.
- **Saved** when it changes: the MIDI controller reports the remembered controller in every change
  (the one loaded, then the last device that counted as connected, none after `Disconnect`), and
  the shell's side writes the record (`rememberController`) or deletes it (`forgetController`)
  through the visit's saves, so through the save policy. An unplug, or the same device
  reattaching, saves nothing; deleting my instrument leaves it; Delete everything removes it with
  the database.
- **A visit that saves nothing** (an outdated tab, a visit started from the defaults): the policy
  skips the write and the delete, so a controller connected there is not remembered and its
  `Disconnect` forgets it for that visit only; the next load that reads the saved data reselects
  the controller remembered before (spec D318).

## My instrument

The `instrument` store holds at most one record, under the key `my-instrument`
(`src/storage/records/my-instrument-record.ts`): the record envelope (data version 1) and what my
instrument is built from, never what is derived from it: the id `my-instrument`, the template, the
display name, the clef, the written range (`minMidi`, `maxMidi`), the transposition (`octaves`,
`semitones`, `direction`) and the input kind, `midi-controller`. The concert range, the interval
and the generator-facing profile are derived again at each load.

- **Read whole or not at all.** `decodeMyInstrument` builds my instrument with `makeMyInstrument`
  from the first current record whose fields read; a record of another shape, one whose id or
  input kind is not the one there is, one a newer version wrote, and one `makeMyInstrument`
  refuses all load as absent, with no error, no notice and nothing repaired. Then a saved selection
  of `my-instrument` falls back to the default instrument.
- **Loaded on demand.** The codec's shape check and encoder are small and in the entry chunk, for
  the visit's saves; `makeMyInstrument`, with the interval table, is imported by the decoder only
  when a record reads, within the start-up wait, so a load without my instrument never fetches it.
- **Where it goes.** The Idle generation session holds it (`state.myInstrument`): every Idle
  intent and the rhythm prewarm carry its profile as data while the controls name it, the
  instrument control shows it as a fourth segment labelled with its name, the connection sheet's
  check reads its profile and draws its note in its clef, and each phrase of it is written in its
  clef (`instrumentClefOf`). `App.vue` sizes the staff's shared system positions from its written
  range in its clef.
- **Saved** by the player, from the My instrument sheet or the connection sheet's `Use for my
instrument`. A save that erases nothing (creating my instrument, a change of its name or clef,
  or a change of its range or transposition while it has no kept session) is the plain write:
  `saveMyInstrument` writes the record whole (`src/storage/my-instrument-saves.ts`, part of the
  visit's saves), one batch through the save policy, so held during a session, refused in an
  outdated tab and skipped in a visit that saves nothing; my instrument still applies for the
  visit, and the notice row tells a refusal.
- **Deleted, or changed with its kept sessions, in one batch** (spec D326). `deleteMyInstrument`,
  whatever the number of its kept sessions, and `saveMyInstrumentErasing`, for a change of its
  range or transposition while it has kept sessions, are each one change through the policy's
  kept-change line (`changeKept(…, 'caller')`): the record's delete or whole write and the deletes
  of each counted session's summary, body and played notes, all or none, by the keys the warning
  or confirmation counted (`keptSessionsDeletes` beside `deleteKeptSession` in
  `src/components/workspace/kept-session-review-changes.ts`). It runs after every session save
  asked for before it, so the session that just ended is saved first and erased by the key its save
  minted. Its outcome reaches the caller alone, never the notice row. The session controller
  counts the sessions (`myInstrumentSessions`, `src/components/workspace/workspace-my-instrument-sessions.ts`):
  the list's rows naming `my-instrument`, and the session that just ended when played with it; a
  session held in memory only because its own save failed is counted, named by no delete, and only
  leaves memory (spec D338). While saving is off no held session is counted (it keeps its Review),
  so a visit started from the defaults counts none; an outdated tab counts the rows it read and
  withholds both changes (`withheld`): the My instrument sheet shows its reload line, its steppers
  disabled and no Delete, and the check offers no `Use this for my instrument` that would erase.
- **Waited for by the sheet and the check.** The sheet's host (`use-my-instrument-sheet.ts`) and
  the connection sheet hand the counted sessions to the batch and wait for its outcome: the erase
  warning (`Save and erase`), the delete confirmation and the check's `Use and erase` stay open,
  loading, while it runs, keep their error line on a refusal, and return to the form (or the check
  result) on saving off, the range and the transposition back to their saved values
  (`use-my-instrument-confirmations.ts`).
- **In memory, only once saved.** The Idle session's actions (`saveMyInstrument`,
  `saveAndSelectMyInstrument`, `deleteMyInstrument`, given the counted sessions) change nothing
  before the batch is saved: then the counted sessions leave memory (their rows, a Review of one,
  which the list replaces when it showed, and the most recent session when it is one), my
  instrument changes or goes, and the phrase is replaced as on a switch. A refusal, or saving off
  with sessions to erase, changes nothing; with no session to erase, a deletion while saving is off
  applies for the visit only. When the selected my instrument is deleted, its template's selection
  is saved after the batch: a reload, or a refused selection save, in between loads the default
  instrument, which is accepted (spec D337). The check's `saveAndSelectMyInstrument` saves the same
  way and also selects a my instrument that exists but is not selected, once its record is written.
  Each write also calls the policy's `requestProtection()` (a batch's once it is saved), which asks
  the browser at most once per visit. A save that changes nothing writes nothing. Delete everything
  removes the record with the database.

## The notices

The notice row at the top of the workspace (`AppNoticeRow.vue`) shows one notice at a time, chosen
by `useAppNotices` (`src/components/workspace/use-app-notices.ts`) from three things the load
gives `WorkspaceShell` (`App.vue`'s `savedData`): the load outcome, and the save policy's saving
state and failure report; and from the reports of the deletions of damaged kept sessions
(`damagedSessionReports`, which `App.vue` passes to the shell as an optional prop, as it passes
the remembered controller's store, and the shell hands to `useAppNotices` as `damagedSessions`).
The copy and the rules are the saved-data flow's (Notices).

| Saving state     | Notice                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `off-outdated`   | Outdated tab: the saved-data wording when the load outcome is `saved-data-read`, the defaults wording when it is `started-from-defaults`.                                                         |
| `off-unreadable` | Unusable data.                                                                                                                                                                                    |
| `on`             | The save-problem notice once a save failed: Storage full for `quota`, Save failed for `other`, switched in place to the latest one reported; or the apology for damaged sessions deleted (below). |

Before a late-opening port hands its policy over, a visit started from the defaults shows Unusable
data. The port's outdated report carries no cause, so after another tab's Delete everything the
outdated notice shows the newer version's wording, the design's fallback (spec D300). `Dismiss`
removes the save-problem notice until a report that starts a new run. While a session runs the row
keeps the notice it showed at Start, its buttons disabled; what arose meanwhile shows when the
session ends. `Your data` opens the Your data sheet (see [The Your data sheet](#the-your-data-sheet)).

A committed deletion of damaged kept sessions ([Damaged kept sessions](#damaged-kept-sessions))
shows the apology, Damaged sessions deleted, with how many went ("Sorry: a kept session was
damaged…", or "{n} kept sessions"), `Dismiss` only; while it shows, a further one adds its count
in place, and after `Dismiss` the next one counts alone. A refused one shows the save-problem
notice instead, in its Damaged session not deleted wording (Storage full for `quota`), at every
refusal, even after `Dismiss`: both come from the deletion's report, never the failure listener.
The apology and the save-problem notice replace each other in place, the latest shown; Outdated
tab and Unusable data replace both, and an apology for a deletion that commits once the tab is
outdated is not shown.

## The start-up wait (M2)

The start-up wait is `STARTUP_WAIT_MS`, 2 s, the design's proposal: at most 2 s, and well above the
slowest read measured. `npm run measure:startup-read` times the load (`loadMs`, from its start to
the settings decoded) on the workspace harness in Chromium, over a database seeded with the
settings and 0, 10, 100 and 500 kept sessions, each a session-wide record with a 500-character
comment and a body of about 100 kB (the load never reads bodies), cold (the first load after the
browser starts on its profile) and warm (five reloads).

Measured on 2026-10-14 on an AMD Ryzen 5 PRO 8640HS laptop (12 threads, no virtual machine),
headless Chromium through Playwright, two runs; the slower figure of the two, in milliseconds:

| Kept sessions | Cold | Warm, slowest of five |
| ------------- | ---- | --------------------- |
| 0             | 8.0  | 3.7                   |
| 10            | 15.4 | 3.1                   |
| 100           | 8.5  | 4.4                   |
| 500           | 23.0 | 13.9                  |

The slowest read, 23 ms, is about a hundredth of the wait, so 2 s stays: it is the design's
ceiling, and well above every read measured. "Cold" is the first load after the browser starts on
its profile; the operating system's file cache may still hold the database. Hand check H2 repeats
the measurement on the reference machine, and the tablet if at hand
([`HARDWARE-CHECKLIST.md`](../HARDWARE-CHECKLIST.md#h2-start-up-wait-chunk-7-about-10-min)).

## The upgrade to data version 2 (M3)

`npm run measure:kept-session-upgrade` times v3.1's first open of a database at data version 1
holding v3.0's kept sessions, the upgrade included, as the start-up read sees it (`loadMs` on the
workspace harness in Chromium, the same load M2 times). Each database holds 10, 100 or 500
v3.0-shaped kept sessions, all pinned, each a session-wide record with a 500-character comment and
a readable body of real phrases cycled to about 100 kB (15 phrases), as M2's bodies; the cold
figure is the first load after the browser starts on the profile, the one that upgrades, then
three warm reloads.

Measured on 2026-10-19 on the AMD Ryzen 5 PRO 8640HS laptop (12 threads, no virtual machine),
headless Chromium through Playwright, load average about 2 to 3 with no other test running; two
runs, in milliseconds:

| Kept sessions | Upgrade load (cold) | Warm, slowest |
| ------------- | ------------------- | ------------- |
| 10            | 38.8 / 45.7         | 3.3 / 3.0     |
| 100           | 170.0 / 181.9       | 14.6 / 15.9   |
| 500           | 726.9 / 750.3       | 12.6 / 13.3   |

The upgrade fits inside the 2 s start-up wait at every count, at most about 38 % of it with 500
sessions. It grows with the phrases kept: with bodies of about 650 kB (97 phrases, a session of
about 13 minutes at 120 BPM) the same run measured 901.5 ms for 100 sessions, and 500 sessions
passed the wait (that visit starts from the defaults; the upgrade still completes, and the next
visit reads normally). The owner repeats the deciding runs on the reference machine.

## The upgrade to data version 3 and the start-up read with player presets (M3)

Chunk 16 runs both measurements again, on v3.1 with the player presets and the levels:

- `npm run measure:kept-session-upgrade` now seeds the data version 1 database with v3.0's
  settings as well (Jazz selected and customized, Tension at Build, and six other controls
  changed), so the timed first open runs step 2 and step 3: the upgrade to data version 3. After
  the cold load it checks the settings were carried over (`presetSelection`, Custom based on Jazz,
  and the seven `figureLevels.*` records at data version 3, `profileSelection` gone). The kept
  sessions are chunk 9's: 10, 100 or 500, pinned, M2's 100 kB bodies (15 phrases).
- `npm run measure:startup-read` now seeds 0, 50 or 60 player presets, crossed with M2's 0, 10,
  100 and 500 kept sessions (100 kB bodies). 60 is above the limit of 50, as two tabs saving at
  once can leave it: the first 50 are written from one tab, the other 10 from a second tab. The
  presets have names of up to 40 characters, varied controls and levels, and a key and mode
  restriction on two in three. Each load is checked to have listed every player preset.

Measured on 2026-10-20 on this worktree's machine: Linux 6.12.111+deb13-amd64 (Debian), AMD
Ryzen 5 PRO 8640HS w/ Radeon 760M Graphics (12 threads), 11 GiB of RAM, no virtual machine,
headless Chromium through Playwright 1.63.0, no other test running. Two runs of each, each started
once the 1-minute load average was below 1.5; in milliseconds, first run / second run.

The upgrade to data version 3 (load average, 1 minute, before → after: 0.79 → 1.44, then
1.22 → 1.18):

| Kept sessions | Upgrade load (cold) | Warm, slowest of three |
| ------------- | ------------------- | ---------------------- |
| 10            | 42.1 / 50.9         | 2.1 / 1.4              |
| 100           | 178.5 / 185.6       | 15.3 / 3.7             |
| 500           | 734.9 / 767.1       | 12.5 / 14.3            |

The start-up read with player presets (load average, 1 minute, before → after: 0.67 → 0.83,
then 1.49 → 1.59):

| Player presets | Kept sessions | Cold        | Warm, fastest of five | Warm, slowest of five |
| -------------- | ------------- | ----------- | --------------------- | --------------------- |
| 0              | 0             | 6.1 / 10.9  | 1.3 / 1.0             | 4.7 / 1.6             |
| 0              | 10            | 6.7 / 16.6  | 1.2 / 1.3             | 2.5 / 3.6             |
| 0              | 100           | 17.2 / 16.9 | 2.7 / 2.6             | 3.3 / 5.8             |
| 0              | 500           | 32.6 / 25.8 | 6.6 / 13.1            | 14.2 / 14.7           |
| 50             | 0             | 18.0 / 11.7 | 2.2 / 2.3             | 3.3 / 3.6             |
| 50             | 10            | 18.1 / 11.7 | 2.5 / 2.6             | 3.6 / 3.8             |
| 50             | 100           | 24.5 / 20.1 | 3.5 / 3.6             | 4.6 / 4.5             |
| 50             | 500           | 32.4 / 29.0 | 13.8 / 14.2           | 15.7 / 15.9           |
| 60             | 0             | 18.7 / 21.1 | 2.7 / 3.3             | 4.0 / 4.5             |
| 60             | 10            | 16.4 / 18.0 | 3.0 / 2.5             | 3.9 / 4.3             |
| 60             | 100           | 15.4 / 23.8 | 3.6 / 4.0             | 4.7 / 5.5             |
| 60             | 500           | 31.6 / 36.4 | 8.4 / 14.7            | 15.2 / 17.4           |

Verdict: every load is well under the 2 s start-up wait. The upgrade to data version 3 takes at
most 767 ms, about 38 % of the wait with 500 sessions, as chunk 9's upgrade to data version 2
alone did (step 3 adds little); the start-up read with 60 player presets and 500 kept sessions
takes at most 36 ms, under 2 % of it. The owner repeats the deciding runs on the reference
machine.

## The upgrade to data version 4 (M3)

v3.2's build plan (chunk 22) runs M3 again for step 4:

- `npm run measure:kept-session-upgrade` has two tests, each printing its own table, titled with
  its path. The first times v3.2's first open of v3.1's data: a database at data version 3,
  seeded through the harness's v3.1 seam (`seedVersionThreeSessions`, as a v3.1 tab writes it),
  holding 10, 100 or 500 kept sessions in v3.1's shapes. Each is a copy of one real Jazz session
  played on the harness, turned in Node into v3.1's shapes (`v31Session`: no Jam mark, no doodle,
  no played-notes clock, no rhythm lock group, steering block or carry-in from no phrase, written
  by 3.1.0) and cycled to a body of about 100 kB, pinned, with a 500-character comment and no
  played notes, as chunks 9 and 16 did. The timed open runs step 4 only. The second test keeps
  chunk 16's path for comparison, the worst case: v3.0's settings and the same sessions in v3.0's
  shapes at data version 1, so the open runs steps 2, 3 and 4, each after the work of the one
  before. On each path the cold figure is the first load after the browser starts on the profile,
  the one that upgrades, checked to have written every session-wide record and body at data
  version 4, the first session no Jam and its body with no doodle (and, from v3.0, the settings
  carried over); then three warm reloads.
- `npm run measure:startup-read` runs again on M2's 0, 10, 100 and 500 kept sessions, crossed with
  0, 50 and 60 player presets, their session-wide records now v3.2's, at data version 4 with the
  Jam mark.

Measured on 2026-10-26 on this worktree's machine: Linux 6.12.113+deb13-amd64 (Debian), AMD
Ryzen 5 PRO 8640HS w/ Radeon 760M Graphics (12 threads), 11 GiB of RAM, no virtual machine,
headless Chromium through Playwright 1.63.0, no other test running. Two runs of each, each started
once the 1-minute load average was below 1.5; the 5-minute average stayed about 2 (other sessions
on the machine), so the figures may run a little high. In milliseconds, first run / second run.

The upgrade to data version 4 from v3.1's data, step 4 alone (load average, 1 minute, before →
after: 1.45 → 2.26, then 1.32 → 2.31):

| Kept sessions | Upgrade load (cold) | Warm, slowest of three |
| ------------- | ------------------- | ---------------------- |
| 10            | 47.7 / 61.4         | 1.6 / 1.8              |
| 100           | 194.7 / 199.2       | 5.5 / 6.2              |
| 500           | 808.2 / 947.6       | 19.9 / 15.4            |

For comparison, the upgrade to data version 4 from v3.0's data, steps 2, 3 and 4 (same runs):

| Kept sessions | Upgrade load (cold) | Warm, slowest of three |
| ------------- | ------------------- | ---------------------- |
| 10            | 76.1 / 66.4         | 3.0 / 1.8              |
| 100           | 407.6 / 341.6       | 4.4 / 3.6              |
| 500           | 1683.7 / 1880.7     | 16.8 / 18.9            |

Each body is 15 phrases, about 100 kB (102,820 bytes from v3.1, 100,615 from v3.0).

The start-up read with v3.2's session-wide records (load average, 1 minute, before → after:
1.44 → 2.43, then 1.31 → 2.26):

| Player presets | Kept sessions | Cold        | Warm, fastest of five | Warm, slowest of five |
| -------------- | ------------- | ----------- | --------------------- | --------------------- |
| 0              | 0             | 10.0 / 10.1 | 1.6 / 1.5             | 2.2 / 3.1             |
| 0              | 10            | 7.6 / 18.0  | 1.6 / 1.9             | 3.0 / 4.3             |
| 0              | 100           | 11.2 / 19.0 | 3.1 / 3.0             | 4.2 / 4.5             |
| 0              | 500           | 36.2 / 37.3 | 15.9 / 14.7           | 18.0 / 17.6           |
| 50             | 0             | 13.9 / 22.6 | 2.8 / 2.7             | 4.1 / 4.9             |
| 50             | 10            | 9.7 / 12.2  | 2.6 / 2.6             | 5.2 / 3.9             |
| 50             | 100           | 27.5 / 20.4 | 4.1 / 4.1             | 5.0 / 5.2             |
| 50             | 500           | 30.5 / 37.2 | 9.7 / 16.5            | 18.6 / 19.5           |
| 60             | 0             | 9.8 / 12.9  | 3.6 / 3.0             | 5.1 / 4.9             |
| 60             | 10            | 11.0 / 8.6  | 3.1 / 3.2             | 4.8 / 4.1             |
| 60             | 100           | 20.7 / 29.6 | 4.5 / 4.6             | 5.5 / 6.1             |
| 60             | 500           | 34.2 / 31.7 | 18.2 / 15.2           | 18.7 / 19.1           |

Verdict: v3.2's first open of v3.1's data upgrades it inside the 2 s start-up wait at every count:
step 4 takes at most 948 ms with 500 sessions, about 47 % of the wait (v3.1's upgrade took about
38 %), since it rewrites every session-wide record and body as step 2 did. The start-up read with
the new records takes at most 37 ms, under 2 % of the wait. From v3.0's data the open rewrites
everything twice, steps 2 and 4 one after the other, and takes up to 1,881 ms with 500 sessions,
about 94 % of the wait: still inside it on this machine, but not well under. A slower device with
that many sessions kept by v3.0 would pass the wait; that visit starts from the defaults while the
upgrade completes, and the next visit reads normally (spec D376), as v3.1 accepted for its largest
bodies. Chunk 30 repeats the read with half the sessions Jam sessions. The owner repeats the
deciding runs on the reference machine.

### The start-up read with Jam sessions (chunk 30)

v3.2's build plan (chunk 30) runs the start-up read again with half the kept sessions Jam
sessions: `npm run measure:startup-read` now has a second test, its table titled "Half of the kept
sessions Jam sessions", in which every other seeded session (`seedTimingSessions(count, bytes,
true)`) holds the Jam mark with no decline in its session-wide record and, in its body, a
four-measure doodle of 64 notes (the longest) and a fresh Jam's played-notes clock; the first test
is chunk 22's read, unchanged, for comparison on the same machine. The load reads the session-wide
records only, never a body.

Measured on 2026-11-04 on the same machine as chunk 22's runs: Linux 6.12.113+deb13-amd64
(Debian), AMD Ryzen 5 PRO 8640HS w/ Radeon 760M Graphics (12 threads), 11 GiB of RAM, no virtual
machine, headless Chromium through Playwright 1.63.0, no other test running. Two runs of the
script, each started once the 1-minute load average was below 1.5 (1.47 and 1.49; after, 2.21 and
2.05; the 5-minute average about 2.9, other sessions on the machine, so the figures may run a
little high). In milliseconds, first run / second run.

Half of the kept sessions Jam sessions:

| Player presets | Kept sessions | Cold        | Warm, fastest of five | Warm, slowest of five |
| -------------- | ------------- | ----------- | --------------------- | --------------------- |
| 0              | 0             | 15.0 / 9.9  | 1.3 / 1.2             | 2.5 / 2.0             |
| 0              | 10            | 17.3 / 14.7 | 1.6 / 1.3             | 2.8 / 2.5             |
| 0              | 100           | 12.3 / 14.3 | 2.5 / 2.6             | 4.3 / 4.5             |
| 0              | 500           | 28.9 / 25.4 | 13.0 / 7.1            | 15.6 / 14.2           |
| 50             | 0             | 11.2 / 17.2 | 2.9 / 2.7             | 3.8 / 3.2             |
| 50             | 10            | 18.1 / 8.7  | 2.3 / 2.3             | 3.6 / 3.1             |
| 50             | 100           | 13.2 / 30.0 | 3.8 / 3.4             | 5.0 / 4.6             |
| 50             | 500           | 32.7 / 31.7 | 13.7 / 8.3            | 16.5 / 18.1           |
| 60             | 0             | 18.6 / 22.3 | 2.7 / 2.8             | 4.3 / 3.4             |
| 60             | 10            | 22.3 / 19.0 | 3.2 / 2.6             | 3.8 / 5.5             |
| 60             | 100           | 15.3 / 22.3 | 3.6 / 3.7             | 5.4 / 4.7             |
| 60             | 500           | 32.6 / 32.6 | 8.4 / 8.3             | 15.3 / 14.9           |

No Jam session (chunk 22's read, the same runs):

| Player presets | Kept sessions | Cold        | Warm, fastest of five | Warm, slowest of five |
| -------------- | ------------- | ----------- | --------------------- | --------------------- |
| 0              | 0             | 7.3 / 15.7  | 1.3 / 1.1             | 2.5 / 2.6             |
| 0              | 10            | 8.7 / 8.1   | 1.4 / 1.3             | 1.9 / 1.7             |
| 0              | 100           | 17.1 / 18.0 | 2.7 / 3.0             | 3.4 / 3.5             |
| 0              | 500           | 25.1 / 35.5 | 12.9 / 7.5            | 13.6 / 15.0           |
| 50             | 0             | 12.2 / 17.0 | 2.3 / 2.3             | 3.5 / 3.0             |
| 50             | 10            | 8.5 / 13.1  | 2.5 / 2.4             | 3.7 / 3.3             |
| 50             | 100           | 15.0 / 22.2 | 3.6 / 3.7             | 4.2 / 4.3             |
| 50             | 500           | 30.1 / 35.3 | 8.8 / 13.5            | 15.6 / 18.0           |
| 60             | 0             | 20.0 / 8.9  | 2.4 / 2.7             | 3.5 / 4.4             |
| 60             | 10            | 23.2 / 22.5 | 3.1 / 2.6             | 3.6 / 3.8             |
| 60             | 100           | 17.2 / 22.6 | 3.6 / 4.1             | 4.5 / 5.5             |
| 60             | 500           | 31.6 / 28.1 | 14.0 / 8.3            | 17.8 / 15.9           |

Verdict: with half the kept sessions Jam sessions with four-measure doodles, the start-up read
takes at most 33 ms cold with 500 sessions and 60 player presets, under 2 % of the 2 s start-up
wait, as without Jam sessions (at most 36 ms in the same runs, 37 ms in chunk 22's): the Jam mark
adds two fields to a session-wide record, and the doodle is in the body, which the load never
reads. The owner repeats the deciding runs on the reference machine.

## The upgrade to data version 5 (M3)

v3.3's build plan (chunk 17) runs M3 again for step 5, with the two tests below; its figures follow
the list.

- `npm run measure:kept-session-upgrade` has a first test, titled "M3 (v3.3), from v3.2's data
  (data version 4; step 5)", that times v3.3's first open of v3.2's data: a database at data
  version 4, seeded through the harness's v3.2 seams (`seedVersionFourSessions`,
  `seedVersionFourSettings`, `seedVersionFourPresets`, as a v3.2 tab writes them), holding v3.2's
  settings, 50 player presets at data version 3 with no Seventh chords level, and 10, 100 or 500
  kept sessions, half copies of a Jazz session and half copies of a Jam session (a one-measure
  doodle, run into phrase 2), each played on the harness, turned in Node into v3.2's bytes
  (`v32Session`: the body at data version 4, no level in an intent) and cycled to a body of about
  100 kB, pinned, with a 500-character comment and no played notes. The timed open runs step 5
  only; the cold load is checked to have rewritten every body and player preset at data version
  5 at Off, left the session-wide records and the settings as v3.2 wrote them, and kept the Jam
  copies' marks and doodles; the three warm reloads time the start-up read of the same database.
  The two earlier paths stay for comparison, their opens now running step 5 as well (from v3.1,
  steps 4 and 5; from v3.0, steps 2 to 5).
- `npm run measure:startup-read` has a third test, titled "Half of the kept sessions Jam sessions,
  the Seventh chords level saved and held by each player preset", on M2's counts: the settings
  include the level's record (Often), each player preset holds a level (cycled through the four),
  and every other kept session is a Jam session; each load is checked to read every settings
  record back as stored (`settingsNotReadBack`), the level's included.

To check a measurement runs without taking its figures, narrow its counts with
`MEASURE_SESSION_COUNTS` (and, for the start-up read, `MEASURE_PRESET_COUNTS`), comma-separated
whole numbers, and pick one test with `--grep`, for example
`MEASURE_SESSION_COUNTS=10 npx playwright test tests/e2e/storage/kept-session-upgrade-timing.spec.ts --grep "v3.3" --workers=1`.

Measured on 2026-11-13 on the same machine as chunk 22's runs: Linux 6.12.113+deb13-amd64
(Debian), AMD Ryzen 5 PRO 8640HS w/ Radeon 760M Graphics (12 threads), 11 GiB of RAM, no virtual
machine, headless Chromium through Playwright 1.63.0, no other test running (other sessions on
the machine; the 5-minute load average about 2.5, so the figures may run a little high). In
milliseconds.

The upgrade to data version 5 from v3.2's data, step 5 alone, half the kept sessions Jam
sessions, 50 player presets; two runs, first / second (the first started just after an e2e run,
its 1-minute load average not checked; the second at 1.41 → 1.70):

| Kept sessions | Upgrade load (cold) | Warm, slowest of three |
| ------------- | ------------------- | ---------------------- |
| 10            | 60.0 / 59.6         | 3.8 / 3.9              |
| 100           | 209.6 / 203.0       | 4.6 / 5.7              |
| 500           | 778.2 / 825.5       | 14.6 / 20.3            |

For comparison, the first run's two earlier paths, whose opens now also run step 5:

| Kept sessions | From v3.1's data, steps 4 and 5 | From v3.0's data, steps 2 to 5 |
| ------------- | ------------------------------- | ------------------------------ |
| 10            | 65.8                            | 86.6                           |
| 100           | 326.7                           | 481.2                          |
| 500           | 1477.8                          | 2001.6 (the wait ended first)  |

Each body is 15 phrases, 107,013 bytes (104,808 from v3.0).

The start-up read, half the kept sessions Jam sessions, the Seventh chords level saved and held by
each player preset (one run; 1-minute load average 1.46 → 3.60):

| Player presets | Kept sessions | Cold | Warm, fastest of five | Warm, slowest of five |
| -------------- | ------------- | ---- | --------------------- | --------------------- |
| 0              | 0             | 10.0 | 1.2                   | 1.6                   |
| 0              | 10            | 15.4 | 1.4                   | 2.4                   |
| 0              | 100           | 15.4 | 3.0                   | 3.4                   |
| 0              | 500           | 28.2 | 8.5                   | 14.6                  |
| 50             | 0             | 13.3 | 2.8                   | 4.0                   |
| 50             | 10            | 9.9  | 2.6                   | 4.1                   |
| 50             | 100           | 21.0 | 3.5                   | 5.4                   |
| 50             | 500           | 37.1 | 10.3                  | 15.9                  |
| 60             | 0             | 16.8 | 3.1                   | 4.5                   |
| 60             | 10            | 12.6 | 2.8                   | 4.4                   |
| 60             | 100           | 22.7 | 4.0                   | 5.0                   |
| 60             | 500           | 28.0 | 9.4                   | 16.7                  |

Verdict: v3.3's first open of v3.2's data upgrades it well inside the 2 s start-up wait: step 5
takes at most 826 ms with 500 kept sessions and 50 player presets, about 41 % of the wait, about
what step 4 took (at most 948 ms in chunk 22's runs), since it rewrites every body as step 4 did
and the presets are few and small. The start-up read with the level saved and held by each player
preset takes at most 37 ms cold, under 2 % of the wait, as in v3.2. Data of earlier versions now
goes through more steps in one open: from v3.1's data, up to 1,478 ms with 500 sessions (about
74 % of the wait); from v3.0's data, which had no live users (v3.1's H5 was waived for that
reason), 500 sessions pass the wait on this machine, so that visit starts from the defaults while
the upgrade completes and the next visit reads normally (spec D376). The owner repeats the
deciding runs on the reference machine.

## The app version

`src/storage/app-version.ts` exports `APP_VERSION`, the compile-time constant `__APP_VERSION__`
(declared in `src/env.d.ts`). It throws at load when the constant is not a non-empty string, so a
build that forgot to inject it fails loudly instead of writing records nothing could tell apart.
The app passes it to the port as `appVersion`.

`scripts/app-version-define.mjs` reads `package.json`'s `version` and returns the Vite `define`
entry `{ __APP_VERSION__: "<version>", ... }`; it throws when there is no non-empty version. Four
configs use it: `vite.config.ts` (the app), `vitest.config.ts` (the unit tests), and the two
harnesses, `vite.workspace-harness.config.ts` and `vite.notation-harness.config.ts`. The perf and
sweep Vitest configs never reach `src/storage/` and are left alone. A new config whose code
reaches `src/storage/app-version.ts` must add the same `define`, or that code fails at load.

The same function also returns `__APP_COMMIT__`, the short id of the commit the build comes from,
which the header shows beside the version and nothing stores (see the README's
[build id section](../README.md#the-build-id-in-the-header)).

## Tests

The unit specs live in `tests/unit/storage/`. Those of the port and the policy run on an
in-memory IndexedDB (see
[Fake IndexedDB and storage manager](testing.md#fake-indexeddb-and-storage-manager)); the
kept-session codec's need no database (see
[Kept-session fixtures](testing.md#kept-session-fixtures)):

| Spec                                    | What it checks                                                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `record-envelope.spec.ts`               | The three readings and the write check.                                                                                                                                                                |
| `database.spec.ts`                      | Opening at data version 0 and 1, the seven stores, `meta`, a synthetic step 1 → 2, untouched stores, and the open-time defects.                                                                        |
| `upgrade-step-loading.spec.ts` | The production steps loaded only when due: none for a fresh install (the same stores and `meta` as steps 1 to 5), a current or a newer database; once for data versions 1 to 4; a failed or wrong load; another tab's upgrade or delete during the load; the port at data versions 2 to 5 giving the eager open's records. |
| `upgrade-step-loading-port.spec.ts` | The port when the due steps fail to load (unavailable, the database untouched, Delete everything still runs) or do not reach the code's data version. |
| `storage-port.spec.ts`                  | Writes and reads, the write check, quota and other failures, the storage manager, Delete everything, and an unavailable port.                                                                          |
| `storage-port-outdated.spec.ts`         | The four outdated triggers, listeners told once, reads that go on, and another tab's Delete everything.                                                                                                |
| `storage-port-batch.spec.ts`            | Batches across stores, list order, one transaction, all or none on a failure, the refusals, and defective batches.                                                                                     |
| `storage-port-keyed-read.spec.ts`       | The keyed read: keys and raw values in key order, non-string keys left out, one read-only transaction, `readAll` unchanged, and its refusal.                                                           |
| `save-policy.spec.ts`                   | The saving states and their changes, saving at once, skipping while off, and the session hold.                                                                                                         |
| `save-policy-reports.spec.ts`           | The failure report and its runs, and the request for persistent storage.                                                                                                                               |
| `save-policy-your-data.spec.ts`         | The estimate, persistence, and Delete everything in each saving state and during a session.                                                                                                            |
| `save-policy-kept-session-read.spec.ts` | The read of one kept session's records by its key, raw, in an outdated tab too, and its refusal.                                                                                                       |
| `save-policy-session.spec.ts`           | The session's own save: the keyed read at the save, its order after the flush, waiting for a hold, one save after the other, each outcome, the failure listener for `quota` only, and saving off.      |
| `app-version.spec.ts`                   | `APP_VERSION` is `package.json`'s version.                                                                                                                                                             |
| `settings-record.spec.ts`               | The settings codec, whose version check is the envelope's, and the loaded preset selection (with `settings-preset-selection.spec.ts`).                                                                 |
| `settings-saver.spec.ts`                | The saves of the player's settings: one batch per change, the order kept before and after the policy loads, the hold, and `chosenControlChanges`.                                                      |
| `settings-seventh-chords-level.spec.ts` | The Seventh chords level's record: its key and data version, its round trip at each level, Off when absent, damaged, newer or unknown (a seeded property), and the preset selection judged with it.    |
| `storage-bootstrap.spec.ts`             | The load before the first draw: the saved settings, an invalid value's default, each failing, late and outdated case with its settings, saving state and load outcome, and the defects that reject.    |
| `storage-bootstrap-parts-mix.spec.ts`   | The four parts' mix records: a v3.4 store loads unchanged with the parts off at their first-load levels, a first visit starts them off, a changed switch and volume save and load back.                |
| `kept-phrase-parsers.spec.ts`           | The harmony and intent validators: real values read back, frozen copies, each refusal, and an intent's profile read from its data.                                                                     |
| `kept-session-record.spec.ts`           | The kept-session codec: exact keys, nothing kept beyond them, times in seconds from phrase 1, newer and unreadable records, the encoder's refusals, and the size of a 30-minute session.               |
| `kept-session-summary.spec.ts`          | The session-wide record: its facts, its length, the recording app version, and newer and unreadable records.                                                                                           |
| `kept-session-v32-codec.spec.ts`        | v3.2's body: a locked and a Jam-style session round-trip with every request input, each replaying from its kept intent; another data version; intents kept with data version 4's keys only.            |
| `kept-session-agreement.spec.ts`        | The request-intent agreement on the rhythm lock group, the steering block and the carry-in's origin, a carry-in from no phrase on phrase 1 only, and the data version 2 readers refusing either group. |
| `kept-session-jam-codec.spec.ts`        | A fresh Jam with its doodle, clock and raw doodle notes, a Jam on a kept doodle, the Jam mark and the declined suggestion, records that disagree or break the clock, and the encoder's refusals.       |
| `kept-sessions-v4.spec.ts`              | Step 4 over v3.1's sessions at data version 3, each carried over as no Jam and decoding, reviewing and exporting as before, other records untouched; a v3.0 database reaching 4 through 2.             |
| `kept-sessions-v4-unreadable.spec.ts`   | Step 4 over records it cannot read, left as stored and read as unreadable, malformed values that never make it throw, and a v3.1 tab turned outdated.                                                  |

`tests/unit/boundaries/eslint-boundaries.spec.ts` checks the import ban on `src/session/` and
`src/export/`.

## Not here yet

Chunks 4, 5, 9, 7, 8 and 10 build the storage core, the save policy, the kept-session codec, the
load before the first draw, the saves of the player's settings, with the session hold, the notices,
the session's save at its end, and the most recent session with its keep line. These come later:

- the moment the app calls `requestProtection()`;
- the session list, and opening a kept session other than the most recent one; a read of the most
  recent one that fails shows nothing yet, where the design shows the list with that session's row
  failed to open (chunk 14);
- the review and the exports of a Jam's parts (v3.2 chunk 30): the codec keeps and reads a Jam's
  doodle, its played-notes clock and its raw doodle notes into the decoded session's `jam`, but
  nothing shows or exports them yet.

The loader imports the port, the policy and the settings codec, so they are in the entry chunk;
building my instrument is loaded on demand, only when its record reads; the kept-session
codec is loaded on demand, by the session's save and by the read of a kept
session; the summaries are decoded in the session controller's chunk.
