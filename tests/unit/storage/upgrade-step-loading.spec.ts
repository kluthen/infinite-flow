// @vitest-environment node
/**
 * The production upgrade steps loaded only when due, over an in-memory IndexedDB: an open given
 * steps on demand loads none for a fresh install, a current database or a newer one, and loads
 * them once for a database at data version 1 to 4, between an aborted open that leaves it
 * untouched and the open retried with them. Through the port without steps given, databases at
 * every earlier data version open with the same records as the eager open of every production
 * step.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it, vi, type Mock } from 'vitest'

import { BUILT_IN_PRESETS } from '@/domain/presets/built-in-presets'
import {
  DATABASE_DATA_VERSION,
  deleteDatabase,
  MigrationListError,
  migrationsDataVersion,
  openDatabase,
  type MigrationStep,
  type MigrationsOnDemand,
} from '@/storage/database'
import { PRODUCTION_MIGRATIONS } from '@/storage/migrations/production-migrations'
import {
  encodeKeptSession,
  type KeptSessionFacts,
  type StoredKeptSession,
} from '@/storage/records/kept-session-record'
import { openStoragePort } from '@/storage/storage-port'

import { historyOf, recordedKeptSession, storedRecords } from './kept-session-fixtures'
import { sessionWrites } from './kept-sessions-v1-fixtures'
import { v2Session } from './kept-sessions-v2-fixtures'
import { v4Session } from './kept-sessions-v4-fixtures'
import {
  DATABASE,
  freshFactory,
  migrationsUpTo,
  rawGet,
  sampleRecord,
  TEST_APP_VERSION,
  withRawDatabase,
} from './storage-test-doubles'

/** The app version of the tab that opens the database with its steps on demand. */
const OPENING_APP_VERSION = '4.1.0-test'

/** The production steps on demand, their load a spy. */
function onDemand(
  load: () => Promise<readonly MigrationStep[]> = () => Promise.resolve(PRODUCTION_MIGRATIONS),
): MigrationsOnDemand & { readonly load: Mock<() => Promise<readonly MigrationStep[]>> } {
  return { load: vi.fn(load) }
}

/** Open the factory's database at the code's data version with the given steps. */
function openWith(factory: IDBFactory, migrations: readonly MigrationStep[] | MigrationsOnDemand) {
  return openDatabase({
    factory,
    name: DATABASE,
    appVersion: OPENING_APP_VERSION,
    migrations,
    dataVersion: DATABASE_DATA_VERSION,
    onVersionChange: () => {},
  })
}

/** Create the database at data version `version` with the production steps up to it. */
async function seedAt(factory: IDBFactory, version: number): Promise<void> {
  const port = await openStoragePort({
    factory,
    appVersion: TEST_APP_VERSION,
    migrations: PRODUCTION_MIGRATIONS.slice(0, version),
  })
  if (port.status() !== 'ready') throw new Error(`Expected a ready port, got ${port.status()}.`)
}

/** The value of one raw IndexedDB request, as a promise. */
function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('request failed'))
  })
}

/** What the database holds: its version, and each store's options, keys and values. */
function databaseDump(factory: IDBFactory): Promise<unknown> {
  return withRawDatabase(factory, async (database) => {
    const names = [...database.objectStoreNames].sort()
    const stores = await Promise.all(
      names.map(async (name) => {
        const store = database.transaction(name, 'readonly').objectStore(name)
        return {
          name,
          keyPath: store.keyPath,
          autoIncrement: store.autoIncrement,
          indexes: [...store.indexNames],
          keys: await settled(store.getAllKeys()),
          values: await settled(store.getAll()),
        }
      }),
    )
    return { version: database.version, stores }
  })
}

