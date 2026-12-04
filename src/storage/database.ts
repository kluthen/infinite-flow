/**
 * The app's one IndexedDB database, over raw IndexedDB through a small promise wrapper: its
 * stores, its migration steps (the production ones loaded only when an upgrade is due), how it is
 * opened at the code's data version, and the read, change and delete transactions the storage port
 * runs on it.
 *
 * One data-version numbering covers the whole database: the code's data version is the IndexedDB
 * version the database is opened with, the data version held in `meta`, and the number of
 * migration steps. Opening a database a newer app upgraded gives a connection for reading only;
 * every change transaction reads `meta` first and gives up, writing nothing, when a newer app has
 * raised the data version. The IndexedDB factory is injected: the browser's in the app, an
 * in-memory one in tests.
 */

import { readEnvelope } from './record-envelope'

/** The database's name; the browser scopes it to the site's origin. */
// @spec-link [[rule_saved_data_belongs_to_browser_profile]]
export const DATABASE_NAME = 'infinite-flow'

/** The internal store holding the database's own versions; the port never exposes it. */
const META_STORE = 'meta'

/** The key of the one `meta` record. */
const META_KEY = 'database'

/** The seven stores the app's data lives in, one per kind of record. */
// @spec-link [[module_on_device_database]]
export const DATA_STORES = [
  'settings',
  'instrument',
  'controller',
  'sessionSummaries',
  'sessionBodies',
  'playedNotes',
  'presets',
] as const

/** The name of one of the stores the app's data lives in. */
// @spec-link [[module_on_device_database]]
export type StoreName = (typeof DATA_STORES)[number]

/**
 * What a migration step works with: the database being upgraded, its upgrade transaction, the app
 * version upgrading it, and the hold that keeps the next step waiting for its work.
 */
// @spec-link [[module_on_device_database]]
export interface MigrationUpgrade {
  readonly database: IDBDatabase
  readonly transaction: IDBTransaction
  /** The app version the database is opened with, for the envelopes a step rewrites. */
  readonly appVersion: string
  /**
   * Hold the upgrade at this step until the returned release is called: a step whose work goes on
   * in request callbacks (a cursor walk) takes one, so the next step runs only once that work is
   * done and sees every record it wrote. Releasing twice counts once.
   */
  readonly hold: () => () => void
}

/**
 * One migration step: the data version it brings the database to, and how. It runs inside the
 * upgrade transaction, after every earlier step's work is done, and rewrites only the stores whose
 * record shape changes at that version.
 */
// @spec-link [[module_on_device_database]]
export interface MigrationStep {
  readonly toVersion: number
  readonly migrate: (upgrade: MigrationUpgrade) => void
}

/**
 * The stores data version 1 holds: `meta` and v3.0's six data stores. A store added later is
 * created by the step that introduces it.
 */
const VERSION_1_STORES = [
  META_STORE,
  'settings',
  'instrument',
  'controller',
  'sessionSummaries',
  'sessionBodies',
  'playedNotes',
] as const satisfies readonly (StoreName | typeof META_STORE)[]

/** Step 1, from an empty database: data version 1's seven stores, out-of-line keys, no index. */
// @spec-link [[module_on_device_database]]
export const CREATE_STORES: MigrationStep = {
  toVersion: 1,
  migrate: ({ database }) => {
    for (const name of VERSION_1_STORES) database.createObjectStore(name)
  },
}

/**
 * The data version a list of migration steps brings the database to, its last step's.
 * Throws unless the steps run from 1 to N without a gap: such a list is a configuration defect.
 */
// @spec-link [[module_on_device_database]]
export function migrationsDataVersion(steps: readonly MigrationStep[]): number {
  if (steps.length === 0 || steps.some((step, index) => step.toVersion !== index + 1)) {
    const versions = steps.map((step) => step.toVersion).join(', ')
    throw new Error(`database: migration steps must run 1..N without a gap, got [${versions}]`)
  }
  return steps.length
}

