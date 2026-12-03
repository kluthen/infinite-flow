/**
 * The sound library's loader: one per page. It starts the library chunk's dynamic import (once),
 * holds the library's state, sets the library up on an audio context (once per context, started
 * as a session starts, or as its parts first ask once the library is ready, and never awaited),
 * and opens each session's view of the library: latched at the session's first backing note for
 * the backing, asked anew by its parts. Nothing here waits: Start stays synchronous.
 */

import type {
  SessionSoundLibrary,
  SoundLibraryContextPort,
  SoundLibraryInstance,
  SoundLibraryModule,
  SoundLibrarySessions,
} from './sound-library-ports'

/** The library's state: loading until its chunk has loaded, then ready, or failed for good. */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[rule_parts_unavailable_without_sound_library]]
export type SoundLibraryState = 'loading' | 'ready' | 'failed'

/**
 * The loader's seams: `importLibrary` starts the library chunk's dynamic import (production:
 * `import('./sound-library')`), and `reportFailure` reports the error of a failed import or setup
 * (production: the browser's `reportError`), so a failure is never silent.
 */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryLoaderDependencies {
  readonly importLibrary: () => Promise<SoundLibraryModule>
  readonly reportFailure: (error: unknown) => void
}

/** The page's one sound-library loader. */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryLoader extends SoundLibrarySessions {
  /** The library's state now. */
  state(): SoundLibraryState
  /** Call `listener` with each new state; returns the call that stops it. */
  onStateChange(listener: (state: SoundLibraryState) => void): () => void
  /** Start the chunk's import; later calls do nothing. */
  load(): void
}

/**
 * The loader's state as the screen reads it, read-only: the state now and its changes. The mix's
 * part switches show the parts unavailable from it; nothing that holds it loads the library or
 * opens a session on it.
 */
// @spec-link [[rule_parts_unavailable_without_sound_library]]
export type SoundLibraryStatus = Pick<SoundLibraryLoader, 'state' | 'onStateChange'>

/** One context's setup: pending, then ended with its instance and when it ended, or failed. */
type ContextSetup =
  | { readonly status: 'pending' }
  | { readonly status: 'ended'; readonly instance: SoundLibraryInstance; readonly since: number }
  | { readonly status: 'failed' }

/**
 * Build a loader, loading and with nothing imported yet. `load()` starts the import once; it
 * resolving makes the loader ready, it rejecting makes it failed. `openSession(context)`, called
 * at session start, starts the setup on `context` when the loader is ready and none was started on
 * it, synchronously and without awaiting it, and returns a view whose first `atPhraseOne()`
 * latches that setup's instance if it has ended by then, `undefined` otherwise (always `undefined`
 * when the loader was not ready at session start). The view's `forParts()` answers from the
 * loader's state and the context's setup at each call, starting that setup once the loader is
 * ready. A failed import or setup is reported through `reportFailure` and leaves the loader failed
 * until the page is reloaded; the view's `reportFailure` reports through it too.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[rule_session_start_never_waits_for_sound_library]]
// @spec-link [[rule_parts_unavailable_without_sound_library]]
// @spec-link [[module_accompaniment_part_playback]]
export function createSoundLibraryLoader(deps: SoundLibraryLoaderDependencies): SoundLibraryLoader {
  let state: SoundLibraryState = 'loading'
  let library: SoundLibraryModule | null = null
  let loadStarted = false
  const listeners = new Set<(state: SoundLibraryState) => void>()
  const setups = new WeakMap<SoundLibraryContextPort, { current: ContextSetup }>()

  /** Move to `next` and tell every listener; failed is final. */
  function enter(next: SoundLibraryState): void {
    if (state === next || state === 'failed') return
    state = next
    listeners.forEach((listener) => listener(next))
  }

  /** Report `error` and leave the loader failed. */
  function fail(error: unknown): void {
    deps.reportFailure(error)
    enter('failed')
  }

  /** Start the import once; its result makes the loader ready or failed. */
  function load(): void {
    if (loadStarted) return
    loadStarted = true
    deps.importLibrary().then(
      (loaded) => {
        library = loaded
        enter('ready')
      },
      (error: unknown) => fail(error),
    )
  }

  /**
   * The setup on `context`, started now if none was: the library's `setUp` runs synchronously
   * here (a synchronous throw counts as a failed setup), its end or failure recorded on settling.
   */
  function setupOn(loaded: SoundLibraryModule, context: SoundLibraryContextPort) {
    const existing = setups.get(context)
    if (existing !== undefined) return existing
    const setup: { current: ContextSetup } = { current: { status: 'pending' } }
    setups.set(context, setup)
    new Promise<SoundLibraryInstance>((resolve) => resolve(loaded.setUp(context))).then(
      (instance) => {
        setup.current = { status: 'ended', instance, since: context.currentTime }
      },
      (error: unknown) => {
        setup.current = { status: 'failed' }
        fail(error)
      },
    )
    return setup
  }

  /** The setup ended on `context`, if any: started now when the loader is ready and none was. */
  function endedOn(context: SoundLibraryContextPort) {
    if (library === null) return undefined
    const { current } = setupOn(library, context)
    return current.status === 'ended' ? current : undefined
  }

  /** A session's view: the backing's answer latched at its first `atPhraseOne()`. */
  function openSession(context: SoundLibraryContextPort): SessionSoundLibrary {
    const readyAtStart = state === 'ready'
    if (readyAtStart) endedOn(context)
    let latched: { readonly instance: SoundLibraryInstance | undefined } | null = null
    return {
      atPhraseOne: () => {
        latched ??= { instance: readyAtStart ? endedOn(context)?.instance : undefined }
        return latched.instance
      },
      forParts: () => (state === 'failed' ? 'failed' : endedOn(context)),
      reportFailure: deps.reportFailure,
    }
  }

  return {
    state: () => state,
    onStateChange: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    load,
    openSession,
  }
}

/**
 * Start `loader`'s load once the page is idle after its first paint: `whenIdle` calls its
 * callback then (production: an animation frame, then `requestIdleCallback`).
 */
// @spec-link [[module_sound_library_loading]]
export function loadWhenIdle(
  loader: Pick<SoundLibraryLoader, 'load'>,
  whenIdle: (callback: () => void) => void,
): void {
  whenIdle(() => loader.load())
}
