// @lint-ignore-atd boot plumbing test: when the asset-caching service worker registers; no business rule
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  browserPageIdle,
  scheduleServiceWorkerRegistration,
  SERVICE_WORKER_FALLBACK_MS,
} from '@/service-worker-registration'

/** Fake triggers the test fires by hand. */
function fakeTriggers() {
  let drawStaff: () => void
  const firstStaffDrawn = new Promise<void>((resolve) => {
    drawStaff = resolve
  })
  let idle: () => void
  let timer: () => void
  const timerDelays: number[] = []
  const register = vi.fn()
  scheduleServiceWorkerRegistration({
    register,
    firstStaffDrawn,
    pageIdle: (callback) => {
      idle = callback
    },
    startTimer: (callback, ms) => {
      timer = callback
      timerDelays.push(ms)
    },
  })
  return {
    register,
    timerDelays,
    drawStaff: async () => {
      drawStaff()
      await firstStaffDrawn
      await Promise.resolve()
    },
    idle: () => idle(),
    timer: () => timer(),
  }
}

describe('scheduleServiceWorkerRegistration', () => {
  it('does not register before any trigger, and starts the default fallback timer', () => {
    const triggers = fakeTriggers()
    expect(triggers.register).not.toHaveBeenCalled()
    expect(triggers.timerDelays).toEqual([SERVICE_WORKER_FALLBACK_MS])
  })

  it('registers once the first staff is drawn', async () => {
    const triggers = fakeTriggers()
    await triggers.drawStaff()
    expect(triggers.register).toHaveBeenCalledTimes(1)
  })

  it('registers once the page is idle', () => {
    const triggers = fakeTriggers()
    triggers.idle()
    expect(triggers.register).toHaveBeenCalledTimes(1)
  })

  it('registers once the fallback timer fires', () => {
    const triggers = fakeTriggers()
    triggers.timer()
    expect(triggers.register).toHaveBeenCalledTimes(1)
  })

  it('never registers twice when several triggers fire', async () => {
    const triggers = fakeTriggers()
    triggers.idle()
    await triggers.drawStaff()
    triggers.timer()
    triggers.idle()
    expect(triggers.register).toHaveBeenCalledTimes(1)
  })

  it('uses the given fallback delay', () => {
    const delays: number[] = []
    scheduleServiceWorkerRegistration({
      register: () => {},
      firstStaffDrawn: new Promise<void>(() => {}),
      pageIdle: () => {},
      startTimer: (_callback, ms) => {
        delays.push(ms)
      },
      fallbackMs: 250,
    })
    expect(delays).toEqual([250])
  })
})

/** A stand-in `document` and `window`, with a `load` event the test fires by hand. */
function stubPage(readyState: DocumentReadyState) {
  const loadListeners: (() => void)[] = []
  vi.stubGlobal('document', { readyState })
  vi.stubGlobal('window', {
    addEventListener: (type: string, listener: () => void) => {
      if (type === 'load') loadListeners.push(listener)
    },
  })
  return {
    fireLoad: () => {
      for (const listener of loadListeners) listener()
    },
  }
}

/** Let every pending promise callback run. */
function settlePending(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/** A promise the test settles by hand. */
function deferred() {
  let resolve: () => void
  let reject: (reason: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve: () => resolve(), reject: (reason: unknown) => reject(reason) }
}

describe('browserPageIdle', () => {
  let idleCallbacks: (() => void)[]

  beforeEach(() => {
    idleCallbacks = []
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
      idleCallbacks.push(callback)
      return idleCallbacks.length
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('waits for the window load and the engraver load before asking for an idle period', async () => {
    const page = stubPage('loading')
    const engraver = deferred()
    const callback = vi.fn()
    browserPageIdle(engraver.promise)(callback)

    await settlePending()
    expect(idleCallbacks).toHaveLength(0)

    page.fireLoad()
    await settlePending()
    expect(idleCallbacks).toHaveLength(0)

    engraver.resolve()
    await settlePending()
    expect(idleCallbacks).toHaveLength(1)
    expect(callback).not.toHaveBeenCalled()
    idleCallbacks[0]?.()
    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('does not wait for the load event when the page is already complete', async () => {
    stubPage('complete')
    const callback = vi.fn()
    browserPageIdle(Promise.resolve())(callback)
    await settlePending()
    expect(idleCallbacks).toHaveLength(1)
  })

  it('also goes on when the engraver load rejects', async () => {
    stubPage('complete')
    const engraver = deferred()
    const callback = vi.fn()
    browserPageIdle(engraver.promise)(callback)
    engraver.reject(new Error('chunk fetch failed'))
    await settlePending()
    expect(idleCallbacks).toHaveLength(1)
    idleCallbacks[0]?.()
    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('falls back to a timeout where requestIdleCallback is missing', async () => {
    vi.useFakeTimers()
    stubPage('complete')
    vi.stubGlobal('requestIdleCallback', undefined)
    const callback = vi.fn()
    browserPageIdle(Promise.resolve())(callback)
    await vi.advanceTimersByTimeAsync(999)
    expect(callback).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(callback).toHaveBeenCalledTimes(1)
  })
})
