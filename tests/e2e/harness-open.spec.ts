// @lint-ignore-atd test tooling: the bounded open of tests/e2e/harness-open.ts; no business rule
/**
 * The bounded harness open (tests/e2e/harness-open.ts): a dead URL and a page that never becomes
 * ready both fail within the bound, their error naming the URL, the bound and the network and
 * page log; one failed boot request is retried once, a second fails. Playwright cannot abort a
 * request with `net::ERR_NETWORK_CHANGED`, so the retry is driven with `net::ERR_CONNECTION_RESET`
 * through the helper's `retryOn` option.
 */
import { expect, test, type Page } from '@playwright/test'

import { HARNESS_OPEN_BOUND_MS, openHarness, reloadUntilReady } from './harness-open'

/** A closed port on the loopback: the connection is refused at once. */
const DEAD_URL = 'http://127.0.0.1:4179/'

/** An origin served only by `page.route`, never by the network. */
const ROUTED_URL = 'http://harness-open.invalid/'

/** The short bound the routed cases use, to keep them fast. */
const SHORT_BOUND_MS = 3_000

/** Scheduling slack on a loaded machine, past the bound. */
const MARGIN_MS = 5_000

/** The error the retry cases inject in place of Chromium's network-changed one. */
const RESET = 'net::ERR_CONNECTION_RESET'

type ReadyWindow = Window & { __ready?: boolean }

/** In the page: the routed page's boot script has run. */
const routedReady = (): boolean => (window as ReadyWindow).__ready === true

/** The document's HTML, its boot script at `/boot.js`. */
const BOOT_PAGE = '<!doctype html><title>harness-open</title><script src="/boot.js"></script>'

/** Serve the routed origin: the document, then `boot.js` setting `__ready`. */
async function routeBootPage(
  page: Page,
  failures: { readonly document?: number; readonly script?: number } = {},
): Promise<{ readonly documents: () => number; readonly scripts: () => number }> {
  let documents = 0
  let scripts = 0
  await page.route(`${ROUTED_URL}boot.js`, async (route) => {
    scripts += 1
    if (scripts <= (failures.script ?? 0)) return route.abort('connectionreset')
    return route.fulfill({ contentType: 'text/javascript', body: 'window.__ready = true' })
  })
  await page.route(ROUTED_URL, async (route) => {
    documents += 1
    if (documents <= (failures.document ?? 0)) return route.abort('connectionreset')
    return route.fulfill({ contentType: 'text/html', body: BOOT_PAGE })
  })
  return { documents: () => documents, scripts: () => scripts }
}

/** Run `open`, returning its rejection's message and how long it took. */
async function rejection(open: () => Promise<void>): Promise<{ message: string; ms: number }> {
  const startedAt = Date.now()
  const error = await open().then(
    () => null,
    (reason: unknown) => reason,
  )
  const ms = Date.now() - startedAt
  if (!(error instanceof Error)) throw new Error('the open resolved; it should have failed')
  return { message: error.message, ms }
}

test('a dead URL fails within the bound, naming the URL and the network error', async ({
  page,
}) => {
  const { message, ms } = await rejection(() => openHarness(page, DEAD_URL, { ready: () => true }))
  expect(ms).toBeLessThan(HARNESS_OPEN_BOUND_MS + MARGIN_MS)
  expect(message).toContain(`Harness open failed: ${DEAD_URL}`)
  expect(message).toContain(`within ${HARNESS_OPEN_BOUND_MS} ms`)
  expect(message).toContain('ERR_CONNECTION_REFUSED')
  expect(message).toContain(
    `request failed: GET ${DEAD_URL} [document] net::ERR_CONNECTION_REFUSED`,
  )
})

