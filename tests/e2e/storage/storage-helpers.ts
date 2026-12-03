/**
 * Shared helpers for the saved-data specs on the workspace harness (port 4175): seeding settings
 * and my instrument through the harness's storage seam, reading the settings stored (through the
 * seam, or straight from IndexedDB on the production build) and waiting until a change is,
 * reloading so the next load reads them, and recording the controls as the workspace is first
 * drawn, before the browser paints, to compare with what they show later.
 */
import { expect, type Page } from '@playwright/test'

import { openHarness, reloadUntilReady } from '../harness-open'
import { untilStorageIdle } from '../storage-idle'
import { WORKSPACE_HARNESS_URL } from '../release/harness-helpers'

/** Every control's shown value at one moment, and the theme applied to the page. */
export interface ShownControls {
  readonly theme: string | null
  /** Each radiogroup's label with its checked options' text, and its disabled ones. */
  readonly radiogroups: readonly string[]
  /** Each toggle button's text with its pressed state. */
  readonly toggles: readonly string[]
  /** Each spinbutton's label with its value. */
  readonly spinbuttons: readonly string[]
}

/** The page's own reading of its controls, also run inside the first-draw recorder. */
type ShownControlsReader = () => ShownControls

declare global {
  interface Window {
    __firstDraw?: ShownControls
  }
}

/**
 * Read every control's shown value from the page's DOM: checked and disabled radios by
 * group, pressed toggles and spinbutton values, and the theme attribute.
 */
const readShownControls: ShownControlsReader = () => {
  const text = (element: Element): string => (element.textContent ?? '').replace(/\s+/g, ' ').trim()
  const radiogroups = [...document.querySelectorAll('[role="radiogroup"]')].map((group) => {
    const radios = [...group.querySelectorAll('[role="radio"]')]
    const checked = radios.filter((radio) => radio.getAttribute('aria-checked') === 'true')
    const disabled = radios.filter((radio) => radio.hasAttribute('disabled'))
    return `${group.getAttribute('aria-label')}: ${checked.map(text).join('|')} (disabled: ${disabled.map(text).join('|')})`
  })
  const toggles = [...document.querySelectorAll('[aria-pressed]')].map(
    (button) => `${text(button)}: ${button.getAttribute('aria-pressed')}`,
  )
  const spinbuttons = [...document.querySelectorAll('[role="spinbutton"]')].map(
    (spin) => `${spin.getAttribute('aria-label')}: ${spin.getAttribute('aria-valuenow')}`,
  )
  return {
    theme: document.documentElement.getAttribute('data-theme'),
    radiogroups,
    toggles,
    spinbuttons,
  }
}

/** The controls the page shows now. */
export function shownControls(page: Page): Promise<ShownControls> {
  return page.evaluate(`(${readShownControls.toString()})()`) as Promise<ShownControls>
}

/**
 * Before any page script runs, on every load of the page, record the controls at the
 * first DOM change that shows a radiogroup, which is the workspace's first draw, in the same task
 * and so before the browser paints it, into `window.__firstDraw`.
 */
export async function recordFirstDraw(page: Page): Promise<void> {
  await page.addInitScript(`(() => {
    const read = ${readShownControls.toString()}
    const observer = new MutationObserver(() => {
      if (document.querySelector('[role="radiogroup"]') === null) return
      window.__firstDraw = read()
      observer.disconnect()
    })
    observer.observe(document, { childList: true, subtree: true })
  })()`)
}

/** The controls recorded at the workspace's first draw. */
export async function firstDraw(page: Page): Promise<ShownControls> {
  const recorded = await page.evaluate(() => window.__firstDraw ?? null)
  if (recorded === null) throw new Error('the first draw was not recorded')
  return recorded
}

/** In the page: the harness has loaded the saved data, mounted, and built its controller. */
export const sessionLoaded = (): boolean => window.__workspaceHarness?.session.loaded() === true

