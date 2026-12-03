/**
 * The accompaniment parts played, on the workspace harness (port 4175), each test from an empty
 * browser context. On the fake audio rig: every part switched on is sent each of its notes at its
 * audio time through the phrase's start and tempo; a part switched off mid-session gets no further
 * note, its on/off gain at 0 and its heard notes gone at once, and a part switched on is sent from
 * its next note; a fresh Jam's parts start with its phrase 1. With `?audio=real`, on the real Web
 * Audio output and the real library: Stop fades the bus and ends the drum kit; a session whose
 * library failed, or whose part's sounds threw, is kept with that part off, its switch left on;
 * and a library ready mid-session lets the parts join at the next phrase start, the backing kept on
 * its oscillators. The fades of every voice and of the reverb's tail at Stop are covered by the
 * unit spec tests/unit/audio/web-audio-session-bus-parts.spec.ts ("ramps every route's fade and
 * every wet fade to silence, and ends the drum kit").
 */
import { expect, test, type Page } from '@playwright/test'

import { WORKSPACE_HARNESS_URL } from '../release/harness-helpers'
import {
  advanceAudioTo,
  audioEvents,
  audioNow,
  generateShownPhrase,
  gotoAudioHarness,
  queueBacking,
  startAudio,
  stopAudio,
  TEMPO,
} from './audio-harness-helpers'
import { gotoJamIdle, jamToRunning, startJamByClick } from '../session/jam-helpers'
import { sessionAction, sessionState } from '../session/session-helpers'

/** The four accompaniment parts, in the arranger's order. */
const PARTS = ['thirds', 'counter-melody', 'fills', 'drums'] as const

/** The seed of the phrase every test generates. */
const PHRASE_SEED = 42

/** How long to wait on the real audio clock, in milliseconds. */
const CLOCK_TIMEOUT_MS = 20_000

/** Two audio times this close are the same time. */
const SAME_TIME = 1e-9

/** A part note as compared: its part, sound, velocity and times. */
interface PlacedPartNote {
  readonly voice: WorkspaceHarnessPartVoice
  readonly sound: WorkspaceHarnessPartSound
  readonly velocity: number
  readonly at: number
  readonly until: number
  readonly phraseAt: number
}

/** Switch every part in `parts` on through the transport. */
async function switchOn(page: Page, parts: readonly WorkspaceHarnessPartVoice[]): Promise<void> {
  await page.evaluate(
    (on) => on.forEach((part) => window.__workspaceHarness.audio.setPartOn(part, true)),
    parts,
  )
}

/** Every part note sent to a bus, in call order. */
function partNotes(page: Page): Promise<readonly WorkspaceHarnessPartNote[]> {
  return page.evaluate(() => window.__workspaceHarness.audio.partNotes())
}

/** When the running session's phrase `phraseNumber` starts. */
function phraseStartsAt(page: Page, phraseNumber: number): Promise<number> {
  return page.evaluate((n) => window.__workspaceHarness.audio.phraseStartsAt(n), phraseNumber)
}

/** The seconds a whole-note fraction `time` lasts at `tempo`, a whole note being four beats. */
function secondsOf(time: { numerator: number; denominator: number }, tempo: number): number {
  return ((time.numerator * 4) / time.denominator) * (60 / tempo)
}

/** The shown phrase's four parts placed independently on the audio clock from `phraseAt`. */
async function expectedParts(page: Page, phraseAt: number, tempo: number) {
  const parts = await page.evaluate(() => window.__workspaceHarness.audio.shownPhraseParts())
  return parts.flatMap(({ voice, notes }) =>
    notes.map((note): PlacedPartNote => ({
      voice,
      sound: note.sound,
      velocity: note.velocity,
      at: phraseAt + secondsOf(note.start, tempo),
      until:
        phraseAt +
        secondsOf(
          {
            numerator:
              note.start.numerator * note.duration.denominator +
              note.duration.numerator * note.start.denominator,
            denominator: note.start.denominator * note.duration.denominator,
          },
          tempo,
        ),
      phraseAt,
    })),
  )
}

