/**
 * The workspace harness's saved-data seams: the page loads the saved data with the app's own
 * loader (`src/storage-bootstrap.ts`) over the browser's real IndexedDB, before it mounts the app,
 * keeping the port the load opened so a spec can seed records through it and read what is stored.
 *
 * - `?storageLoad=held` holds the load until `window.__workspaceHarnessHeldLoad.release()`, so a
 *   spec can see the page before the load ends: only its background;
 * - `window.__workspaceHarnessHeldLoad.seedVersionOneSessions` (earlier-version-seams.ts), only
 *   while the load is held, opens the database as a v3.0 tab would, at data version 1, and writes
 *   copies of a kept session given as raw data version 1 values, each under its own key and
 *   start, keeping that port open as a v3.0 tab left open: the load's open then upgrades them (the
 *   upgrade measurement, M3, and the carried-over sessions' browser check);
 *   `seedVersionOneSettings`, through the same port, writes raw v3.0 settings records (the
 *   controls and v3.0's `profileSelection`), which the load's open carries over to data version 3;
 *   `seedVersionThreeSessions` does the same as v3.1 would, at data version 3, with copies of a
 *   kept session given as raw data version 2 values, which the load's open carries over to data
 *   version 4 (M3);
 * - `seedSettings` writes settings records through the settings codec, valid or not, for the next
 *   load (the spec reloads the page), Jam's among them; `records` reads a store back;
 * - `seedMyInstrument` writes the my-instrument record through its codec, valid or not, for the
 *   next load;
 * - `seedPresets` writes player preset records through the preset codec, each preset checked by
 *   the preset model, and `seedRawPresets` writes raw records (damaged, under another id, or a
 *   newer version's) straight to IndexedDB, for the next load;
 * - `seedTimingSessions` writes sized kept-session records for the start-up read measurement (M2),
 *   every other one a Jam session with a four-measure doodle when asked (M3, v3.2 chunk 30);
 * - `keyedRecords` reads a store back with each record's key; `pinKeptSession` pins a kept session
 *   the app saved, as the review's pin will, `seedUnreadableKeptSession` writes a kept session
 *   whose session-wide record the codec cannot read, `seedPlayedNotes` keeps a session's played
 *   notes as another tab would, `deleteKeptSession` deletes one, as a deletion made elsewhere
 *   would, `seedKeptSessionCopy` copies one under another key and start, as this version or a
 *   newer one would have written it, and `seedDamagedKeptBody` rewrites a kept session's body so
 *   the codec reads it as unreadable;
 * - `settingsNotReadBack` names each stored settings record the settings codec (Jam's for its own) does not read back
 *   as the value it holds, read as a load reads them all (with the mix design of the page's tokens,
 *   my instrument not loaded, and the built-ins and the stored player presets);
 * - `loadOutcome`, `savingState` and `loadMs` report the load;
 * - `?storageRead=fail` makes every read of the app's port fail, and `?storageRead=slow` delays
 *   each past the start-up wait, so the visit starts from the defaults;
 * - `refuseSaves(kind)` makes the app's port refuse every write, delete and batch, and Delete
 *   everything, as `quota` or `other` (null to stop), `?storageRefuse=quota|other` does so from
 *   the load on (so the load's clean-up of damaged sessions meets it), and `portChanges()` counts
 *   the changes that reached the app's port, refused or not: the write spy;
 * - `refuseKeptSessionReads(on)` makes the app's port refuse each read of a kept session's body as
 *   `other`, so opening a kept session fails while the load's reads go through;
 * - `openNewerVersion()` opens the database as a newer version of the app would, one data version
 *   up: the open tab is outdated at once, and a reload finds data written by a newer version.
 *
 * Seeds go to the port directly, never through the save policy, and at the running app's version.
 * The app's port is the opened port wrapped by these injections; the seeds bypass them.
 */
