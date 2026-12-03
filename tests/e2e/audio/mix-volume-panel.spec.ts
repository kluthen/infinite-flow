/**
 * The Volume panel's eight sliders (v4.0 chunk 9), on the workspace harness's fake audio clock:
 * from bp-tablet-landscape up two columns of four, `Backing volume` to `Rhythm guide volume` then
 * `Thirds volume` to `Drums volume`, the Tab order column by column; one column of eight below.
 * The parts' sliders set the transport's mix, are saved once released and come back after a
 * reload. The rest of the popover is covered by mix-controls.spec.ts.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'

import { audioMix, gotoAudioHarness, mixDesign } from './audio-harness-helpers'
import { gotoStorageHarness, reloadHarness, untilStored } from '../storage/storage-helpers'

/** The panel's eight sliders' names, in the page's order. */
const SLIDER_NAMES = [
  'Backing volume',
  'Click volume',
  'Melody guide volume',
  'Rhythm guide volume',
  'Thirds volume',
  'Counter-melody volume',
  'Fills volume',
  'Drums volume',
] as const

/** The viewports from bp-tablet-landscape up, where the panel has two columns. */
const TWO_COLUMNS = [
  { name: 'desktop', width: 1600, height: 900 },
  { name: 'bp-tablet-landscape', width: 1024, height: 768 },
] as const

/** A phone in landscape, below bp-tablet-landscape: one column. */
const PHONE = { width: 740, height: 360 } as const

/** Two pixel positions this close are the same. */
const SAME_PX = 1

/** The volume popover. */
function panel(page: Page): Locator {
  return page.locator('#mix-volume-popover')
}

/** The slider labelled `name`. */
function slider(page: Page, name: (typeof SLIDER_NAMES)[number]): Locator {
  return page.getByRole('slider', { name, exact: true })
}

/** Open the popover from the toolbar's `Volume`, and wait for it to show. */
async function openPanel(page: Page): Promise<void> {
  await page.locator('.score-toolbar').getByRole('button', { name: 'Volume', exact: true }).click()
  await expect(panel(page)).toBeVisible()
}

/** Each of the panel's field groups' box, in the page's order. */
async function groupBoxes(page: Page) {
  return panel(page)
    .locator(':scope > .field-group')
    .evaluateAll((groups) =>
      groups.map((group) => {
        const box = group.getBoundingClientRect()
        return { left: box.left, top: box.top, bottom: box.bottom, width: box.width }
      }),
    )
}

/** Expect `boxes` stacked in order, one under the next, all at one inline start. */
function expectOneColumn(boxes: readonly { left: number; top: number; bottom: number }[]): void {
  for (const [index, box] of boxes.entries()) {
    expect(Math.abs(box.left - boxes[0]!.left)).toBeLessThanOrEqual(SAME_PX)
    if (index > 0) expect(box.top).toBeGreaterThanOrEqual(boxes[index - 1]!.bottom - SAME_PX)
  }
}

for (const viewport of TWO_COLUMNS) {
  // @test-link [[req_session_audio_mix]]
  // @test-link [[req_accompaniment_parts]]
  test(`at ${viewport.name} the panel shows two columns of four, Tab moving column by column`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await gotoAudioHarness(page)
    await openPanel(page)
    await expect(panel(page)).toHaveClass(/\bmix-volume-panel\b/)
    await expect(panel(page).getByRole('slider')).toHaveCount(8)

    const boxes = await groupBoxes(page)
    expect(boxes).toHaveLength(8)
    const first = boxes.slice(0, 4)
    const second = boxes.slice(4)
    expectOneColumn(first)
    expectOneColumn(second)
    expect(second[0]!.left).toBeGreaterThan(first[0]!.left + first[0]!.width - SAME_PX)
    // Side by side: each row of the second column starts level with the first's.
    for (const [index, box] of second.entries()) {
      expect(Math.abs(box.top - first[index]!.top)).toBeLessThanOrEqual(SAME_PX)
    }

    await expect(slider(page, 'Backing volume')).toBeFocused()
    for (const name of SLIDER_NAMES.slice(1)) {
      await page.keyboard.press('Tab')
      await expect(slider(page, name)).toBeFocused()
    }
    await page.keyboard.press('Tab')
    await expect(panel(page)).toBeHidden()
  })
}

// @test-link [[req_session_audio_mix]]
test('below bp-tablet-landscape the panel shows one column of eight', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await gotoAudioHarness(page)
  await openPanel(page)

  const boxes = await groupBoxes(page)
  expect(boxes).toHaveLength(8)
  expectOneColumn(boxes)
  for (const [index, name] of SLIDER_NAMES.entries()) {
    await expect(panel(page).getByRole('slider').nth(index)).toHaveAccessibleName(name)
  }
})

// @test-link [[req_accompaniment_parts]]
test("each part's slider sets its level in the transport mix, down to silence, while the part is off", async ({
  page,
}) => {
  await page.setViewportSize(TWO_COLUMNS[0])
  await gotoAudioHarness(page)
  const { range, defaults } = await mixDesign(page)
  await openPanel(page)

  for (const [name, volume] of [
    ['Thirds volume', 'thirdsVolume'],
    ['Counter-melody volume', 'counterMelodyVolume'],
    ['Fills volume', 'fillsVolume'],
    ['Drums volume', 'drumsVolume'],
  ] as const) {
    const input = slider(page, name)
    await expect(input).toHaveAttribute('min', '0')
    expect(Number(await input.inputValue())).toBe(defaults[volume])
    await input.focus()
    await page.keyboard.press('Home')
    expect((await audioMix(page))[volume]).toBe(0)
    await page.keyboard.press('End')
    expect((await audioMix(page))[volume]).toBe(range.volumeMax)
  }
  const mix = await audioMix(page)
  expect([mix.thirdsOn, mix.counterMelodyOn, mix.fillsOn, mix.drumsOn]).toEqual([
    false,
    false,
    false,
    false,
  ])
})

// @test-link [[rule_settings_saved_on_change]]
test("a part's volume is saved once its slider is released and comes back after a reload", async ({
  page,
}) => {
  await gotoStorageHarness(page)
  const { range } = await mixDesign(page)
  await openPanel(page)

  await slider(page, 'Thirds volume').focus()
  await page.keyboard.press('Home')
  await slider(page, 'Drums volume').focus()
  await page.keyboard.press('End')
  await untilStored(page, { 'mix.thirdsVolume': 0, 'mix.drumsVolume': range.volumeMax })

  await reloadHarness(page)
  const mix = await audioMix(page)
  expect(mix.thirdsVolume).toBe(0)
  expect(mix.drumsVolume).toBe(range.volumeMax)
  await openPanel(page)
  expect(Number(await slider(page, 'Thirds volume').inputValue())).toBe(0)
  expect(Number(await slider(page, 'Drums volume').inputValue())).toBe(range.volumeMax)
})