/** Part notes in a fixed order: by start, then part, then sound, then velocity. */
function sorted(notes: readonly PlacedPartNote[]): PlacedPartNote[] {
  return [...notes].sort(
    (a, b) =>
      a.at - b.at ||
      a.voice.localeCompare(b.voice) ||
      JSON.stringify(a.sound).localeCompare(JSON.stringify(b.sound)) ||
      a.velocity - b.velocity,
  )
}

/** Expect `actual` to be `expected`, note by note, their times within `SAME_TIME`. */
function expectSameNotes(
  actual: readonly PlacedPartNote[],
  expected: readonly PlacedPartNote[],
): void {
  const got = sorted(actual)
  const want = sorted(expected)
  expect(got).toHaveLength(want.length)
  want.forEach((note, index) => {
    const found = got[index]!
    expect({ voice: found.voice, sound: found.sound, velocity: found.velocity }).toEqual({
      voice: note.voice,
      sound: note.sound,
      velocity: note.velocity,
    })
    expect(Math.abs(found.at - note.at)).toBeLessThanOrEqual(SAME_TIME)
    expect(Math.abs(found.until - note.until)).toBeLessThanOrEqual(SAME_TIME)
    expect(Math.abs(found.phraseAt - note.phraseAt)).toBeLessThanOrEqual(SAME_TIME)
  })
}

/** A recorded part note as compared. */
function placed(note: WorkspaceHarnessPartNote): PlacedPartNote {
  const { voice, sound, velocity, at, until, phraseAt } = note
  return { voice, sound, velocity, at, until, phraseAt }
}

/** Land on the harness with real audio and the library in `mode`, the session controller loaded. */
async function gotoRealHarness(page: Page, mode: WorkspaceHarnessSoundLibraryMode): Promise<void> {
  await page.goto(`${WORKSPACE_HARNESS_URL}?audio=real&soundLibrary=${mode}&pregeneration=off`)
  await page.waitForFunction(() => window.__workspaceHarness?.session.loaded() === true)
}

/** Wait on the real audio clock until it passes `t`. */
async function untilAudioTime(page: Page, t: number): Promise<void> {
  await expect.poll(() => audioNow(page), { timeout: CLOCK_TIMEOUT_MS }).toBeGreaterThan(t)
}

/**
 * Generate the phrase, click `Start session` (a real click, which unlocks the audio) and wait on
 * the real audio clock until phrase 1 has sounded for a second.
 */
async function realSessionIntoPhraseOne(page: Page): Promise<void> {
  await generateShownPhrase(page, PHRASE_SEED)
  await expect(sessionAction(page)).toBeEnabled()
  await sessionAction(page).click()
  await expect(sessionAction(page)).toHaveText('Stop')
  await untilAudioTime(page, (await phraseStartsAt(page, 1)) + 1)
  expect((await sessionState(page)).phase).toBe('running')
}

/** Click Stop and wait until the session's end is recorded, back at Idle. */
async function stopSession(page: Page): Promise<WorkspaceHarnessSessionState> {
  await sessionAction(page).click()
  await expect.poll(async () => (await sessionState(page)).phase).toBe('idle')
  return sessionState(page)
}

/** The transport's mix's four part switches. */
async function partSwitches(page: Page) {
  const mix = await page.evaluate(() => window.__workspaceHarness.audio.mix())
  return {
    thirds: mix.thirdsOn,
    'counter-melody': mix.counterMelodyOn,
    fills: mix.fillsOn,
    drums: mix.drumsOn,
  }
}

// @test-link [[module_accompaniment_part_playback]]
test("a session with every part on plays each part's notes at their audio times", async ({
  page,
}) => {
  await gotoAudioHarness(page)
  await generateShownPhrase(page, PHRASE_SEED)
  await switchOn(page, PARTS)

  await startAudio(page)
  await queueBacking(page, 1)
  const phraseOneAt = await phraseStartsAt(page, 1)
  await advanceAudioTo(page, (await phraseStartsAt(page, 2)) + 0.5)

  const expected = await expectedParts(page, phraseOneAt, TEMPO)
  for (const part of PARTS) expect(expected.some((note) => note.voice === part)).toBe(true)
  const sent = await partNotes(page)
  expect(sent.every((note) => note.sounded)).toBe(true)
  expectSameNotes(sent.map(placed), expected)
})