/**
 * The code's data version: 1 in v3.0, 3 in v3.1, 4 in v3.2, 5 in v3.3, reached by the step to
 * version 2 (the kept sessions), the step to version 3 (the settings and the `presets` store), the
 * step to version 4, which carries the kept sessions over to v3.2's shapes with no Jam part, and
 * the step to version 5, which carries the player presets and the kept bodies over to the shapes
 * that hold the Seventh chords level, at Off. It equals the number of production migration steps.
 */
// @spec-link [[module_on_device_database]]
// @spec-link [[module_database_upgrade_step_loading]]
export const DATABASE_DATA_VERSION: number = 5

/** The production migration steps, from data version 1 up to the code's, imported on demand. */
// @spec-link [[module_database_upgrade_step_loading]]
export async function loadProductionMigrations(): Promise<readonly MigrationStep[]> {
  const { PRODUCTION_MIGRATIONS } = await import('./migrations/production-migrations')
  return PRODUCTION_MIGRATIONS
}

/** A migration step that threw: a defect of the step, never a storage failure. */
// @spec-link [[module_on_device_database]]
export class MigrationStepError extends Error {
  /** Name the step that threw and keep what it threw. */
  constructor(toVersion: number, cause: unknown) {
    super(`database: migration step to data version ${toVersion} threw`, { cause })
    this.name = 'MigrationStepError'
  }
}

/**
 * Loaded migration steps that do not bring the database to the code's data version: a
 * configuration defect, never a storage failure.
 */
// @spec-link [[module_database_upgrade_step_loading]]
export class MigrationListError extends Error {
  /** Name the code's data version and keep what checking the steps threw, if anything. */
  constructor(dataVersion: number, cause?: unknown) {
    super(
      `database: the loaded migration steps do not reach data version ${dataVersion}`,
      cause === undefined ? undefined : { cause },
    )
    this.name = 'MigrationListError'
  }
}

/**
 * Migration steps loaded only when the stored database is older than the code's data version;
 * a fresh install and a current or newer database never load them.
 */
// @spec-link [[module_database_upgrade_step_loading]]
export interface MigrationsOnDemand {
  readonly load: () => Promise<readonly MigrationStep[]>
}

/** What opening the database needs. */
// @spec-link [[module_on_device_database]]
// @spec-link [[module_database_upgrade_step_loading]]
export interface DatabaseOpening {
  readonly factory: IDBFactory
  readonly name: string
  readonly appVersion: string
  /** The migration steps, run as given, or loaded on demand when an upgrade is due. */
  readonly migrations: readonly MigrationStep[] | MigrationsOnDemand
  /** The code's data version, the version the migration steps bring the database to. */
  readonly dataVersion: number
  /** Called when a connection was closed because another one changes the database's version. */
  readonly onVersionChange: (closed: IDBDatabase) => void
}

/** An open database: its connection, and whether a newer app already wrote it. */
// @spec-link [[module_on_device_database]]
export interface OpenedDatabase {
  readonly connection: IDBDatabase
  readonly outdated: boolean
}

/** The result of one IndexedDB request, as a promise. */
function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('database: the request failed'))
  })
}

/**
 * Close a connection as soon as another one changes the database's version (a newer app
 * upgrading it, or Delete everything), so it never blocks that change, and report it closed.
 */
function closedOnVersionChange(
  connection: IDBDatabase,
  onVersionChange: (closed: IDBDatabase) => void,
): IDBDatabase {
  connection.onversionchange = () => {
    connection.close()
    onVersionChange(connection)
  }
  return connection
}

/** What every migration step of one upgrade works with, apart from its own hold. */
type UpgradeContext = Omit<MigrationUpgrade, 'hold'>

/**
 * Run `steps[index]` and then, once its synchronous part has returned and every hold it
 * took is released, the steps after it in order; after the last, write `meta`: the code's data
 * version and the app that upgraded the database. A step that throws, now or when a release runs
 * the next one from a request callback, is handed to `fail` as a MigrationStepError and no later
 * step runs.
 */
