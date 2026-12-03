/**
 * The accompaniment parts' playing lights in the score toolbar, on the workspace harness's fake
 * audio clock, from `bp-tablet-landscape` up (below it no light is required or checked): every
 * light is dark at Idle, in the count-in, before a fresh Jam's phrase 1, after Stop and in the
 * Review; a switched-on part's light follows its notes as heard within the playhead's tolerance,
 * held across a silence shorter than one beat and dark after one, so `Drums` stays lit through the
 * phrases; a part switched off mid-session goes dark at once; and the score is the same whichever
 * parts are on. Each light is read once the page has drawn two frames at the clock's time.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'

import { settleFrames } from '../release/harness-helpers'
import { reviewPanel } from '../review/review-helpers'
import {
  PAST_BARLINE as PAST_JAM_BARLINE,
  gotoJamIdle,
  jamGrid,
  playDoodle,
  startJamByClick,
  untilPhraseOneAnswered,
} from '../session/jam-helpers'
import { PAST_BARLINE, readStaff, untilReady } from '../session/rolling-helpers'
import { clockTo } from '../session/session-midi-helpers'
import {
  BEAT,
  DESKTOP,
  gotoSessionHarness,
  readyToStart,
  sessionAction,
  sessionState,
  sessionTimeline,
  startSession,
  toCountInMiddle,
  toRunning,
} from '../session/session-helpers'
import { advanceAudioTo, audioNow } from './audio-harness-helpers'

/** A tablet in landscape, at bp-tablet-landscape (64rem = 1024 px). */
const TABLET = { width: 1024, height: 768 } as const

/** The viewports the lights are required at. */
const VIEWPORTS = [
  { name: 'desktop', size: DESKTOP },
  { name: 'bp-tablet-landscape', size: TABLET },
] as const

/** The part switches' names, in their order, and their parts. */
const PARTS = [
  { name: 'Thirds', part: 'thirds' },
  { name: 'Counter-melody', part: 'counter-melody' },
  { name: 'Fills', part: 'fills' },
  { name: 'Drums', part: 'drums' },
] as const

type PartName = (typeof PARTS)[number]['name']

/** Every light dark, in the switches' order. */
const ALL_DARK = [false, false, false, false]

/** How long before a note's end, as heard, the clock is read so the note is still sounding. */
const BEFORE_END = 0.005

/** The part switch named `name`. */
function partSwitch(page: Page, name: PartName): Locator {
  return page
    .locator('.score-toolbar')
    .getByRole('group', { name: 'Accompaniment parts' })
    .getByRole('button', { name, exact: true })
}

