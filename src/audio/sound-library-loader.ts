/**
 * The sound library's loader: one per page. It starts the library chunk's dynamic import (once),
 * holds the library's state, sets the library up on an audio context (once per context, started
 * as a session starts and never awaited), and opens each session's view of the library, latched
 * at the session's first backing note. Nothing here waits: Start stays synchronous.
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

/** One context's setup: pending, then ended with its instance, or failed. */
type ContextSetup =
  | { readonly status: 'pending' }
  | { readonly status: 'ended'; readonly instance: SoundLibraryInstance }
  | { readonly status: 'failed' }

/** The session view of a session started while the library was loading or failed. */
const LOADING_SESSION: SessionSoundLibrary = { atPhraseOne: () => undefined }

/**
 * Build a loader, loading and with nothing imported yet. `load()` starts the import once; it
 * resolving makes the loader ready, it rejecting makes it failed. `openSession(context)`, called
 * at session start, returns the loading-session view unless the loader is ready; when ready, it
 * starts the setup on `context` if none was started on it, synchronously and without awaiting
 * it, and returns a view whose first `atPhraseOne()` latches the setup's instance if it has
 * ended by then, `undefined` otherwise. A failed import or setup is reported through
 * `reportFailure` and leaves the loader failed until the page is reloaded.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[rule_session_start_never_waits_for_sound_library]]
// @spec-link [[rule_parts_unavailable_without_sound_library]]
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
        setup.current = { status: 'ended', instance }
      },
      (error: unknown) => {
        setup.current = { status: 'failed' }
        fail(error)
      },
    )
    return setup
  }

  /** A session's view: loading unless ready now; else latched at its first `atPhraseOne()`. */
  function openSession(context: SoundLibraryContextPort): SessionSoundLibrary {
    if (state !== 'ready' || library === null) return LOADING_SESSION
    const setup = setupOn(library, context)
    let latched: { readonly instance: SoundLibraryInstance | undefined } | null = null
    return {
      atPhraseOne: () => {
        latched ??= {
          instance: setup.current.status === 'ended' ? setup.current.instance : undefined,
        }
        return latched.instance
      },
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
