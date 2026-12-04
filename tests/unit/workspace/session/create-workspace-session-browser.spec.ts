/**
 * The workspace session's browser ports: `composeWorkspaceSession` carries the injected ports
 * unchanged without using them, and `createWorkspaceSession` builds the browser adapters, loaded on
 * demand, over the page's own `navigator`, `screen`, `document` and `window` (jsdom, with
 * hand-made stand-ins where it has no such API), asking for no lock and adding nothing to the page
 * until a port is used.
 */
import { countingSessionSeeds } from '../../composables/fake-session-seed'
import { countingPresetIds } from '../../components/workspace/quiet-saved-data'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  composeWorkspaceSession,
  createWorkspaceSession,
} from '@/workspace/session/create-workspace-session'
import { makeRequestId } from '@/domain/generation/generation-request'
import { makeSeed } from '@/domain/random/seed'
import { createMidiController } from '@/midi/midi-controller'
import { transportRig } from '../../audio/transport-rig'
import { settableSoundLibraryStatus } from '../../audio/fake-sound-library'
import { createFakeViewportWidth } from '../../composables/fake-viewport-width'
import { createFakeMidiAccess } from '../../midi/fake-midi-access'
import { createFakeSessionBrowser } from '../../session/fake-session-browser'
import { fixedWallClock } from '../../session/session-harness'
import { createFakeFrames } from '../../components/workspace/fake-frames'
import { fakeSavedData } from '../../components/workspace/fake-workspace-dependencies'

vi.mock('@/generation-worker/browser-generation-worker', () => ({
  createBrowserGenerationWorker: vi.fn(() => ({
    postMessage: vi.fn(),
    addEventListener: vi.fn(),
    terminate: vi.fn(),
  })),
}))

/** A jsdom stand-in for `window.matchMedia`, for a window wider than every breakpoint. */
function stubWideWindow(): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      media: query,
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  )
}

/**
 * Give jsdom's navigator a stand-in `wakeLock` whose requests are recorded. Each granted
 * sentinel is an `EventTarget`, as a real `WakeLockSentinel` is, so a test can fire `release`.
 */
function stubWakeLock(): { readonly requests: string[]; readonly sentinels: EventTarget[] } {
  const requests: string[] = []
  const sentinels: EventTarget[] = []
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: (type: string) => {
        requests.push(type)
        const sentinel = Object.assign(new EventTarget(), { release: () => Promise.resolve() })
        sentinels.push(sentinel)
        return Promise.resolve(sentinel)
      },
    },
  })
  return { requests, sentinels }
}

// @test-link [[service_session_controller]]
describe('composeWorkspaceSession: the session browser ports', () => {
  // @test-link [[rule_screen_wake_lock_during_session]]
  // @test-link [[rule_hidden_tab_ends_session]]
  it('carries the injected ports unchanged, asking for no lock and listening to nothing', () => {
    const browser = createFakeSessionBrowser()
    const { rig, transport } = transportRig()
    let counter = 0
    const workspace = composeWorkspaceSession({
      providers: {
        nextRequestId: () => makeRequestId(`browser-spec-${++counter}`),
        nextSeed: () => makeSeed(++counter),
      },
      nextSessionSeed: countingSessionSeeds(),
      nextPresetId: countingPresetIds(),
      viewport: createFakeViewportWidth(),
      generate: vi.fn(),
      prewarmPolicy: 'disabled',
      pregenerationPolicy: 'disabled',
      prewarm: vi.fn(),
      audio: transport,
      soundLibrary: settableSoundLibraryStatus().status,
      midi: createMidiController({
        provider: createFakeMidiAccess(),
        clock: { anchor: () => transport.clockAnchor() },
      }),
      browser,
      sessionClock: {
        createWakeTimer: rig.createExtraWakeTimer,
        wallClock: fixedWallClock,
        frames: createFakeFrames().port,
      },
      logPhraseReplayKey: vi.fn(),
      savedData: fakeSavedData(),
      dispose: () => undefined,
    })

    expect(workspace.browser).toBe(browser)
    expect(browser.wakeLock.log()).toEqual([])
    expect(browser.orientationLock.log()).toEqual([])
    expect(browser.pageVisibility.listenerCount()).toBe(0)
    expect(browser.windowShape.listenerCount()).toBe(0)
    workspace.dispose()
  })
})