import {
  browserSavedDataLoad,
  loadSavedData,
  STARTUP_WAIT_MS,
  type SavedDataLoad,
} from '../../../src/storage-bootstrap'
import { DATABASE_NAME } from '../../../src/storage/database'
import { PRODUCTION_MIGRATIONS } from '../../../src/storage/migrations/production-migrations'
import { APP_VERSION } from '../../../src/storage/app-version'
import {
  KEPT_PLAYED_NOTES_DATA_VERSION,
  KEPT_SESSION_BODY_DATA_VERSION,
  KEPT_SESSION_SUMMARY_DATA_VERSION,
} from '../../../src/storage/records/kept-reading'
import { readAudioMixDesign } from '../../../src/audio/audio-mix'
import { decodeJamSettings } from '../../../src/jam/jam-settings'
import { BUILT_IN_PRESETS } from '../../../src/domain/presets/built-in-presets'
import { OFF_CHORD_FAMILIES } from '../../../src/domain/chords/chord-families'
import { makePreset, type Preset } from '../../../src/domain/presets/preset-selection'
import { decodePlayerPresets, encodePresetRecord } from '../../../src/storage/records/preset-record'
import {
  decodeSettings,
  encodeSettingRecord,
  JAM_SETTING_KEYS,
  jamSettingRecords,
  SETTING_KEYS,
  type SettingKey,
  type SettingValue,
} from '../../../src/storage/records/settings-record'
import {
  encodeMyInstrumentRecord,
  MY_INSTRUMENT_RECORD_KEY,
} from '../../../src/storage/records/my-instrument-record'
import type { RecordVersions } from '../../../src/storage/record-envelope'
import type { SavingState } from '../../../src/storage/save-policy'
import {
  browserStorage,
  openStoragePort,
  StorageError,
  type StorageChange,
  type StoragePort,
  type StoreName,
} from '../../../src/storage/storage-port'
import { createEarlierVersionSeeds } from './earlier-version-seams'
import { trackPortCall } from './storage-activity'

/** How the harness runs the load: at once, or held until the spec releases it. */
export type HarnessStorageLoadMode = 'immediate' | 'held'

/** The load mode the page URL asks for; an unknown value throws. */
export function harnessStorageLoadMode(search: string): HarnessStorageLoadMode {
  const value = new URLSearchParams(search).get('storageLoad')
  if (value === null) return 'immediate'
  if (value === 'held') return 'held'
  throw new Error(`Workspace harness: ?storageLoad=${value} is not a load mode (held)`)
}

/** How the app's port reads: as the browser does, failing every read, or slower than the wait. */
export type HarnessStorageReadMode = 'real' | 'fail' | 'slow'

/** The read mode the page URL asks for; an unknown value throws. */
export function harnessStorageReadMode(search: string): HarnessStorageReadMode {
  const value = new URLSearchParams(search).get('storageRead')
  if (value === null) return 'real'
  if (value === 'fail' || value === 'slow') return value
  throw new Error(`Workspace harness: ?storageRead=${value} is not a read mode (fail, slow)`)
}

/** The refusal the page URL asks the app's port to make from the load on; none by default. */
export function harnessStorageRefusal(search: string): 'quota' | 'other' | null {
  const value = new URLSearchParams(search).get('storageRefuse')
  if (value === null) return null
  if (value === 'quota' || value === 'other') return value
  throw new Error(`Workspace harness: ?storageRefuse=${value} is not a refusal (quota, other)`)
}

/** How far past the start-up wait a slow read ends, in milliseconds. */
const SLOW_READ_PAST_WAIT_MS = 1000

/** The injections on the app's port, set by the spec. */
interface PortInjections {
  readonly readMode: HarnessStorageReadMode
  refusal: 'quota' | 'other' | null
  /** Each read of a kept session's body is refused. */
  keptReadsRefused: boolean
  changes: number
}

/**
 * The app's port over `real`: each read failed or delayed per the read mode, a kept
 * session's body read refused while those reads are, each change (Delete everything included)
 * counted, then refused when a refusal is set; every call counted in flight for the storage
 * activity (storage-activity.ts) until it settles.
 */
function injectedPort(real: StoragePort, injections: PortInjections): StoragePort {
  const read = async <T>(operation: () => Promise<T>, store?: StoreName): Promise<T> => {
    if (injections.readMode === 'fail') throw new StorageError('other', 'read failed (harness)')
    if (injections.keptReadsRefused && store === 'sessionBodies') {
      throw new StorageError('other', 'kept session read refused (harness)')
    }
    if (injections.readMode === 'slow') {
      await new Promise((resolve) => setTimeout(resolve, STARTUP_WAIT_MS + SLOW_READ_PAST_WAIT_MS))
    }
    return operation()
  }
  const change = async (operation: () => Promise<void>): Promise<void> => {
    injections.changes += 1
    if (injections.refusal !== null) {
      throw new StorageError(injections.refusal, 'save refused (harness)')
    }
    return operation()
  }
  return {
    ...real,
    read: (store, key) => trackPortCall(() => read(() => real.read(store, key), store)),
    readAll: (store) => trackPortCall(() => read(() => real.readAll(store))),
    readKeyed: (store) => trackPortCall(() => read(() => real.readKeyed(store))),
    readKeys: (store) => trackPortCall(() => read(() => real.readKeys(store))),
    write: (store, key, record) =>
      trackPortCall(() => change(() => real.write(store, key, record))),
    delete: (store, key) => trackPortCall(() => change(() => real.delete(store, key))),
    apply: (changes) => trackPortCall(() => change(() => real.apply(changes))),
    deleteEverything: () => trackPortCall(() => change(() => real.deleteEverything())),
    estimate: () => trackPortCall(() => real.estimate()),
    persisted: () => trackPortCall(() => real.persisted()),
    persist: () => trackPortCall(() => real.persist()),
  }
}

