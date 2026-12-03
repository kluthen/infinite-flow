/**
 * The four part switches while the sound library is unavailable (v4.0 chunk 9), on the workspace
 * harness, the library's chunk chosen with `?soundLibrary=`: failed, the switches are disabled,
 * read off and are described by `mix-parts-note`, the parts' sliders staying live and the other
 * four switches usable; the player's saved on-choices are never rewritten and come back on a load
 * where the library loads; still loading, nothing shows; and a failure during a session (the
 * real library's setup failing as the session starts, `?audio=real&soundLibrary=setup-fails`)
 * changes nothing on screen until the session ends, then shows, the session kept with its parts
 * off.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'

import { WORKSPACE_HARNESS_URL } from '../release/harness-helpers'
import { audioMix, audioNow, generateShownPhrase } from './audio-harness-helpers'
import { sessionAction, sessionState } from '../session/session-helpers'
import { harnessReady, storedSettings, untilStored } from '../storage/storage-helpers'

/** The note's words. */
const NOTE_TEXT = "Their sounds didn't load. Check that you're online, then reload the page."

/** The part switches' names, in their order. */
const PART_NAMES = ['Thirds', 'Counter-melody', 'Fills', 'Drums'] as const

/** The other four switches' names. */
const OTHER_NAMES = ['Backing', 'Click', 'Melody guide', 'Rhythm guide'] as const

/** A laptop-sized window, from bp-tablet-landscape up. */
const DESKTOP = { width: 1280, height: 900 } as const

/** The seed of the phrase the session test generates. */
const PHRASE_SEED = 42

/** How long to wait on the real audio clock, in milliseconds. */
const CLOCK_TIMEOUT_MS = 20_000

/** The part switch named `name`. */
function partSwitch(page: Page, name: (typeof PART_NAMES)[number]): Locator {
  return page
    .getByRole('group', { name: 'Accompaniment parts', exact: true })
    .getByRole('button', { name, exact: true })
}

/** The parts' note. */
function partsNote(page: Page): Locator {
  return page.locator('.mix-controls > .mix-parts-note')
}

/** Land on the harness with `search`, at a laptop's size, its controller loaded. */
async function gotoHarness(page: Page, search = ''): Promise<void> {
  await page.setViewportSize(DESKTOP)
  await page.goto(`${WORKSPACE_HARNESS_URL}${search}`)
  await harnessReady(page)
}

/** The sound library's state now. */
function libraryState(page: Page): Promise<string> {
  return page.evaluate(() => window.__workspaceHarness.soundLibrary.state())
}

/** Expect the four part switches unavailable: disabled, off, dark, described by the note. */
async function expectUnavailable(page: Page): Promise<void> {
  await expect(partsNote(page)).toBeVisible()
  await expect(partsNote(page)).toHaveText(NOTE_TEXT)
  await expect(partsNote(page)).toHaveClass(/\bfield-note\b/)
  const noteId = await partsNote(page).getAttribute('id')
  expect(noteId).toBeTruthy()
  for (const name of PART_NAMES) {
    const button = partSwitch(page, name)
    await expect(button).toBeDisabled()
    await expect(button).toHaveAttribute('aria-pressed', 'false')
    await expect(button).toHaveText(`${name} off`)
    await expect(button).toHaveAttribute('aria-describedby', noteId!)
    await expect(button).toHaveAccessibleDescription(NOTE_TEXT)
    await expect(button.locator('.part-light')).not.toHaveClass(/is-lit/)
  }
}

/** Expect the four part switches usable, no note shown. */
async function expectUsable(page: Page): Promise<void> {
  await expect(partsNote(page)).toHaveCount(0)
  for (const name of PART_NAMES) {
    await expect(partSwitch(page, name)).toBeEnabled()
    await expect(partSwitch(page, name)).not.toHaveAttribute('aria-describedby')
  }
}

