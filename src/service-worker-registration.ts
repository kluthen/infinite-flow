// @lint-ignore-atd boot plumbing: when the asset-caching service worker registers; no business rule

/**
 * When the asset-caching service worker registers. On a first visit, registering downloads the
 * whole precache (the full build, about 2 MB), which would compete for the network with the first
 * staff's path (the app chunks, the engraver chunk, its fonts). So registration waits for the
 * first staff drawn or for the page to be idle, whichever comes first, with a fallback timer so it
 * never waits forever. Nothing about what is precached changes, only when.
 */

/** How long registration waits at most when neither the first staff nor page idle arrives. */
export const SERVICE_WORKER_FALLBACK_MS = 10_000

/** The triggers and actions the scheduler needs, injected so it stays testable. */
export interface ServiceWorkerSchedulingDeps {
  /** Registers the service worker; called exactly once. */
  register: () => void
  /** Resolves once the first staff is drawn. */
  firstStaffDrawn: Promise<void>
  /** Calls back once the page is idle. */
  pageIdle: (callback: () => void) => void
  /** Calls back after the given delay. */
  startTimer: (callback: () => void, ms: number) => void
  /** The fallback delay; `SERVICE_WORKER_FALLBACK_MS` by default. */
  fallbackMs?: number
}

/** Call `register` exactly once, on the first staff drawn, the page idle or the fallback timer. */
export function scheduleServiceWorkerRegistration(deps: ServiceWorkerSchedulingDeps): void {
  let registered = false
  /** Register unless a trigger already did. */
  const registerOnce = (): void => {
    if (registered) return
    registered = true
    deps.register()
  }
  void deps.firstStaffDrawn.then(registerOnce)
  deps.pageIdle(registerOnce)
  deps.startTimer(registerOnce, deps.fallbackMs ?? SERVICE_WORKER_FALLBACK_MS)
}

/** The delay used in place of `requestIdleCallback` where it does not exist (Safari). */
const IDLE_FALLBACK_MS = 1000

/** Resolve once the window `load` event has fired (at once if it already has). */
function windowLoaded(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    window.addEventListener('load', () => resolve(), { once: true })
  })
}

/**
 * Browser "page idle": the window has loaded and the engraver load has settled (either way), then
 * the browser reports an idle period (`requestIdleCallback`, or a 1 s timeout where it is missing).
 */
export function browserPageIdle(engraverLoad: Promise<unknown>): (callback: () => void) => void {
  return (callback) => {
    const settled = new Promise<void>((resolve) => {
      /** Settle on either outcome of the engraver load. */
      const done = (): void => resolve()
      engraverLoad.then(done, done)
    })
    void Promise.all([windowLoaded(), settled]).then(() => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => callback())
      else setTimeout(callback, IDLE_FALLBACK_MS)
    })
  }
}
