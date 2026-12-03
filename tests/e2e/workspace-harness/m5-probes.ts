// @lint-ignore-atd measurement tooling (v4.0 measurement M5, the harness's ?m5 page): it records timings; no business rule
/**
 * The M5 page's in-page recorders, installed by the workspace harness's `main.ts` before the app
 * mounts when the URL carries `?m5` (see m5-page.ts):
 *
 * - the transport's main-thread audio work, timed through the audio seams' probe: every scheduler
 *   wake-up (the 25 ms Worker timer's callback, which plans the next 200 ms of sound) and every
 *   phrase queued (`queuePhrase`, which hands a phrase's notes to the transport);
 * - buffered `longtask` and `long-animation-frame` PerformanceObservers, where the browser has
 *   them: every main-thread task or frame of 50 ms or more, with a long frame's longest script;
 * - the page's one AudioContext, kept when the Start click creates it (a wrapped constructor), its
 *   state changes stamped, so its `playbackStats` and latencies can be read.
 *
 * Recording is always on once installed; the page keeps the entries of its own run window.
 */
import type { HarnessAudioWorkKind, HarnessAudioWorkProbe } from './audio-seams'

/** Something timed on the main thread, on the `performance.now()` timeline, in milliseconds. */
export interface TimedSpan {
  readonly start: number
  readonly duration: number
}

/** One piece of the transport's main-thread audio work, timed. */
export interface AudioWorkSpan extends TimedSpan {
  readonly kind: HarnessAudioWorkKind
}

/** One long main-thread task or long animation frame, as its observer reported it. */
export interface LongEntry extends TimedSpan {
  readonly type: 'longtask' | 'long-animation-frame'
  /** A long frame's longest script (`invokerType invoker duration`); empty for a long task. */
  readonly topScript: string
}

/** A state the page's AudioContext entered, stamped on the `performance.now()` timeline. */
export interface ContextStateChange {
  readonly at: number
  readonly state: string
}

/** The M5 page's recorders. */
export interface M5Probes {
  /** The probe the audio seams time the transport's work with. */
  readonly audioWork: HarnessAudioWorkProbe
  readonly workSpans: () => readonly AudioWorkSpan[]
  readonly longEntries: () => readonly LongEntry[]
  readonly longTaskSupported: boolean
  readonly longAnimationFrameSupported: boolean
  /** The page's AudioContext, once the Start click has created it. */
  readonly audioContext: () => AudioContext | null
  readonly contextStateChanges: () => readonly ContextStateChange[]
}

/** Whether the page URL asks for the M5 page: `?m5` (any value). */
export function m5PageRequested(search: string): boolean {
  return new URLSearchParams(search).has('m5')
}

/** A long animation frame's script, as the observer reports it (absent from the DOM typings). */
interface FrameScript {
  readonly duration: number
  readonly invoker: string
  readonly invokerType: string
}

/** The longest of `scripts`, named `invokerType invoker duration`; empty when there is none. */
function longestScript(scripts: readonly FrameScript[]): string {
  const longest = [...scripts].sort((left, right) => right.duration - left.duration)[0]
  return longest === undefined
    ? ''
    : `${longest.invokerType} ${longest.invoker} ${longest.duration.toFixed(0)} ms`
}

/** Observe `type` (buffered) into `entries`, when the browser supports it; whether it does. */
function observeLong(type: LongEntry['type'], entries: LongEntry[]): boolean {
  if (!PerformanceObserver.supportedEntryTypes.includes(type)) return false
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const scripts = (entry as PerformanceEntry & { readonly scripts?: readonly FrameScript[] })
        .scripts
      entries.push({
        type,
        start: entry.startTime,
        duration: entry.duration,
        topScript: scripts === undefined ? '' : longestScript(scripts),
      })
    }
  }).observe({ type, buffered: true })
  return true
}

/**
 * Wrap the page's AudioContext constructor so the context the Start click creates is kept, and
 * each state it enters stamped in `changes`.
 */
function captureAudioContext(
  keep: (context: AudioContext) => void,
  changes: ContextStateChange[],
): void {
  const Original = window.AudioContext
  window.AudioContext = new Proxy(Original, {
    construct(target, args) {
      const context = Reflect.construct(target, args) as AudioContext
      keep(context)
      changes.push({ at: performance.now(), state: context.state })
      context.addEventListener('statechange', () =>
        changes.push({ at: performance.now(), state: context.state }),
      )
      return context
    },
  })
}

/** Install the M5 page's recorders; call before the app mounts and before any Start click. */
export function installM5Probes(): M5Probes {
  const workSpans: AudioWorkSpan[] = []
  const longEntries: LongEntry[] = []
  const stateChanges: ContextStateChange[] = []
  let context: AudioContext | null = null
  captureAudioContext((created) => {
    context = created
  }, stateChanges)
  const longTaskSupported = observeLong('longtask', longEntries)
  const longAnimationFrameSupported = observeLong('long-animation-frame', longEntries)
  return {
    audioWork: {
      timed:
        (kind, work) =>
        (...args) => {
          const start = performance.now()
          try {
            work(...args)
          } finally {
            workSpans.push({ kind, start, duration: performance.now() - start })
          }
        },
    },
    workSpans: () => workSpans,
    longEntries: () => longEntries,
    longTaskSupported,
    longAnimationFrameSupported,
    audioContext: () => context,
    contextStateChanges: () => stateChanges,
  }
}