function runStepsFrom(
  context: UpgradeContext,
  steps: readonly MigrationStep[],
  index: number,
  opening: DatabaseOpening,
  fail: (error: unknown) => void,
): void {
  const step = steps[index]
  if (step === undefined) {
    const meta = { dataVersion: opening.dataVersion, appVersion: opening.appVersion }
    context.transaction.objectStore(META_STORE).put(meta, META_KEY)
    return
  }
  let holds = 0
  let returned = false
  let advanced = false
  /** Run the next step once this one has returned and holds nothing, exactly once. */
  const advance = () => {
    if (!returned || holds > 0 || advanced) return
    advanced = true
    runStepsFrom(context, steps, index + 1, opening, fail)
  }
  /** Hold the upgrade at this step; the release, called once or more, lets it go on. */
  const hold = () => {
    holds += 1
    let released = false
    return () => {
      if (released) return
      released = true
      holds -= 1
      advance()
    }
  }
  try {
    step.migrate({ ...context, hold })
  } catch (cause) {
    fail(new MigrationStepError(step.toVersion, cause))
    return
  }
  returned = true
  advance()
}

/**
 * Run, in order, every migration step above the stored version, each after the work of
 * the one before it is done, then write `meta`. A step that throws is handed to `fail`.
 */
function runMigrations(
  context: UpgradeContext,
  oldVersion: number,
  migrations: readonly MigrationStep[],
  opening: DatabaseOpening,
  fail: (error: unknown) => void,
): void {
  const steps = migrations.filter((step) => step.toVersion > oldVersion)
  runStepsFrom(context, steps, 0, opening, fail)
}

/**
 * Open the database at the code's data version with the given steps, migrating it when it is
 * older. Rejects with the open's error (a `VersionError` when a newer app upgraded it), or with
 * what a migration step threw, the upgrade then being rolled back.
 */
function openAtDataVersion(
  opening: DatabaseOpening,
  migrations: readonly MigrationStep[],
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = opening.factory.open(opening.name, opening.dataVersion)
    let upgradeFailure: unknown = null
    request.onupgradeneeded = (event) => {
      const transaction = request.transaction
      if (transaction === null) throw new Error('database: an upgrade without its transaction')
      /** Keep the first step failure and roll the upgrade back. */
      const fail = (error: unknown) => {
        if (upgradeFailure !== null) return
        upgradeFailure = error
        transaction.abort()
      }
      runMigrations(
        { database: request.result, transaction, appVersion: opening.appVersion },
        event.oldVersion,
        migrations,
        opening,
        fail,
      )
    }
    request.onsuccess = () =>
      resolve(closedOnVersionChange(request.result, opening.onVersionChange))
    request.onerror = () =>
      reject(upgradeFailure ?? request.error ?? new Error('database: the open failed'))
  })
}

/** An on-demand open whose upgrade had steps due: it was aborted, the database left untouched. */
class UpgradeStepsDue extends Error {
  /** Mark the open aborted for its due steps. */
  constructor() {
    super('database: migration steps are due')
    this.name = 'UpgradeStepsDue'
  }
}

/**
 * Create, in a fresh install's upgrade, `meta` and every data store, out-of-line keys and no
 * index, and write `meta` at the code's data version: the stores and `meta` that every production
 * step gives from an empty database.
 */
// @spec-link [[module_database_upgrade_step_loading]]
function createCurrentStores(
  database: IDBDatabase,
  transaction: IDBTransaction,
  opening: DatabaseOpening,
): void {
  for (const name of [META_STORE, ...DATA_STORES]) database.createObjectStore(name)
  const meta = { dataVersion: opening.dataVersion, appVersion: opening.appVersion }
  transaction.objectStore(META_STORE).put(meta, META_KEY)
}

/**
 * Open the database at the code's data version without a migration step: a fresh install
 * gets the current stores directly; a database below the code's data version has its upgrade
 * aborted at once and the open rejects with `UpgradeStepsDue`. Rejects otherwise as
 * `openAtDataVersion` does.
 */