/** Wait until the harness has loaded the saved data, mounted, and built its controller. */
export async function harnessReady(page: Page): Promise<void> {
  await page.waitForFunction(sessionLoaded)
}

/** Open the harness at `search` and wait until it is ready, within the open bound. */
export async function openStorageHarness(page: Page, search = ''): Promise<void> {
  await openHarness(page, `${WORKSPACE_HARNESS_URL}${search}`, { ready: sessionLoaded })
}

/**
 * Open the harness with its load held (`?storageLoad=held`), within the open bound, and wait
 * until the hold is published: nothing is read or mounted until the spec releases it.
 */
export async function openHeldLoad(page: Page): Promise<void> {
  await openHarness(page, `${WORKSPACE_HARNESS_URL}?storageLoad=held`, {
    ready: () => window.__workspaceHarnessHeldLoad !== undefined,
  })
}

/** Open the harness with `search`, ready. */
export async function gotoStorageHarness(page: Page, search = ''): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openStorageHarness(page, search)
}

/** Seed settings records for the next load, through the harness's storage seam. */
export function seedSettings(page: Page, values: Readonly<Record<string, unknown>>): Promise<void> {
  return page.evaluate((seeded) => window.__workspaceHarness.storage.seedSettings(seeded), values)
}

/**
 * Seed the my-instrument record built from `input` for the next load, through the
 * harness's storage seam and the record's codec; the input is not checked.
 */
export function seedMyInstrument(
  page: Page,
  input: WorkspaceHarnessMyInstrumentInput,
): Promise<void> {
  return page.evaluate(
    (seeded) => window.__workspaceHarness.storage.seedMyInstrument(seeded),
    input,
  )
}

/**
 * Wait until the page's storage is idle (no transaction open, no port call in flight), so no
 * write is cut off; then reload the page, so the load reads what is stored, and wait until it is
 * ready, within the open bound.
 */
export async function reloadHarness(page: Page): Promise<void> {
  await untilStorageIdle(page)
  await reloadUntilReady(page, { ready: sessionLoaded })
}

/** Every stored settings record's value, by its record key, read through the seam. */
export async function storedSettings(page: Page): Promise<Record<string, unknown>> {
  const records = await page.evaluate(() => window.__workspaceHarness.storage.records('settings'))
  return Object.fromEntries(
    records.map((record) => {
      const { key, value } = record as { key: string; value: unknown }
      return [key, value]
    }),
  )
}

/**
 * Wait until the settings store holds each of `expected`'s values under its key, so a
 * reload made next reads the saved change rather than racing its write.
 */
export async function untilStored(
  page: Page,
  expected: Readonly<Record<string, unknown>>,
): Promise<void> {
  await expect.poll(() => storedSettings(page)).toMatchObject(expected)
}

/**
 * Every record of every store of the app's database (its seven data stores and `meta`), by
 * store name, read in the page straight from IndexedDB.
 */
export function databaseRecords(page: Page): Promise<Record<string, unknown[]>> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('infinite-flow')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('open failed'))
    })
    try {
      const stores = [...database.objectStoreNames]
      const transaction = database.transaction(stores)
      const entries = await Promise.all(
        stores.map(
          (store) =>
            new Promise<[string, unknown[]]>((resolve, reject) => {
              const request = transaction.objectStore(store).getAll()
              request.onsuccess = () => resolve([store, request.result as unknown[]])
              request.onerror = () => reject(request.error ?? new Error('read failed'))
            }),
        ),
      )
      return Object.fromEntries(entries)
    } finally {
      database.close()
    }
  })
}

/**
 * The settings stored in the app's database, by record key, read in the page straight
 * from IndexedDB: for the production build (port 4173), which has no harness seam.
 */
export async function databaseSettings(page: Page): Promise<Record<string, unknown>> {
  const { settings = [] } = await databaseRecords(page)
  return Object.fromEntries(
    settings.map((record) => {
      const { key, value } = record as { key: string; value: unknown }
      return [key, value]
    }),
  )
}