test('a page that loads but never becomes ready fails within the bound, with its log', async ({
  page,
}) => {
  await page.route(`${ROUTED_URL}missing.js`, (route) => route.fulfill({ status: 404, body: '' }))
  await page.route(ROUTED_URL, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><title>never ready</title>' +
        "<script>console.error('boot log probe')</script>" +
        "<script>setTimeout(() => { throw new Error('boot error probe') })</script>" +
        '<script src="/missing.js"></script>',
    }),
  )
  const { message, ms } = await rejection(() =>
    openHarness(page, ROUTED_URL, { ready: routedReady, boundMs: SHORT_BOUND_MS }),
  )
  expect(ms).toBeGreaterThanOrEqual(SHORT_BOUND_MS - 100)
  expect(ms).toBeLessThan(SHORT_BOUND_MS + MARGIN_MS)
  expect(message).toContain(
    `Harness open failed: ${ROUTED_URL} not ready within ${SHORT_BOUND_MS} ms`,
  )
  expect(message).toContain('Timeout')
  expect(message).toContain('console error: boot log probe')
  expect(message).toContain('page error: boot error probe')
  expect(message).toContain(`HTTP 404: GET ${ROUTED_URL}missing.js`)
})

test('the retry error on the document opens the URL once more, then the page is ready', async ({
  page,
}) => {
  const served = await routeBootPage(page, { document: 1 })
  await openHarness(page, ROUTED_URL, {
    ready: routedReady,
    boundMs: SHORT_BOUND_MS,
    retryOn: RESET,
  })
  expect(served.documents()).toBe(2)
  expect(await page.evaluate(routedReady)).toBe(true)
})

test('the retry error on a boot script opens the URL once more, without waiting out the bound', async ({
  page,
}) => {
  const served = await routeBootPage(page, { script: 1 })
  const startedAt = Date.now()
  await openHarness(page, ROUTED_URL, { ready: routedReady, boundMs: 10_000, retryOn: RESET })
  expect(Date.now() - startedAt).toBeLessThan(10_000)
  expect(served.documents()).toBe(2)
  expect(served.scripts()).toBe(2)
})

test('a second retry error fails, with both attempts in the log', async ({ page }) => {
  const served = await routeBootPage(page, { document: 2 })
  const { message } = await rejection(() =>
    openHarness(page, ROUTED_URL, { ready: routedReady, boundMs: SHORT_BOUND_MS, retryOn: RESET }),
  )
  expect(served.documents()).toBe(2)
  expect(message).toContain(`${RESET} again after the retry`)
  expect(message).toContain(`navigating once more`)
  expect(message.split(`[document] ${RESET}`)).toHaveLength(3)
})

/**
 * `page` seen through a proxy that counts, per event, the listeners added (`on`) less those
 * removed (`off`).
 */
function countingListeners(page: Page): { readonly page: Page; readonly open: () => object } {
  const open = new Map<string, number>()
  const counted = new Proxy(page, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property)
      if (typeof value !== 'function') return value
      if (property !== 'on' && property !== 'off') return value.bind(target)
      return (event: string, listener: unknown) => {
        open.set(event, (open.get(event) ?? 0) + (property === 'on' ? 1 : -1))
        return value.call(target, event, listener)
      }
    },
  })
  return { page: counted, open: () => Object.fromEntries(open) }
}

test('a reload is bounded and retried the same way, and every listener is removed', async ({
  page,
}) => {
  const noneOpen = { requestfailed: 0, response: 0, pageerror: 0, console: 0 }
  const counting = countingListeners(page)
  await routeBootPage(page)
  await openHarness(counting.page, ROUTED_URL, { ready: routedReady, boundMs: SHORT_BOUND_MS })
  expect(counting.open()).toEqual(noneOpen)

  let scripts = 0
  await page.unroute(`${ROUTED_URL}boot.js`)
  await page.route(`${ROUTED_URL}boot.js`, async (route) => {
    scripts += 1
    if (scripts === 1) return route.abort('connectionreset')
    return route.fulfill({ contentType: 'text/javascript', body: 'window.__ready = true' })
  })
  await reloadUntilReady(counting.page, {
    ready: routedReady,
    boundMs: SHORT_BOUND_MS,
    retryOn: RESET,
  })
  expect(scripts).toBe(2)
  expect(counting.open()).toEqual(noneOpen)

  await page.unroute(ROUTED_URL)
  await page.route(ROUTED_URL, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stuck</title>' }),
  )
  const { message } = await rejection(() =>
    reloadUntilReady(counting.page, { ready: routedReady, boundMs: SHORT_BOUND_MS }),
  )
  expect(message).toContain(
    `Harness reload failed: ${ROUTED_URL} not ready within ${SHORT_BOUND_MS} ms`,
  )
  expect(counting.open()).toEqual(noneOpen)
})