describe('the production upgrade steps', () => {
  // @test-link [[module_database_upgrade_step_loading]]
  it('bring the database to the code data version, a constant', () => {
    expect(migrationsDataVersion(PRODUCTION_MIGRATIONS)).toBe(DATABASE_DATA_VERSION)
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it('are imported by neither the database nor the port statically', () => {
    for (const file of ['src/storage/database.ts', 'src/storage/storage-port.ts']) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
      expect(source, file).not.toMatch(/^import[^;]*from '[^']*migrations\//m)
    }
    const database = readFileSync(resolve(process.cwd(), 'src/storage/database.ts'), 'utf8')
    expect(database).toContain("await import('./migrations/production-migrations')")
  })
})

describe('opening with the steps on demand', () => {
  // @test-link [[module_database_upgrade_step_loading]]
  it('creates a fresh install without loading a step, as every production step does from empty', async () => {
    const steps = onDemand()
    const onDemandFactory = freshFactory()
    const opened = await openWith(onDemandFactory, steps)
    opened.connection.close()
    const eagerFactory = freshFactory()
    ;(await openWith(eagerFactory, PRODUCTION_MIGRATIONS)).connection.close()

    expect(steps.load).not.toHaveBeenCalled()
    expect(opened.outdated).toBe(false)
    expect(await databaseDump(onDemandFactory)).toEqual(await databaseDump(eagerFactory))
    expect(
      await withRawDatabase(onDemandFactory, (database) => rawGet(database, 'meta', 'database')),
    ).toEqual({ dataVersion: DATABASE_DATA_VERSION, appVersion: OPENING_APP_VERSION })
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it('opens a current database without loading a step', async () => {
    const factory = freshFactory()
    const port = await openStoragePort({
      factory,
      appVersion: TEST_APP_VERSION,
      migrations: PRODUCTION_MIGRATIONS,
    })
    await port.write('settings', 'theme', sampleRecord('Dark'))
    const steps = onDemand()

    const opened = await openWith(factory, steps)
    opened.connection.close()

    expect(steps.load).not.toHaveBeenCalled()
    expect(opened.outdated).toBe(false)
    expect(
      await withRawDatabase(factory, (database) => rawGet(database, 'settings', 'theme')),
    ).toEqual(sampleRecord('Dark'))
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it.each([1, 2, 3, 4])(
    'loads the steps once for a database at data version %i and upgrades it',
    async (version) => {
      const factory = freshFactory()
      await seedAt(factory, version)
      const steps = onDemand()

      const opened = await openWith(factory, steps)
      opened.connection.close()

      expect(steps.load).toHaveBeenCalledTimes(1)
      expect(opened.outdated).toBe(false)
      expect(
        await withRawDatabase(factory, async (database) => ({
          version: database.version,
          meta: await rawGet(database, 'meta', 'database'),
        })),
      ).toEqual({
        version: DATABASE_DATA_VERSION,
        meta: { dataVersion: DATABASE_DATA_VERSION, appVersion: OPENING_APP_VERSION },
      })
    },
  )

  // @test-link [[module_database_upgrade_step_loading]]
  it('opens a newer database for reading only, outdated, without loading a step', async () => {
    const factory = freshFactory()
    await openStoragePort({
      factory,
      appVersion: TEST_APP_VERSION,
      migrations: migrationsUpTo(DATABASE_DATA_VERSION + 1),
    })
    const steps = onDemand()

    const opened = await openWith(factory, steps)
    opened.connection.close()

    expect(steps.load).not.toHaveBeenCalled()
    expect(opened.outdated).toBe(true)
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it('rejects with what the load threw, the database left at its version', async () => {
    const factory = freshFactory()
    await seedAt(factory, 2)
    const offline = new TypeError('offline')
    const before = await databaseDump(factory)

    await expect(
      openWith(
        factory,
        onDemand(() => Promise.reject(offline)),
      ),
    ).rejects.toBe(offline)
    expect(await databaseDump(factory)).toEqual(before)
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it.each([
    ['one step short', PRODUCTION_MIGRATIONS.slice(0, DATABASE_DATA_VERSION - 1)],
    ['one step over', migrationsUpTo(DATABASE_DATA_VERSION + 1)],
    ['a gap', [...PRODUCTION_MIGRATIONS.slice(0, 2), ...PRODUCTION_MIGRATIONS.slice(3)]],
  ])('fails the open when the loaded steps have %s', async (_label, loaded) => {
    const factory = freshFactory()
    await seedAt(factory, 2)
    const before = await databaseDump(factory)

    await expect(
      openWith(
        factory,
        onDemand(() => Promise.resolve(loaded)),
      ),
    ).rejects.toThrow(MigrationListError)
    expect(await databaseDump(factory)).toEqual(before)
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it('opens current when another tab upgraded the database during the load', async () => {
    const factory = freshFactory()
    await seedAt(factory, 2)
    const steps = onDemand(async () => {
      ;(await openWith(factory, PRODUCTION_MIGRATIONS)).connection.close()
      return PRODUCTION_MIGRATIONS
    })

    const opened = await openWith(factory, steps)
    opened.connection.close()

    expect(steps.load).toHaveBeenCalledTimes(1)
    expect(opened.outdated).toBe(false)
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it('runs every step from nothing when another tab deleted the database during the load', async () => {
    const factory = freshFactory()
    await seedAt(factory, 2)
    const eagerFactory = freshFactory()
    ;(await openWith(eagerFactory, PRODUCTION_MIGRATIONS)).connection.close()
    const steps = onDemand(async () => {
      await deleteDatabase(factory, DATABASE)
      return PRODUCTION_MIGRATIONS
    })

    const opened = await openWith(factory, steps)
    opened.connection.close()

    expect(opened.outdated).toBe(false)
    expect(await databaseDump(factory)).toEqual(await databaseDump(eagerFactory))
  })
})

/** A kept session's facts: nothing pinned, favored, commented or kept beyond its phrases. */
const PLAIN: KeptSessionFacts = {
  pinned: false,
  favorites: [],
  comment: '',
  playedNotesKept: true,
  presets: BUILT_IN_PRESETS,
}

/** A recorded session's records as the current encoder writes them. */
function currentRecords() {
  return encodeKeptSession(
    historyOf(recordedKeptSession('bb-tenor', 2).phrases(), 'bb-tenor'),
    PLAIN,
    TEST_APP_VERSION,
  )
}

/** The session's stored values as a tab at data version 2, 3, 4 or 5 kept them. */
function storedAt(version: number): StoredKeptSession {
  if (version === 2 || version === 3) return v2Session(currentRecords())
  if (version === 4) return v4Session(currentRecords())
  if (version === 5) return storedRecords(currentRecords())
  throw new Error(`Fixture setup: no session shape for data version ${version}.`)
}

describe('the port without steps given', () => {
  // @test-link [[module_database_upgrade_step_loading]]
  it.each([2, 3, 4, 5])(
    'opens a database at data version %i with the same records as every production step given',
    async (version) => {
      /** A database at `version` holding the session, opened through the port. */
      const opened = async (migrations?: readonly MigrationStep[]) => {
        const factory = freshFactory()
        const seeding = await openStoragePort({
          factory,
          appVersion: TEST_APP_VERSION,
          migrations: PRODUCTION_MIGRATIONS.slice(0, version),
        })
        await seeding.apply(sessionWrites({ key: 'kept', stored: storedAt(version) }))
        const port = await openStoragePort({
          factory,
          appVersion: OPENING_APP_VERSION,
          ...(migrations === undefined ? {} : { migrations }),
        })
        return { status: port.status(), dump: await databaseDump(factory) }
      }

      const onDemandOpen = await opened()
      const eagerOpen = await opened(PRODUCTION_MIGRATIONS)

      expect(onDemandOpen.status).toBe('ready')
      expect(onDemandOpen).toEqual(eagerOpen)
    },
    60_000,
  )
})
