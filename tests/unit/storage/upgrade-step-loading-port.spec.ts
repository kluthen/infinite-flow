// @vitest-environment node
/**
 * The port over a database whose production upgrade steps are due, when loading them fails or
 * gives steps that do not reach the code's data version: the module of the production steps is
 * replaced by one whose list the test sets, the load failing while none is set.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CREATE_STORES, MigrationListError, type MigrationStep } from '@/storage/database'
import { openStoragePort, StorageError } from '@/storage/storage-port'

import {
  databaseNames,
  freshFactory,
  rawGet,
  sampleRecord,
  TEST_APP_VERSION,
  withRawDatabase,
} from './storage-test-doubles'

/** The steps the replaced module gives; null makes the load fail. */
const loaded = vi.hoisted(() => ({ steps: null as readonly MigrationStep[] | null }))

vi.mock('@/storage/migrations/production-migrations', () => ({
  get PRODUCTION_MIGRATIONS() {
    if (loaded.steps === null) throw new TypeError('the steps failed to load')
    return loaded.steps
  },
}))

/** A database at data version 1 holding a setting, as a v3.0 tab left it. */
async function seedVersion1(factory: IDBFactory): Promise<void> {
  const port = await openStoragePort({
    factory,
    appVersion: TEST_APP_VERSION,
    migrations: [CREATE_STORES],
  })
  await port.write('settings', 'theme', sampleRecord('Dark'))
}

/** The stored database's version and its `meta` record, read raw. */
function databaseState(factory: IDBFactory) {
  return withRawDatabase(factory, async (database) => ({
    version: database.version,
    meta: await rawGet(database, 'meta', 'database'),
  }))
}

beforeEach(() => {
  loaded.steps = null
})

describe('the port when loading the due upgrade steps fails', () => {
  // @test-link [[module_database_upgrade_step_loading]]
  it('is unavailable, reads refused with other, the database left at its version', async () => {
    const factory = freshFactory()
    await seedVersion1(factory)
    const before = await databaseState(factory)

    const port = await openStoragePort({ factory, appVersion: '4.1.0-test' })

    expect(port.status()).toBe('unavailable')
    const refusal = await port.read('settings', 'theme').catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(StorageError)
    expect(refusal).toMatchObject({ kind: 'other' })
    expect(await databaseState(factory)).toEqual(before)
    expect(before.version).toBe(1)
  })

  // @test-link [[module_database_upgrade_step_loading]]
  it('still deletes everything', async () => {
    const factory = freshFactory()
    await seedVersion1(factory)

    const port = await openStoragePort({ factory, appVersion: '4.1.0-test' })
    await port.deleteEverything()

    expect(await databaseNames(factory)).toEqual([])
  })
})

describe('the port when the loaded upgrade steps do not reach the code data version', () => {
  // @test-link [[module_database_upgrade_step_loading]]
  it('fails the open as a configuration defect, the database left at its version', async () => {
    const factory = freshFactory()
    await seedVersion1(factory)
    const before = await databaseState(factory)
    loaded.steps = [CREATE_STORES]

    await expect(openStoragePort({ factory, appVersion: '4.1.0-test' })).rejects.toThrow(
      MigrationListError,
    )
    expect(await databaseState(factory)).toEqual(before)
  })
})