// @test-link [[rule_part_switch_takes_effect]]
// @test-link [[rule_playing_light_follows_heard_sound]]
test('a part switched off mid-session goes silent at once; switched on, it sounds from its next note', async ({
  page,
}) => {
  await gotoAudioHarness(page)
  await generateShownPhrase(page, PHRASE_SEED)
  await switchOn(page, ['thirds', 'fills', 'drums'])
  await startAudio(page)
  await queueBacking(page, 1)
  await queueBacking(page, 2)
  await advanceAudioTo(page, (await phraseStartsAt(page, 1)) + 2)
  const heardBefore = await page.evaluate(() => window.__workspaceHarness.audio.heardPartNotes())
  expect(heardBefore.notes.some((note) => note.voice === 'drums')).toBe(true)

  const offAt = await audioNow(page)
  await page.evaluate(() => window.__workspaceHarness.audio.setPartOn('drums', false))
  const heardAfter = await page.evaluate(() => window.__workspaceHarness.audio.heardPartNotes())
  expect(heardAfter.notes.some((note) => note.voice === 'drums')).toBe(false)
  const gains = (await audioEvents(page)).filter(
    (event): event is Extract<WorkspaceHarnessAudioEvent, { kind: 'gain' }> =>
      event.kind === 'gain' && event.gain === 'drums-enable',
  )
  expect(gains.at(-1)).toMatchObject({ value: 0, at: offAt })

  const onAt = await audioNow(page)
  await page.evaluate(() => window.__workspaceHarness.audio.setPartOn('counter-melody', true))
  await advanceAudioTo(page, (await phraseStartsAt(page, 3)) + 0.5)

  const sent = await partNotes(page)
  expect(sent.filter((note) => note.voice === 'drums' && note.scheduledAt > offAt)).toEqual([])
  expect(sent.some((note) => note.voice === 'thirds' && note.scheduledAt > offAt)).toBe(true)
  const counterMelody = sent.filter((note) => note.voice === 'counter-melody')
  expect(counterMelody.length).toBeGreaterThan(0)
  expect(counterMelody.every((note) => note.at >= onAt)).toBe(true)
})

// @test-link [[rule_parts_play_from_phrase_one]]
// @test-link [[module_session_start_without_phrase_one]]
test("a fresh Jam's parts start with its phrase 1, none before", async ({ page }) => {
  await gotoJamIdle(page)
  await switchOn(page, PARTS)
  await startJamByClick(page)
  expect(await partNotes(page)).toEqual([])

  const grid = await jamToRunning(page)

  const phraseOneAt = await phraseStartsAt(page, 1)
  expect(Math.abs(phraseOneAt - grid.barline(3))).toBeLessThanOrEqual(SAME_TIME)
  const sent = await partNotes(page)
  expect(sent.length).toBeGreaterThan(0)
  expect(sent.every((note) => note.at >= phraseOneAt && note.phraseAt === phraseOneAt)).toBe(true)
})

// @test-link [[rule_stop_ends_session]]
test("Stop fades the session's bus out and ends the parts' drum kit", async ({ page }) => {
  await page.goto(`${WORKSPACE_HARNESS_URL}?audio=real`)
  await page.waitForFunction(() => typeof window.__workspaceHarness?.audio !== 'undefined')
  await generateShownPhrase(page, PHRASE_SEED)
  await switchOn(page, PARTS)
  const { countInEndsAt } = await startAudio(page)
  await queueBacking(page, 1)
  await untilAudioTime(page, countInEndsAt + 1)
  await expect
    .poll(() => page.evaluate(() => window.__workspaceHarness.soundLibrary.libraryPartNotes()))
    .toContainEqual(expect.objectContaining({ voice: 'drums' }))

  const { fadeEndsAt } = await stopAudio(page)

  const fades = (await audioEvents(page)).filter((event) => event.kind === 'fade')
  expect(fades).toHaveLength(1)
  expect(fades[0]!.at + fades[0]!.duration).toBeCloseTo(fadeEndsAt, 9)
  expect(await page.evaluate(() => window.__workspaceHarness.soundLibrary.drumKitEnds())).toEqual([
    fadeEndsAt,
  ])
  expect(await page.evaluate(() => window.__workspaceHarness.audio.heardPartNotes().notes)).toEqual(
    [],
  )
})