/** A no-op migration step one data version above the code's: a newer app's upgrade. */
const NEWER_VERSION_STEP = { toVersion: PRODUCTION_MIGRATIONS.length + 1, migrate: () => {} }

/** The harness's saved data: its load, and the spec's API over the port it opened. */
export interface HarnessStorage {
  /** Run the load (once the spec releases it, when held); resolves with what the app mounts. */
  readonly load: () => Promise<SavedDataLoad>
  readonly api: WorkspaceHarnessStorageApi
}

/** How many kept sessions one seeding batch writes. */
const TIMING_BATCH = 50

/**
 * A four-measure quantized doodle as a Jam session's body keeps it, its longest: a sixteenth note
 * on every tick, captured at 120 BPM.
 */
const TIMING_DOODLE = Object.freeze({
  quantized: {
    measureCount: 4,
    notes: Array.from({ length: 64 }, (_, tick) => ({
      startTick: tick,
      lengthTicks: 1,
      pitch: 60 + (tick % 12),
    })),
  },
  captureTempo: 120,
})

/**
 * A sized kept session for the start-up read measurement: its summary and its body; a
 * Jam session (`jam`) holds the Jam mark with no decline and, in its body, the four-measure
 * doodle and a fresh Jam's played-notes clock.
 */
function timingSession(index: number, bodyBytes: number, jam: boolean): StorageChange[] {
  const key = `timing-${String(index).padStart(4, '0')}`
  const summary = {
    dataVersion: KEPT_SESSION_SUMMARY_DATA_VERSION,
    appVersion: APP_VERSION,
    startedAt: Date.UTC(2026, 0, 1) + index * 60_000,
    lengthSeconds: 600,
    phraseCount: 75,
    presetLabel: 'Jazz',
    instrument: { id: 'bb-tenor', displayName: 'B-flat tenor saxophone' },
    startingTempo: 120,
    tempoReached: 120,
    pinned: index > 0,
    favoritesCount: 3,
    comment: 'x'.repeat(500),
    playedNotesKept: false,
    recordedByAppVersion: APP_VERSION,
    sessionSeed: index,
    ...(jam ? { isJam: true, suggestionDeclined: false } : { isJam: false }),
  }
  const body = {
    dataVersion: KEPT_SESSION_BODY_DATA_VERSION,
    appVersion: APP_VERSION,
    phrases: ['x'.repeat(bodyBytes)],
    ...(jam
      ? { doodle: TIMING_DOODLE, playedNotesClock: { doodleFirstBarline: 2, phraseOneStart: 14 } }
      : {}),
  }
  return [
    { kind: 'write', store: 'sessionSummaries', key, record: summary },
    { kind: 'write', store: 'sessionBodies', key, record: body },
  ]
}

/** A value with every object's keys sorted, so equal values compare equal as JSON. */
function canonical(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value
  if (Array.isArray(value)) return value.map(canonical)
  const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
  return Object.fromEntries(entries.map(([key, field]) => [key, canonical(field)]))
}

/** Whether two stored or decoded values are the same value. */
function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))
}

/**
 * Write `changes` straight to the app's IndexedDB database, opened at the version it has
 * (no upgrade, so no tab turns outdated), in one transaction: for records the port refuses to
 * write, a newer version's.
 */
async function writeRaw(
  changes: readonly { readonly store: StoreName; readonly key: string; readonly record: unknown }[],
): Promise<void> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('open failed'))
  })
  try {
    const transaction = database.transaction(
      [...new Set(changes.map((change) => change.store))],
      'readwrite',
    )
    for (const { store, key, record } of changes) transaction.objectStore(store).put(record, key)
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('write failed'))
    })
  } finally {
    database.close()
  }
}