// @test-link [[rule_parts_unavailable_without_sound_library]]
test('with the library failed, the part switches are unavailable at Idle, the note under the second row', async ({
  page,
}) => {
  await gotoHarness(page, '?soundLibrary=failed')
  expect(await libraryState(page)).toBe('failed')

  await expectUnavailable(page)
  const placed = await partsNote(page).evaluate((note) => {
    const previous = note.previousElementSibling
    return (
      previous !== null &&
      previous.matches('.mix-row') &&
      previous.querySelector('.mix-parts') !== null
    )
  })
  expect(placed).toBe(true)
  const rows = await page.locator('.mix-controls > .mix-row').nth(1).boundingBox()
  const note = await partsNote(page).boundingBox()
  expect(note!.y).toBeGreaterThanOrEqual(rows!.y + rows!.height - 1)
  for (const name of OTHER_NAMES) {
    await expect(
      page.locator('.score-toolbar').getByRole('button', { name, exact: true }),
    ).toBeEnabled()
  }

  await partSwitch(page, 'Thirds').click({ force: true })
  expect((await audioMix(page)).thirdsOn).toBe(false)

  await page.locator('.score-toolbar').getByRole('button', { name: 'Volume', exact: true }).click()
  const thirds = page.getByRole('slider', { name: 'Thirds volume', exact: true })
  await expect(thirds).toBeEnabled()
  await thirds.focus()
  await page.keyboard.press('Home')
  expect((await audioMix(page)).thirdsVolume).toBe(0)
})

// @test-link [[rule_parts_unavailable_without_sound_library]]
// @test-link [[rule_saved_setting_is_players_choice]]
test("the player's saved part switches are never rewritten, and come back where the library loads", async ({
  page,
}) => {
  await gotoHarness(page)
  await partSwitch(page, 'Thirds').click()
  await partSwitch(page, 'Drums').click()
  await untilStored(page, { 'mix.thirdsOn': true, 'mix.drumsOn': true })

  await gotoHarness(page, '?soundLibrary=failed')
  await expectUnavailable(page)
  const mix = await audioMix(page)
  expect([mix.thirdsOn, mix.counterMelodyOn, mix.fillsOn, mix.drumsOn]).toEqual([
    true,
    false,
    false,
    true,
  ])
  expect(await storedSettings(page)).toMatchObject({ 'mix.thirdsOn': true, 'mix.drumsOn': true })

  await gotoHarness(page, '?soundLibrary=ready')
  await expectUsable(page)
  await expect(partSwitch(page, 'Thirds')).toHaveAttribute('aria-pressed', 'true')
  await expect(partSwitch(page, 'Counter-melody')).toHaveAttribute('aria-pressed', 'false')
  await expect(partSwitch(page, 'Fills')).toHaveAttribute('aria-pressed', 'false')
  await expect(partSwitch(page, 'Drums')).toHaveAttribute('aria-pressed', 'true')
})

// @test-link [[rule_session_start_never_waits_for_sound_library]]
test('while the library loads nothing shows, and the part switches are usable', async ({
  page,
}) => {
  await gotoHarness(page, '?soundLibrary=loading')
  expect(await libraryState(page)).toBe('loading')

  await expectUsable(page)
  await partSwitch(page, 'Fills').click()
  await expect(partSwitch(page, 'Fills')).toHaveAttribute('aria-pressed', 'true')
  expect((await audioMix(page)).fillsOn).toBe(true)

  await page.evaluate(() => window.__workspaceHarness.soundLibrary.finishLoading())
  await expect.poll(() => libraryState(page)).toBe('ready')
  await expectUsable(page)
})

// @test-link [[rule_parts_unavailable_without_sound_library]]
// @test-link [[rule_saved_setting_is_players_choice]]
test('a failure during a session changes nothing on screen until the session ends, then shows', async ({
  page,
}) => {
  await gotoHarness(page, '?audio=real&soundLibrary=setup-fails&pregeneration=off')
  expect(await libraryState(page)).toBe('ready')
  await partSwitch(page, 'Thirds').click()
  await expectUsable(page)

  await generateShownPhrase(page, PHRASE_SEED)
  await expect(sessionAction(page)).toBeEnabled()
  await sessionAction(page).click()
  await expect(sessionAction(page)).toHaveText('Stop')
  await expect.poll(() => libraryState(page)).toBe('failed')
  // Two frames on, the screen has had every chance to change: it has not.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
  await expectUsable(page)
  await expect(partSwitch(page, 'Thirds')).toHaveAttribute('aria-pressed', 'true')

  // Into phrase 1 on the real audio clock, so the session is kept as it ends.
  const phraseOneAt = await page.evaluate(() => window.__workspaceHarness.audio.phraseStartsAt(1))
  await expect
    .poll(() => audioNow(page), { timeout: CLOCK_TIMEOUT_MS })
    .toBeGreaterThan(phraseOneAt + 1)
  expect((await sessionState(page)).phase).toBe('running')
  await expectUsable(page)

  await sessionAction(page).click()
  await expect.poll(async () => (await sessionState(page)).phase).toBe('idle')

  await expectUnavailable(page)
  expect((await sessionState(page)).lastHistoryPartsOn).toEqual([])
  expect((await audioMix(page)).thirdsOn).toBe(true)
})