// @spec-link [[module_database_upgrade_step_loading]]
function openWithoutSteps(opening: DatabaseOpening): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = opening.factory.open(opening.name, opening.dataVersion)
    let stepsDue = false
    request.onupgradeneeded = (event) => {
      const transaction = request.transaction
      if (transaction === null) throw new Error('database: an upgrade without its transaction')
      if (event.oldVersion === 0) {
        createCurrentStores(request.result, transaction, opening)
        return
      }
      stepsDue = true
      transaction.abort()
    }
    request.onsuccess = () =>
      resolve(closedOnVersionChange(request.result, opening.onVersionChange))
    request.onerror = () =>
      reject(
        stepsDue
          ? new UpgradeStepsDue()
          : (request.error ?? new Error('database: the open failed')),
      )
  })
}

/** The loaded steps, unless they do not bring the database to the code's data version. */
// @spec-link [[module_database_upgrade_step_loading]]
function checkedLoadedSteps(
  steps: readonly MigrationStep[],
  dataVersion: number,
): readonly MigrationStep[] {
  let loadedVersion: number
  try {
    loadedVersion = migrationsDataVersion(steps)
  } catch (cause) {
    throw new MigrationListError(dataVersion, cause)
  }
  if (loadedVersion !== dataVersion) throw new MigrationListError(dataVersion)
  return steps
}

/**
 * Open the database at the code's data version. Given steps run as before; steps on
 * demand are loaded only once an open finds them due, between that aborted open and the open
 * retried with them. Rejects with what loading them threw, or with a `MigrationListError` when
 * they do not reach the code's data version.
 */
// @spec-link [[module_database_upgrade_step_loading]]
async function openConnection(opening: DatabaseOpening): Promise<IDBDatabase> {
  const { migrations } = opening
  if (!('load' in migrations)) return openAtDataVersion(opening, migrations)
  try {
    return await openWithoutSteps(opening)
  } catch (error) {
    if (!(error instanceof UpgradeStepsDue)) throw error
  }
  const steps = checkedLoadedSteps(await migrations.load(), opening.dataVersion)
  return openAtDataVersion(opening, steps)
}

/** Whether an open failed because the stored database has a higher version. */
function isVersionError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'VersionError'
}

/**
 * Open the database at whatever version it has, for reading only. Never creates it: when
 * it no longer exists (another tab deleted it), the creation is rolled back and the open rejects,
 * so a reload never resurrects deleted data as an empty database.
 */
// @spec-link [[rule_outdated_tab_reads_what_it_can]]
export function openForReading(
  factory: IDBFactory,
  name: string,
  onVersionChange: (closed: IDBDatabase) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name)
    let absent = false
    request.onupgradeneeded = () => {
      absent = true
      request.transaction?.abort()
    }
    request.onsuccess = () => resolve(closedOnVersionChange(request.result, onVersionChange))
    request.onerror = () =>
      reject(
        absent
          ? new Error('database: it no longer exists')
          : (request.error ?? new Error('database: the open failed')),
      )
  })
}

/** The one value stored under `key`, undefined when there is none. */
// @spec-link [[module_on_device_database]]
export function readValue(connection: IDBDatabase, store: string, key: string): Promise<unknown> {
  return requestResult(connection.transaction(store, 'readonly').objectStore(store).get(key))
}

/** Every value a store holds, in key order. */
// @spec-link [[module_on_device_database]]
export function readAllValues(connection: IDBDatabase, store: string): Promise<unknown[]> {
  return requestResult(connection.transaction(store, 'readonly').objectStore(store).getAll())
}

/** One entry of a store: its key and its raw value, which its codec reads. */
// @spec-link [[module_on_device_database]]
export interface StoredEntry {
  readonly key: string
  readonly value: unknown
}

/**
 * Every entry of a store with its key, in key order, read in one read-only transaction;
 * an entry whose key is not a string is left out. Keys and values come from the same transaction,
 * so they pair up one to one.
 */
