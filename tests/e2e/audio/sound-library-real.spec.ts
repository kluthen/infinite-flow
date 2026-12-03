/**
 * The sound library in real Chromium (the workspace harness with `?audio=real`, port 4175), its
 * state chosen with `?soundLibrary=`: ready, the real library is set up on the app's one audio
 * context as the session starts (its worklet module added once, no other context made) and sounds
 * the whole backing; loading, Start starts at once and the backing stays on its oscillators for
 * the session; failed to load or failed to set up, the loader ends failed and the session plays
 * the oscillator backing. It waits on real audio time.
 */
import { expect, test, type Page } from '@playwright/test'

import { openHarness } from '../harness-open'
import { WORKSPACE_HARNESS_URL } from '../release/harness-helpers'
import {
  BEAT_SECONDS,
  audioNow,
  backingNotes,
  generateShownPhrase,
  queueBacking,
  scheduledClicks,
  startAudio,
  stopAudio,
} from './audio-harness-helpers'

/** The seed of the phrase every run generates. */
const PHRASE_SEED = 42

/** How long to wait on the real audio clock, in milliseconds. */
const CLOCK_TIMEOUT_MS = 15_000

/** How close a scheduled click must fall to its beat, in seconds. */
const ON_THE_BEAT = 1e-6

type LibrarySpyWindow = Window & {
  __librarySpy: { audioContexts: number; offlineContexts: number; modules: string[] }
}

/**
 * Before any page script runs, count every `AudioContext` and `OfflineAudioContext` construction
 * and record every worklet module added to any audio context.
 */
async function installLibrarySpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const spy = { audioContexts: 0, offlineContexts: 0, modules: [] as string[] }
    ;(window as unknown as LibrarySpyWindow).__librarySpy = spy
    const addModule = AudioWorklet.prototype.addModule
    AudioWorklet.prototype.addModule = function (this: AudioWorklet, url: string | URL) {
      spy.modules.push(String(url))
      return addModule.call(this, url)
    }
    window.AudioContext = new Proxy(window.AudioContext, {
      construct(target, args) {
        spy.audioContexts += 1
        return Reflect.construct(target, args) as object
      },
    })
    window.OfflineAudioContext = new Proxy(window.OfflineAudioContext, {
      construct(target, args) {
        spy.offlineContexts += 1
        return Reflect.construct(target, args) as object
      },
    })
  })
}

/** What the library spy recorded. */
function readLibrarySpy(page: Page) {
  return page.evaluate(() => {
    const spy = (window as unknown as LibrarySpyWindow).__librarySpy
    return { ...spy, modules: [...spy.modules] }
  })
}

/** Land on the harness with real audio and the library in `mode`, its API ready. */
async function gotoLibraryHarness(page: Page, mode: WorkspaceHarnessSoundLibraryMode) {
  await openHarness(page, `${WORKSPACE_HARNESS_URL}?audio=real&soundLibrary=${mode}`, {
    ready: () => typeof window.__workspaceHarness?.soundLibrary !== 'undefined',
  })
}

/** The library's state. */
function libraryState(page: Page) {
  return page.evaluate(() => window.__workspaceHarness.soundLibrary.state())
}

/** The notes the real library was asked to play. */
function libraryNotes(page: Page) {
  return page.evaluate(() => window.__workspaceHarness.soundLibrary.libraryNotes())
}

/** The failures the loader reported. */
function libraryFailures(page: Page) {
  return page.evaluate(() => window.__workspaceHarness.soundLibrary.failures())
}

/**
 * Generate the phrase, start a session from the Start click with phrase 1's backing queued, and
 * wait on the audio clock until phrase 1 has played for `seconds`; returns the timeline.
 */
async function playIntoPhraseOne(page: Page, seconds: number) {
  const timeline = await startAudio(page)
  await queueBacking(page, 1)
  await expect
    .poll(() => audioNow(page), { timeout: CLOCK_TIMEOUT_MS })
    .toBeGreaterThan(timeline.countInEndsAt + seconds)
  return timeline
}