// @test-link [[service_session_controller]]
describe('createWorkspaceSession: the browser adapters', () => {
  // jsdom has no idle callbacks; the session's sound-library load waits for one that never comes.
  beforeEach(() => {
    vi.stubGlobal('requestIdleCallback', () => 0)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    Reflect.deleteProperty(navigator, 'wakeLock')
    Reflect.deleteProperty(document, 'visibilityState')
    document.body.replaceChildren()
  })

  // @test-link [[rule_screen_wake_lock_during_session]]
  it("asks the browser's navigator.wakeLock for a screen lock, only when requested", async () => {
    stubWideWindow()
    const browser = stubWakeLock()
    const workspace = createWorkspaceSession({
      prewarmPolicy: 'disabled',
      pregenerationPolicy: 'disabled',
      savedData: fakeSavedData(),
    })
    const ports = await workspace.browser
    expect(browser.requests).toEqual([])

    expect(await ports.wakeLock.request()).toEqual({ kind: 'held' })
    expect(browser.requests).toEqual(['screen'])
    ports.wakeLock.release()
    workspace.dispose()
  })

  // @test-link [[rule_screen_wake_lock_during_session]]
  it("asks again for a wake lock the browser drops while the page's document is visible", async () => {
    stubWideWindow()
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const browser = stubWakeLock()
    const workspace = createWorkspaceSession({
      prewarmPolicy: 'disabled',
      pregenerationPolicy: 'disabled',
      savedData: fakeSavedData(),
    })
    const ports = await workspace.browser

    await ports.wakeLock.request()
    browser.sentinels[0]!.dispatchEvent(new Event('release'))

    expect(browser.requests).toEqual(['screen', 'screen'])
    ports.wakeLock.release()
    workspace.dispose()
  })

  // @test-link [[rule_screen_wake_lock_during_session]]
  // @test-link [[rule_landscape_lock_during_session]]
  it('reads both locks as unsupported in a browser without the APIs, without failing', async () => {
    stubWideWindow()
    expect('wakeLock' in navigator).toBe(false)
    vi.stubGlobal('screen', {})
    const workspace = createWorkspaceSession({
      prewarmPolicy: 'disabled',
      pregenerationPolicy: 'disabled',
      savedData: fakeSavedData(),
    })

    const ports = await workspace.browser

    expect(await ports.wakeLock.request()).toEqual({ kind: 'unsupported' })
    expect(await ports.orientationLock.lock()).toEqual({ kind: 'unsupported' })
    workspace.dispose()
  })

  // @test-link [[rule_hidden_tab_ends_session]]
  it("hears the document's visibilitychange to hidden", async () => {
    stubWideWindow()
    const workspace = createWorkspaceSession({
      prewarmPolicy: 'disabled',
      pregenerationPolicy: 'disabled',
      savedData: fakeSavedData(),
    })
    const ports = await workspace.browser
    let hidden = 0
    ports.pageVisibility.onHidden(() => {
      hidden += 1
    })

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))

    expect(hidden).toBe(1)
    workspace.dispose()
  })

  // @test-link [[rule_session_ends_when_staff_too_small]]
  it("reads the window's width and its probe's small viewport height, adding the probe lazily", async () => {
    stubWideWindow()
    const workspace = createWorkspaceSession({
      prewarmPolicy: 'disabled',
      pregenerationPolicy: 'disabled',
      savedData: fakeSavedData(),
    })
    const ports = await workspace.browser
    expect(document.body.children).toHaveLength(0)

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ width: 0, height: 600 }),
    )
    expect(ports.windowShape.read()).toEqual({
      widthPx: window.innerWidth,
      smallHeightPx: 600,
      remPx: 16,
    })
    expect(document.body.children).toHaveLength(1)
    workspace.dispose()
  })
})