/** The value a decoded set of settings holds at one record key. */
function decodedAt(settings: object, key: string): unknown {
  return key.split('.').reduce<unknown>((value, name) => {
    if (typeof value !== 'object' || value === null) return undefined
    return (value as Record<string, unknown>)[name]
  }, settings)
}

/**
 * The key of each settings record the codec does not read back as the value it holds:
 * the records are decoded together, as a load decodes them, the preset selection judged against
 * the built-ins and `playerPresets`, and each record's value compared with the decoded value at
 * its key. A record with no string key is reported as `(no key)`.
 */
function notReadBack(records: readonly unknown[], playerPresets: readonly Preset[]): string[] {
  const decoded = decodeSettings(records, {
    mixDesign: readAudioMixDesign(getComputedStyle(document.documentElement)),
    myInstrumentLoaded: false,
    presets: [...BUILT_IN_PRESETS, ...playerPresets],
  })
  // Jam's settings are decoded by Jam's code, from session mode's values for their first ones.
  const jam = decodeJamSettings(jamSettingRecords(records), decoded.controls).settings
  return records.flatMap((record) => {
    const { key, value } = (record ?? {}) as { key?: unknown; value?: unknown }
    if (typeof key !== 'string') return ['(no key)']
    const read = key.startsWith('jam.') ? decodedAt(jam, key.slice(4)) : decodedAt(decoded, key)
    return sameValue(read, value) ? [] : [key]
  })
}