/** Turn the parts named in `names` on, each with a click on its switch. */
async function switchOn(page: Page, names: readonly PartName[]): Promise<void> {
  for (const name of names) {
    await partSwitch(page, name).click()
    await expect(partSwitch(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
}

/** Which lights are lit, in the switches' order, once two frames are drawn at the clock's time. */
async function lights(page: Page): Promise<boolean[]> {
  await settleFrames(page)
  return page
    .locator('.mix-parts .part-light')
    .evaluateAll((found) => found.map((light) => light.classList.contains('is-lit')))
}

/** The lights with only the parts named in `lit` lit. */
function litOnly(...lit: PartName[]): boolean[] {
  return PARTS.map(({ name }) => lit.includes(name))
}

/** The seconds a whole-note fraction lasts at `beat` seconds a beat, a whole note being four beats. */
function secondsOf(time: { numerator: number; denominator: number }, beat: number): number {
  return ((time.numerator * 4) / time.denominator) * beat
}

for (const viewport of VIEWPORTS) {
  // @test-link [[req_part_playing_lights]]
  test.describe(`the playing lights at ${viewport.name} (${viewport.size.width}x${viewport.size.height})`, () => {
    // @test-link [[rule_playing_light_only_while_part_can_sound]]
    // @test-link [[rule_playing_light_steady]]
    test('every light is dark at Idle and in the count-in; Drums on stays lit through the phrases; all dark after Stop and in the Review', async ({
      page,
    }) => {
      test.setTimeout(90_000)
      await gotoSessionHarness(page, viewport.size)
      await readyToStart(page)
      await switchOn(page, ['Drums'])
      expect(await lights(page)).toEqual(ALL_DARK)

      await startSession(page)
      expect(await lights(page)).toEqual(ALL_DARK)
      await toCountInMiddle(page)
      expect(await lights(page)).toEqual(ALL_DARK)
      const { countInEndsAt } = await sessionTimeline(page)
      await advanceAudioTo(page, countInEndsAt - PAST_BARLINE)
      expect(await lights(page)).toEqual(ALL_DARK)

      await untilReady(page, 2)
      await toRunning(page)
      // Through the rest of phrase 1 and into phrase 2, a quarter of a beat at a time.
      const until = countInEndsAt + 20 * BEAT
      for (let at = (await audioNow(page)) + BEAT / 4; at < until; at += BEAT / 4) {
        await advanceAudioTo(page, at)
        expect(await lights(page), `at ${at}`).toEqual(litOnly('Drums'))
      }

      await sessionAction(page).click()
      await expect(reviewPanel(page)).toBeVisible()
      expect(await lights(page)).toEqual(ALL_DARK)
      await advanceAudioTo(page, (await audioNow(page)) + 2)
      expect(await lights(page)).toEqual(ALL_DARK)
    })
  })
}

// @test-link [[req_part_playing_lights]]
// @test-link [[rule_playing_light_only_while_part_can_sound]]
// @test-link [[rule_part_switch_takes_effect]]
test('a light goes dark at once when its part is switched off mid-session, and follows it on again', async ({
  page,
}) => {
  await gotoSessionHarness(page, DESKTOP)
  await readyToStart(page)
  await switchOn(page, ['Drums'])
  await startSession(page)
  await untilReady(page, 2)
  await toRunning(page)
  expect(await lights(page)).toEqual(litOnly('Drums'))

  const offAt = await audioNow(page)
  await partSwitch(page, 'Drums').click()
  expect(await audioNow(page)).toBe(offAt)
  expect(await lights(page)).toEqual(ALL_DARK)
  await advanceAudioTo(page, offAt + 2 * BEAT)
  expect(await lights(page)).toEqual(ALL_DARK)

  await partSwitch(page, 'Drums').click()
  await advanceAudioTo(page, offAt + 4 * BEAT)
  expect(await lights(page)).toEqual(litOnly('Drums'))
})

// @test-link [[req_part_playing_lights]]
// @test-link [[rule_playing_light_follows_heard_sound]]
// @test-link [[rule_playing_light_steady]]
test("the lights follow the parts' notes as heard within the playhead's tolerance, held across a silence shorter than a beat", async ({
  page,
}) => {
  test.setTimeout(120_000)
  await gotoSessionHarness(page, DESKTOP)
  await readyToStart(page)
  const shown = ['Thirds', 'Counter-melody', 'Fills'] as const
  await switchOn(page, shown)
  const arranged = await page.evaluate(() => window.__workspaceHarness.audio.shownPhraseParts())
  await startSession(page)
  expect((await sessionState(page)).sessionTempo).toBe(90)
  await untilReady(page, 2)

  const phraseAt = await page.evaluate(() => window.__workspaceHarness.audio.phraseStartsAt(1))
  const phraseEnds = await page.evaluate(() => window.__workspaceHarness.audio.phraseStartsAt(2))
  const latency = await page.evaluate(() => window.__workspaceHarness.audio.outputLatency())
  // Phrase 1's notes of the parts switched on, as heard: on the audio clock less the latency.
  const notes = arranged
    .filter(({ voice }) => shown.some((name) => PARTS.find((p) => p.name === name)!.part === voice))
    .flatMap(({ voice, notes: partNotes }) =>
      partNotes.map((note) => {
        const at = phraseAt + secondsOf(note.start, BEAT)
        return { voice, at, until: at + secondsOf(note.duration, BEAT) }
      }),
    )
  expect(notes.length).toBeGreaterThan(0)

  // Read each note just after it starts and just before it ends, then just inside and just past
  // one beat after that, every heard time inside phrase 1.
  const samples = [
    ...new Set(
      notes.flatMap(({ at, until }) => {
        const last = Math.max(at + PAST_BARLINE, until - BEFORE_END)
        return [at + PAST_BARLINE, last, last + BEAT - PAST_BARLINE, last + BEAT + PAST_BARLINE]
      }),
    ),
  ]
    .filter((heard) => heard + latency < phraseEnds)
    .sort((a, b) => a - b)

  // The reference: a part is lit at a reading when a reading less than one beat before it, or
  // itself, fell inside one of its notes.
  const expectedAt = (index: number): boolean[] =>
    PARTS.map(({ part }) =>
      samples
        .slice(0, index + 1)
        .some(
          (reading) =>
            samples[index]! - reading < BEAT &&
            notes.some((n) => n.voice === part && n.at <= reading && reading <= n.until),
        ),
    )

  const shownLit = PARTS.map(() => new Set<boolean>())
  for (const [index, heard] of samples.entries()) {
    await advanceAudioTo(page, heard + latency)
    const expected = expectedAt(index)
    expect(await lights(page), `heard at ${heard}`).toEqual(expected)
    expected.forEach((lit, part) => shownLit[part]!.add(lit))
  }
  // Some part was seen both lit and dark in phrase 1.
  expect(shownLit.some((states) => states.size === 2)).toBe(true)
})

// @test-link [[req_part_playing_lights]]
// @test-link [[rule_playing_light_only_while_part_can_sound]]
test("every light is dark before a fresh Jam's phrase 1, and Drums on lights from it", async ({
  page,
}) => {
  test.setTimeout(90_000)
  await gotoJamIdle(page)
  await switchOn(page, ['Drums'])
  await startJamByClick(page)
  expect(await lights(page)).toEqual(ALL_DARK)

  const grid = await jamGrid(page)
  await playDoodle(page, grid, 1)
  await clockTo(page, grid.barline(1) + PAST_JAM_BARLINE)
  expect(await lights(page)).toEqual(ALL_DARK)
  await untilPhraseOneAnswered(page)
  await clockTo(page, grid.barline(3) - PAST_BARLINE)
  expect(await lights(page)).toEqual(ALL_DARK)

  await clockTo(page, grid.barline(3) + 1)
  expect((await sessionState(page)).phase).toBe('running')
  expect(await lights(page)).toEqual(litOnly('Drums'))
})

// @test-link [[rule_parts_never_drawn]]
test('the score is the same with every part on as with every part off', async ({ browser }) => {
  /** Phrase 1's staff one second into it, from a session with the parts named in `names` on. */
  const staffWith = async (names: readonly PartName[]) => {
    const page = await browser.newPage()
    await gotoSessionHarness(page, DESKTOP)
    await readyToStart(page)
    await switchOn(page, names)
    await startSession(page)
    await untilReady(page, 2)
    await toRunning(page)
    const { top, bottom } = await readStaff(page)
    const drawnNotes = await page.locator('.staff-frame [data-note-id]').count()
    await page.close()
    return {
      noteIds: top?.noteIds,
      notes: top?.notes,
      measures: top?.measures,
      bottom: bottom?.key ?? null,
      drawnNotes,
    }
  }

  const off = await staffWith([])
  const on = await staffWith(PARTS.map(({ name }) => name))

  expect(off.noteIds?.length).toBeGreaterThan(0)
  expect(on).toEqual(off)
})