// @spec-link [[module_on_device_database]]
export async function readKeyedValues(
  connection: IDBDatabase,
  store: string,
): Promise<StoredEntry[]> {
  const objectStore = connection.transaction(store, 'readonly').objectStore(store)
  const [keys, values] = await Promise.all([
    requestResult(objectStore.getAllKeys()),
    requestResult(objectStore.getAll()),
  ])
  return keys.flatMap((key, index) =>
    typeof key === 'string' ? [{ key, value: values[index] }] : [],
  )
}

/**
 * The key of every record of a store, in key order, read in one read-only transaction
 * without reading a value; a key that is not a string is left out.
 */
// @spec-link [[module_on_device_database]]
export async function readKeys(connection: IDBDatabase, store: string): Promise<string[]> {
  const objectStore = connection.transaction(store, 'readonly').objectStore(store)
  const keys = await requestResult(objectStore.getAllKeys())
  return keys.filter((key): key is string => typeof key === 'string')
}

/**
 * Open the database for the port. A database a newer app upgraded is reopened without a
 * version, for reading; a `meta` data version above the code's also makes it outdated. A missing
 * or damaged `meta` rejects. Throws a `MigrationStepError` when a step throws, and a
 * `MigrationListError` when steps loaded on demand do not reach the code's data version.
 */
// @spec-link [[module_on_device_database]]
// @spec-link [[rule_outdated_tab_stops_saving]]
// @spec-link [[module_database_upgrade_step_loading]]
export async function openDatabase(opening: DatabaseOpening): Promise<OpenedDatabase> {
  let connection: IDBDatabase
  try {
    connection = await openConnection(opening)
  } catch (error) {
    if (!isVersionError(error)) throw error
    const reading = await openForReading(opening.factory, opening.name, opening.onVersionChange)
    return { connection: reading, outdated: true }
  }
  try {
    const meta = readEnvelope(
      await readValue(connection, META_STORE, META_KEY),
      opening.dataVersion,
    )
    if (meta === 'unreadable') throw new Error('database: the meta record is missing or damaged')
    return { connection, outdated: meta === 'newer' }
  } catch (error) {
    connection.close()
    throw error
  }
}

/** How a change transaction ended: done, or given up because a newer app raised the version. */
// @spec-link [[rule_outdated_tab_stops_saving]]
export type ChangeOutcome = 'done' | 'outdated'

/**
 * Change one or more stores in a single transaction spanning `meta` and those stores,
 * reading `meta` first: when a newer app has raised the data version above the code's, the
 * transaction aborts and touches nothing. `change` reaches each store through `objectStore`, which
 * gives one of `stores`. All or none: rejects with what the change threw, or with the
 * transaction's error (a `QuotaExceededError` when the browser lacks space), having written nothing.
 */
// @spec-link [[module_on_device_database]]
// @spec-link [[rule_outdated_tab_stops_saving]]
export function changeStores(
  connection: IDBDatabase,
  stores: readonly StoreName[],
  dataVersion: number,
  change: (objectStore: (store: StoreName) => IDBObjectStore) => void,
): Promise<ChangeOutcome> {
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction([META_STORE, ...stores], 'readwrite')
    let outdated = false
    let failure: unknown = null
    const meta = transaction.objectStore(META_STORE).get(META_KEY)
    meta.onsuccess = () => {
      const reading = readEnvelope(meta.result, dataVersion)
      try {
        if (reading === 'unreadable') throw new Error('database: the meta record is damaged')
        if (reading === 'newer') outdated = true
        else change((name) => transaction.objectStore(name))
      } catch (error) {
        failure = error
      }
      if (outdated || failure !== null) transaction.abort()
    }
    transaction.oncomplete = () => resolve('done')
    transaction.onabort = () => {
      if (outdated) resolve('outdated')
      else reject(failure ?? transaction.error ?? new Error('database: the transaction aborted'))
    }
  })
}

/** Delete the whole database, once every other connection to it has closed. */
// @spec-link [[rule_delete_everything]]
export function deleteDatabase(factory: IDBFactory, name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = factory.deleteDatabase(name)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error ?? new Error('database: the delete failed'))
  })
}
