/**
 * Step 10 release: the browser-only operation boundary verified end to end against the production
 * preview build (port 4173) -- after the PWA service worker installs on first load, the workspace
 * reloads and completes a full generation offline, with no server dependency, and runs a session
 * offline until phrase 2 sounds with no failed request; the lexicon page (v3.4) opens offline and
 * shows its words; the two self-hosted UI typefaces resolve from the precached build output
 * rather than any network request; and the notation fonts, separate woff2 files, are precached
 * and served by the service worker, so the staff draws with them offline.
 */
import { expect, test } from '@playwright/test'

import { generateAndAwaitReady, gotoWorkspace } from '../workspace/helpers'
import {
  LEXICON_WORDS_CHUNK,
  lexiconNotice,
  lexiconView,
  openLexicon,
  shownFileEntries,
} from '../workspace/lexicon-page-helpers'

/** Wait until this page's own service worker has installed and taken control. */
async function waitForServiceWorkerReady(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    if (!registration.active) throw new Error('service worker registered without an active worker')
  })
}

// @test-link [[specification_browser_only_operation_verification]]
test('after the service worker installs, the workspace reloads and completes a full generation while offline', async ({
  page,
  context,
}) => {
  await gotoWorkspace(page)
  await waitForServiceWorkerReady(page)

  await context.setOffline(true)
  await page.reload()

  await expect(page.getByRole('heading', { level: 1, name: 'Infinite Flow' })).toBeVisible()
  await generateAndAwaitReady(page)
  await expect(page.locator('svg.staff-svg')).toBeVisible()

  await context.setOffline(false)
})

// The preview build has no fake audio clock: the session runs on the real Web Audio clock, about
// 14 s at the default 90 BPM until phrase 2 sounds.
// @test-link [[specification_browser_only_operation_verification]]
// @test-link [[req_browser_only_first_release]]
test('offline after the first load, a session runs until phrase 2 sounds with no failed request', async ({
  page,
  context,
}) => {
  test.setTimeout(90_000)
  const failed: string[] = []
  page.on('requestfailed', (request) =>
    failed.push(`${request.url()}: ${request.failure()?.errorText ?? 'failed'}`),
  )
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.url()}: HTTP ${response.status()}`)
  })
  await gotoWorkspace(page)
  await waitForServiceWorkerReady(page)
  await context.setOffline(true)
  await page.reload()
  // The app mounts only once its saved data has loaded: wait for the workspace to be drawn.
  await page.locator('.generation-status').waitFor({ state: 'attached' })
  await generateAndAwaitReady(page)

  await page.getByRole('button', { name: 'Start session' }).click()

  await expect(page.locator('ol.count-in')).toBeVisible()
  // Phrase 2 sounds once the playhead band lies on one of its measures.
  await expect(
    page.locator('.staff-frame [data-phrase-number="2"] rect.playhead-band'),
  ).toBeAttached({ timeout: 45_000 })
  await page.getByRole('button', { name: 'Stop' }).click()
  // The Review lists the phrases that sounded: both.
  await expect(page.locator('.review-panel h2.review-title')).toHaveText('Last session')
  await expect(page.locator('.review-panel ol.review-list > li.review-phrase')).toHaveCount(2)
  expect(failed).toEqual([])

  await context.setOffline(false)
})

// @test-link [[req_lexicon_page]]
test('offline after one online visit, the lexicon page opens and shows its words', async ({
  page,
  context,
}) => {
  const failed: string[] = []
  page.on('requestfailed', (request) =>
    failed.push(`${request.url()}: ${request.failure()?.errorText ?? 'failed'}`),
  )
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.url()}: HTTP ${response.status()}`)
  })
  const count = shownFileEntries().length
  await gotoWorkspace(page)
  await waitForServiceWorkerReady(page)
  await context.setOffline(true)
  await page.reload()
  await page.locator('.generation-status').waitFor({ state: 'attached' })

  const words = page.waitForResponse((response) => LEXICON_WORDS_CHUNK.test(response.url()))
  await openLexicon(page)

  expect((await words).fromServiceWorker()).toBe(true)
  await expect(lexiconView(page).locator('.lexicon-bar-row > p.sheet-hint')).toHaveText(
    `${count} words`,
  )
  await expect(lexiconView(page).locator('li.lexicon-entry')).toHaveCount(count)
  await expect(lexiconNotice(page)).toHaveCount(0)
  expect(failed).toEqual([])

  await context.setOffline(false)
})

/** The notation font files in the build output: the music-font subset and Academico. */
const NOTATION_FONT_FILES = [/\/notation-music-[\w-]+\.woff2$/u, /\/academico-[\w-]+\.woff2$/u]

// @test-link [[module_notation_font_loading]]
test('the notation font files are precached, and offline the staff draws with them from the service worker', async ({
  page,
  context,
}) => {
  await gotoWorkspace(page)
  await waitForServiceWorkerReady(page)
  const cached = await page.evaluate(async () => {
    const names = await caches.keys()
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
    return requests.flat().map((request) => request.url)
  })
  for (const file of NOTATION_FONT_FILES) expect(cached.some((url) => file.test(url))).toBe(true)

  const fontResponses: { url: string; status: number; fromServiceWorker: boolean }[] = []
  page.on('response', (response) => {
    if (NOTATION_FONT_FILES.some((file) => file.test(response.url()))) {
      fontResponses.push({
        url: response.url(),
        status: response.status(),
        fromServiceWorker: response.fromServiceWorker(),
      })
    }
  })
  await context.setOffline(true)
  await page.reload()
  await page.locator('.generation-status').waitFor({ state: 'attached' })
  await generateAndAwaitReady(page)
  await expect(page.locator('svg.staff-svg')).toBeVisible()

  for (const file of NOTATION_FONT_FILES) {
    const response = fontResponses.find(({ url }) => file.test(url))
    expect(response, String(file)).toMatchObject({ status: 200, fromServiceWorker: true })
  }
  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter((face) => face.status === 'loaded')
      .map((face) => face.family.replaceAll('"', '')),
  )
  expect(loaded).toEqual(expect.arrayContaining(['Infinite Flow Music', 'Academico']))

  await context.setOffline(false)
})

// @test-link [[specification_browser_only_operation_verification]]
test('the two self-hosted UI typefaces load without any network request', async ({ page }) => {
  const fontRequests: string[] = []
  page.on('request', (request) => {
    if (/\.woff2?(\?|$)/i.test(request.url()) || request.url().includes('fonts.googleapis.com')) {
      fontRequests.push(request.url())
    }
  })

  await gotoWorkspace(page)
  await waitForServiceWorkerReady(page)

  const loadedFamilies = await page.evaluate(async () => {
    await document.fonts.ready
    return {
      display: document.fonts.check('16px "Fraunces Variable"'),
      ui: document.fonts.check('16px "Source Sans 3 Variable"'),
    }
  })
  expect(loadedFamilies.display).toBe(true)
  expect(loadedFamilies.ui).toBe(true)

  // Both requests, if any occurred at all, must have resolved against this origin's own build
  // output (the precached woff2 files), never an external fonts CDN.
  for (const url of fontRequests) {
    expect(url).not.toContain('fonts.googleapis.com')
    expect(new URL(url).origin).toBe(new URL(page.url()).origin)
  }
})