// @test-link [[rule_parts_unavailable_without_sound_library]]
// @test-link [[module_session_end_parts]]
test('a session whose sound library failed is kept with every part off, the switches left on', async ({
  page,
}) => {
  await gotoRealHarness(page, 'failed')
  await switchOn(page, PARTS)

  await realSessionIntoPhraseOne(page)
  const ended = await stopSession(page)

  expect(ended.lastHistoryPartsOn).toEqual([])
  expect(await partSwitches(page)).toEqual({
    thirds: true,
    'counter-melody': true,
    fills: true,
    drums: true,
  })
  expect((await partNotes(page)).some((note) => note.sounded)).toBe(false)
  expect(await page.evaluate(() => window.__workspaceHarness.audio.failedParts())).toEqual(PARTS)
})

// @test-link [[module_session_end_parts]]
// @test-link [[module_accompaniment_part_playback]]
test('a part whose sounds throw mid-session is sent nothing more and kept off', async ({
  page,
}) => {
  await gotoRealHarness(page, 'ready')
  await switchOn(page, PARTS)
  await realSessionIntoPhraseOne(page)
  await expect
    .poll(() => page.evaluate(() => window.__workspaceHarness.soundLibrary.libraryPartNotes()))
    .toContainEqual(expect.objectContaining({ voice: 'drums' }))

  await page.evaluate(() => window.__workspaceHarness.soundLibrary.failPart('drums'))
  await expect
    .poll(() => page.evaluate(() => window.__workspaceHarness.audio.failedParts()), {
      timeout: CLOCK_TIMEOUT_MS,
    })
    .toEqual(['drums'])
  const failedAt = await audioNow(page)
  await untilAudioTime(page, failedAt + 1)
  const ended = await stopSession(page)

  const played = await page.evaluate(() =>
    window.__workspaceHarness.soundLibrary.libraryPartNotes(),
  )
  const drumsSentAfter = (await partNotes(page)).filter(
    (note) => note.voice === 'drums' && note.scheduledAt > failedAt,
  )
  expect(drumsSentAfter.length).toBeGreaterThan(0)
  expect(drumsSentAfter.some((note) => note.sounded)).toBe(false)
  // A drums note sent before the failure was seen may start up to a look-ahead window later.
  expect(played.filter((note) => note.voice === 'drums' && note.at > failedAt + 0.3)).toEqual([])
  expect(ended.lastHistoryPartsOn).toEqual(['thirds', 'counter-melody', 'fills'])
  expect((await partSwitches(page)).drums).toBe(true)
  expect(await page.evaluate(() => window.__workspaceHarness.soundLibrary.failures())).toEqual([
    "Workspace harness: the drums part's sounds fail (failPart)",
  ])
})

// @test-link [[module_accompaniment_part_playback]]
// @test-link [[rule_session_start_never_waits_for_sound_library]]
test('a library ready mid-session lets the parts join at the next phrase start, the backing kept on oscillators', async ({
  page,
}) => {
  await page.goto(`${WORKSPACE_HARNESS_URL}?audio=real&soundLibrary=loading`)
  await page.waitForFunction(() => typeof window.__workspaceHarness?.soundLibrary !== 'undefined')
  await generateShownPhrase(page, PHRASE_SEED)
  await switchOn(page, PARTS)
  const { countInEndsAt } = await startAudio(page)
  await queueBacking(page, 1)
  await untilAudioTime(page, countInEndsAt + 0.5)

  await page.evaluate(() => window.__workspaceHarness.soundLibrary.finishLoading())
  await expect
    .poll(() => page.evaluate(() => window.__workspaceHarness.soundLibrary.state()))
    .toBe('ready')
  await queueBacking(page, 2)
  const phraseTwoAt = await phraseStartsAt(page, 2)
  await untilAudioTime(page, phraseTwoAt + 1)
  await stopAudio(page)

  const sent = await partNotes(page)
  const sounded = sent.filter((note) => note.sounded)
  expect(sent.some((note) => note.phraseAt < phraseTwoAt)).toBe(true)
  expect(sounded.length).toBeGreaterThan(0)
  expect(sounded.every((note) => note.phraseAt === phraseTwoAt)).toBe(true)
  expect(await page.evaluate(() => window.__workspaceHarness.soundLibrary.libraryNotes())).toEqual(
    [],
  )
})