// @test-link [[module_sound_library_loading]]
// @test-link [[module_sound_library_voices]]
test('a ready library is set up on the one audio context and sounds the whole backing', async ({
  page,
}) => {
  await installLibrarySpy(page)
  await gotoLibraryHarness(page, 'ready')
  await expect.poll(() => libraryState(page)).toBe('ready')
  await generateShownPhrase(page, PHRASE_SEED)
  expect(await readLibrarySpy(page)).toEqual({ audioContexts: 0, offlineContexts: 0, modules: [] })

  await playIntoPhraseOne(page, 1)

  const spy = await readLibrarySpy(page)
  expect(spy.audioContexts).toBe(1)
  expect(spy.offlineContexts).toBe(0)
  expect(spy.modules).toHaveLength(1)
  expect(new URL(spy.modules[0]!, WORKSPACE_HARNESS_URL).origin).toBe(
    new URL(WORKSPACE_HARNESS_URL).origin,
  )
  expect(spy.modules[0]).toMatch(/drum-kit\.worklet-[\w-]+\.js$/)
  await stopAudio(page)
  const backing = await backingNotes(page)
  const played = await libraryNotes(page)
  expect(backing.length).toBeGreaterThan(0)
  expect(played).toEqual(
    backing.map(({ voice, pitch, at, until }) => ({
      voice: voice === 'chord' ? 'chords' : 'bass',
      pitch,
      at,
      until,
    })),
  )
  expect(await libraryFailures(page)).toEqual([])
})

// @test-link [[rule_session_start_never_waits_for_sound_library]]
// @test-link [[module_sound_library_loading]]
test('a session started while the library loads starts at once and keeps its oscillator backing', async ({
  page,
}) => {
  await installLibrarySpy(page)
  await gotoLibraryHarness(page, 'loading')
  await generateShownPhrase(page, PHRASE_SEED)
  expect(await libraryState(page)).toBe('loading')

  const { startAt, countInEndsAt } = await startAudio(page)
  const [firstClick] = await scheduledClicks(page)
  expect(firstClick).toMatchObject({ at: startAt, accent: true, route: 'count-in' })
  await queueBacking(page, 1)
  await expect
    .poll(() => audioNow(page), { timeout: CLOCK_TIMEOUT_MS })
    .toBeGreaterThan(countInEndsAt + 0.5)
  const countIn = (await scheduledClicks(page)).slice(0, 4)
  expect(countIn).toHaveLength(4)
  countIn.forEach((click, k) => {
    expect(Math.abs(click.at - (startAt + k * BEAT_SECONDS))).toBeLessThanOrEqual(ON_THE_BEAT)
  })
  await page.evaluate(() => window.__workspaceHarness.soundLibrary.finishLoading())
  await expect.poll(() => libraryState(page)).toBe('ready')
  await expect
    .poll(() => audioNow(page), { timeout: CLOCK_TIMEOUT_MS })
    .toBeGreaterThan(countInEndsAt + 1.5)

  expect((await backingNotes(page)).length).toBeGreaterThan(0)
  expect(await libraryNotes(page)).toEqual([])
  expect(await readLibrarySpy(page)).toMatchObject({ audioContexts: 1, modules: [] })
  await stopAudio(page)

  await playIntoPhraseOne(page, 0.5)
  expect((await libraryNotes(page)).length).toBeGreaterThan(0)
  expect(await readLibrarySpy(page)).toMatchObject({ audioContexts: 1, offlineContexts: 0 })
  expect((await readLibrarySpy(page)).modules).toHaveLength(1)
  await stopAudio(page)
})

for (const mode of ['failed', 'setup-fails'] as const) {
  // @test-link [[module_sound_library_loading]]
  // @test-link [[rule_parts_unavailable_without_sound_library]]
  test(`a library that ${mode === 'failed' ? 'fails to load' : 'fails its setup'} ends failed, the session on its oscillator backing`, async ({
    page,
  }) => {
    await installLibrarySpy(page)
    await gotoLibraryHarness(page, mode)
    await generateShownPhrase(page, PHRASE_SEED)

    await playIntoPhraseOne(page, 1)

    expect(await libraryState(page)).toBe('failed')
    expect(await libraryFailures(page)).toHaveLength(1)
    expect((await backingNotes(page)).length).toBeGreaterThan(0)
    expect(await libraryNotes(page)).toEqual([])
    expect(await readLibrarySpy(page)).toMatchObject({ audioContexts: 1, offlineContexts: 0 })
    await stopAudio(page)
  })
}