/** The harness's saved data, loaded in `mode`, its port refusing changes as `refusal`. */
export function createHarnessStorage(
  mode: HarnessStorageLoadMode,
  readMode: HarnessStorageReadMode,
  refusal: 'quota' | 'other' | null = null,
): HarnessStorage {
  const production = browserSavedDataLoad()
  const injections: PortInjections = {
    readMode,
    refusal,
    keptReadsRefused: false,
    changes: 0,
  }
  // The newer app's port, kept open as a newer tab would keep it.
  let newerPort: StoragePort | null = null
  let port: StoragePort | null = null
  let loaded: SavedDataLoad | null = null
  let policyState: (() => SavingState) | null = null
  let loadMs: number | null = null
  let held = mode === 'held'
  // Refused once the load is released or the app's port has opened.
  const earlierSeeds = createEarlierVersionSeeds(() => held && port === null)

  /** The port the load opened; throws before it has opened. */
  function openedPort(): StoragePort {
    if (port === null) throw new Error('Workspace harness: the storage port has not opened yet')
    return port
  }

  /** What the load gave; throws before it has ended. */
  function finishedLoad(): SavedDataLoad {
    if (loaded === null) throw new Error('Workspace harness: the load has not ended yet')
    return loaded
  }

  /** Wait for the spec's release, publishing it and the held-load seed, when held. */
  function released(): Promise<void> {
    if (mode === 'immediate') return Promise.resolve()
    return new Promise((resolve) => {
      /** End the hold, refusing the earlier versions' seeds from now on; run the load. */
      const release = (): void => {
        held = false
        resolve()
      }
      window.__workspaceHarnessHeldLoad = { release, ...earlierSeeds }
    })
  }

  /** Run the app's load, timed, keeping the port it opens, even late. */
  async function load(): Promise<SavedDataLoad> {
    await released()
    const startedAt = performance.now()
    const result = await loadSavedData({
      ...production,
      openPort: async () => {
        port = await production.openPort()
        return injectedPort(port, injections)
      },
    })
    loadMs = performance.now() - startedAt
    loaded = result
    void result.savePolicy.then((policy) => {
      policyState = () => policy.state()
    })
    return result
  }

  /** Write one settings record per entry through the settings codec, valid or not. */
  async function seedSettings(values: Readonly<Record<string, unknown>>): Promise<void> {
    const target = openedPort()
    for (const [key, value] of Object.entries(values)) {
      if (![...SETTING_KEYS, ...JAM_SETTING_KEYS].includes(key as SettingKey)) {
        throw new Error(`Workspace harness: "${key}" names no setting`)
      }
      // A seeded value may be invalid on purpose: the load must refuse it, so it is not checked.
      const record = encodeSettingRecord(
        key as SettingKey,
        value as SettingValue<SettingKey>,
        APP_VERSION,
      )
      await target.write('settings', key, record)
    }
  }

  /**
   * Write the my-instrument record built from `input` through its codec, valid or not:
   * the codec takes the fields unchecked, so a spec can seed one the load must refuse.
   */
  async function seedMyInstrument(input: WorkspaceHarnessMyInstrumentInput): Promise<void> {
    const record = encodeMyInstrumentRecord(input, APP_VERSION)
    await openedPort().write('instrument', MY_INSTRUMENT_RECORD_KEY, record)
  }

  /**
   * Write one player preset record per preset through the preset codec, under its id,
   * each preset first built by the preset model, which refuses an invalid one; a preset given no
   * Seventh chords level is seeded at Off.
   */
  async function seedPresets(presets: readonly WorkspaceHarnessPresetInput[]): Promise<void> {
    const changes = presets.map((input): StorageChange => {
      // Plain JSON from the spec, checked field by field by the preset model, its level included.
      const { chordFamilies = OFF_CHORD_FAMILIES, ...fields } = input
      const preset = makePreset({ ...(fields as unknown as Preset), chordFamilies } as Preset)
      const record = encodePresetRecord(preset, APP_VERSION)
      return { kind: 'write', store: 'presets', key: preset.id, record }
    })
    await openedPort().apply(changes)
  }

  /** Write `entries` to the `presets` store as given, straight to IndexedDB. */
  async function seedRawPresets(entries: readonly WorkspaceHarnessRawRecord[]): Promise<void> {
    await writeRaw(entries.map(({ key, record }) => ({ store: 'presets', key, record })))
  }

  /** Write `count` sized kept sessions, in batches. */
  async function seedTimingSessions(
    count: number,
    bodyBytes: number,
    halfJam = false,
  ): Promise<void> {
    if (!Number.isInteger(count) || count < 0 || !Number.isInteger(bodyBytes) || bodyBytes < 0) {
      throw new Error(`Workspace harness: seedTimingSessions(${count}, ${bodyBytes}) is invalid`)
    }
    const target = openedPort()
    for (let first = 0; first < count; first += TIMING_BATCH) {
      const last = Math.min(count, first + TIMING_BATCH)
      const changes: StorageChange[] = []
      for (let index = first; index < last; index++) {
        changes.push(...timingSession(index, bodyBytes, halfJam && index % 2 === 1))
      }
      await target.apply(changes)
    }
  }

  /** Rewrite a kept session's session-wide record as pinned; throws when there is none. */
  async function pinKeptSession(key: string): Promise<void> {
    const target = openedPort()
    const summary: unknown = await target.read('sessionSummaries', key)
    if (typeof summary !== 'object' || summary === null) {
      throw new Error(`Workspace harness: no kept session is stored under "${key}"`)
    }
    const pinned: RecordVersions & { readonly pinned: true } = {
      ...(summary as RecordVersions),
      pinned: true,
    }
    await target.write('sessionSummaries', key, pinned)
  }

  /** A kept session under `key` whose session-wide record no codec reads, and a body. */
  async function seedUnreadableKeptSession(key: string): Promise<void> {
    const summary: RecordVersions & { readonly startedAt: string } = {
      dataVersion: KEPT_SESSION_SUMMARY_DATA_VERSION,
      appVersion: APP_VERSION,
      startedAt: 'not a time',
    }
    const body: RecordVersions & { readonly phrases: readonly unknown[] } = {
      dataVersion: KEPT_SESSION_BODY_DATA_VERSION,
      appVersion: APP_VERSION,
      phrases: [],
    }
    await openedPort().apply([
      { kind: 'write', store: 'sessionSummaries', key, record: summary },
      { kind: 'write', store: 'sessionBodies', key, record: body },
    ])
  }

  /**
   * A played-notes record of one note under `key`, and the session-wide record stored
   * there, if it has a `playedNotesKept` field, saying they are kept; in one batch.
   */
  async function seedPlayedNotes(key: string): Promise<void> {
    const target = openedPort()
    const note = { pitch: 60, velocity: 64, onset: 0.5, release: 0.8 }
    const playedNotes: RecordVersions & { readonly notes: readonly unknown[] } = {
      dataVersion: KEPT_PLAYED_NOTES_DATA_VERSION,
      appVersion: APP_VERSION,
      notes: [note],
    }
    const changes: StorageChange[] = [
      { kind: 'write', store: 'playedNotes', key, record: playedNotes },
    ]
    const summary: unknown = await target.read('sessionSummaries', key)
    if (typeof summary === 'object' && summary !== null && 'playedNotesKept' in summary) {
      // A seed at the running app's version, over the summary as stored.
      const kept: RecordVersions & { readonly playedNotesKept: true } = {
        ...summary,
        dataVersion: KEPT_SESSION_SUMMARY_DATA_VERSION,
        appVersion: APP_VERSION,
        playedNotesKept: true,
      }
      changes.push({ kind: 'write', store: 'sessionSummaries', key, record: kept })
    }
    await target.apply(changes)
  }

  /**
   * Copy the kept session stored under `from` (its session-wide record and body) under
   * `key`, its start set to `startedAt`; with `newer`, as a newer version would have written it:
   * one data version up, with a field this version does not know, written past the port.
   */
  async function seedKeptSessionCopy(
    from: string,
    key: string,
    { startedAt, newer }: { readonly startedAt: number; readonly newer: boolean },
  ): Promise<void> {
    const target = openedPort()
    const [summary, body]: unknown[] = await Promise.all([
      target.read('sessionSummaries', from),
      target.read('sessionBodies', from),
    ])
    if (
      typeof summary !== 'object' ||
      summary === null ||
      typeof body !== 'object' ||
      body === null
    ) {
      throw new Error(`Workspace harness: no kept session is stored under "${from}"`)
    }
    const summaryVersion = newer ? { dataVersion: KEPT_SESSION_SUMMARY_DATA_VERSION + 1 } : {}
    const bodyVersion = newer ? { dataVersion: KEPT_SESSION_BODY_DATA_VERSION + 1 } : {}
    const unknownField = newer ? { keptByNewerVersion: 'a field this version does not know' } : {}
    const copiedSummary = {
      ...(summary as RecordVersions),
      ...summaryVersion,
      ...unknownField,
      startedAt,
    }
    const copiedBody = { ...(body as RecordVersions), ...bodyVersion }
    if (newer) {
      await writeRaw([
        { store: 'sessionSummaries', key, record: copiedSummary },
        { store: 'sessionBodies', key, record: copiedBody },
      ])
      return
    }
    await target.apply([
      { kind: 'write', store: 'sessionSummaries', key, record: copiedSummary },
      { kind: 'write', store: 'sessionBodies', key, record: copiedBody },
    ])
  }

  /**
   * Rewrite the body of the kept session under `key` with phrases the codec refuses, its
   * envelope current, so the session reads as damaged at its opening; throws when none is stored.
   */
  async function seedDamagedKeptBody(key: string): Promise<void> {
    const target = openedPort()
    const body: unknown = await target.read('sessionBodies', key)
    if (typeof body !== 'object' || body === null) {
      throw new Error(`Workspace harness: no kept session body is stored under "${key}"`)
    }
    const damaged: RecordVersions & { readonly phrases: string } = {
      ...(body as RecordVersions),
      phrases: 'not phrases',
    }
    await target.write('sessionBodies', key, damaged)
  }

  return {
    load,
    api: {
      seedSettings,
      seedDamagedKeptBody,
      seedMyInstrument,
      seedPresets,
      seedRawPresets,
      seedTimingSessions,
      pinKeptSession,
      seedUnreadableKeptSession,
      seedPlayedNotes,
      seedKeptSessionCopy,
      deleteKeptSession: (key) =>
        openedPort().apply(
          (['sessionSummaries', 'sessionBodies', 'playedNotes'] as const).map((store) => ({
            kind: 'delete',
            store,
            key,
          })),
        ),
      records: async (store) => [...(await openedPort().readAll(store))],
      keyedRecords: async (store) => [...(await openedPort().readKeyed(store))],
      settingsNotReadBack: async () => {
        const [records, presets] = await Promise.all([
          openedPort().readAll('settings'),
          openedPort().readKeyed('presets'),
        ])
        return notReadBack(records, decodePlayerPresets(presets))
      },
      refuseSaves: (kind) => {
        injections.refusal = kind
      },
      refuseKeptSessionReads: (on) => {
        injections.keptReadsRefused = on
      },
      portChanges: () => injections.changes,
      openNewerVersion: async () => {
        if (newerPort !== null) throw new Error('Workspace harness: a newer version is open')
        newerPort = await openStoragePort({
          ...browserStorage(),
          appVersion: `${APP_VERSION}-newer`,
          migrations: [...PRODUCTION_MIGRATIONS, NEWER_VERSION_STEP],
        })
        if (newerPort.status() !== 'ready') {
          throw new Error(`Workspace harness: the newer version opened ${newerPort.status()}`)
        }
      },
      loadOutcome: () => finishedLoad().outcome,
      savingState: () => (policyState === null ? null : policyState()),
      loadMs: () => {
        if (loadMs === null) throw new Error('Workspace harness: the load has not ended yet')
        return loadMs
      },
    },
  }
}
