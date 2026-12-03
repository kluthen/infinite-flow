/**
 * Stand-ins for the sound library's lazy chunk, for the loader and bus specs and the workspace
 * harness: a recording library instance, a dynamic import a test settles by hand, a library module
 * whose setups a test settles by hand, and the four harness modes built from them (ready, loading,
 * failed, setup-fails).
 */

import type {
  SoundLibraryContextPort,
  SoundLibraryInstance,
  SoundLibraryModule,
  SoundLibraryNote,
} from '@/audio/sound-library-ports'
import {
  createSoundLibraryLoader,
  type SoundLibraryLoader,
  type SoundLibraryState,
  type SoundLibraryStatus,
} from '@/audio/sound-library-loader'
import type { ScheduledPartNote } from '@/audio/audio-ports'
import type { LibraryVoiceName } from '@/audio/sound-roles'
import type { WebAudioNodePort } from '@/audio/web-audio-voices'
import type { PartVoice } from '@/domain/backing/accompaniment-part'

/** One note a fake library instance was asked to play, with where its dry and wet sound go. */
export interface FakeLibraryNote {
  readonly voice: LibraryVoiceName
  readonly note: SoundLibraryNote
  readonly dry: WebAudioNodePort
  readonly wet: WebAudioNodePort | undefined
}

/** One accompaniment part's note a fake library instance was asked to play, and where it goes. */
export interface FakeLibraryPartNote {
  readonly note: ScheduledPartNote<PartVoice>
  readonly dry: WebAudioNodePort
  readonly wet: WebAudioNodePort | undefined
}

/**
 * A recording library instance: every note and part note played, every session's end and every
 * reverb connection asked for, and the latest failure callback each part's notes came with. A part
 * named in `failingParts` throws on its notes.
 */
export interface FakeSoundLibraryInstance extends SoundLibraryInstance {
  readonly notes: FakeLibraryNote[]
  readonly partNotes: FakeLibraryPartNote[]
  readonly sessionEnds: (readonly [drums: WebAudioNodePort, at: number])[]
  readonly partFailures: Map<PartVoice, (error: unknown) => void>
  readonly failingParts: Set<PartVoice>
  readonly reverbConnections: (readonly [input: WebAudioNodePort, into: WebAudioNodePort])[]
}

/** A library instance on `context` that records what it is asked and sounds nothing. */
export function createFakeSoundLibraryInstance(
  context: SoundLibraryContextPort,
): FakeSoundLibraryInstance {
  const notes: FakeLibraryNote[] = []
  const partNotes: FakeLibraryPartNote[] = []
  const sessionEnds: (readonly [WebAudioNodePort, number])[] = []
  const partFailures = new Map<PartVoice, (error: unknown) => void>()
  const failingParts = new Set<PartVoice>()
  const reverbConnections: (readonly [WebAudioNodePort, WebAudioNodePort])[] = []
  return {
    context,
    notes,
    partNotes,
    sessionEnds,
    partFailures,
    failingParts,
    reverbConnections,
    playNote: (voice, note, dry, wet) => {
      notes.push({ voice, note: { ...note }, dry, wet })
    },
    playPart: (note, dry, wet, onFailure) => {
      if (failingParts.has(note.voice)) throw new Error(`fake sound library: ${note.voice} failed`)
      partNotes.push({ note, dry, wet })
      if (onFailure) partFailures.set(note.voice, onFailure)
    },
    endSession: (drums, at) => {
      sessionEnds.push([drums, at])
    },
    openDrumKit: () => {
      throw new Error('fake sound library: no test opens a drum kit on the fake instance')
    },
    connectReverb: (input, into) => {
      reverbConnections.push([input, into])
    },
  }
}

/** A promise and the two hands that settle it. */
interface Deferred<T> {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
  readonly reject: (error: Error) => void
}

/** A fresh promise settled only through the returned hands. */
function deferred<T>(): Deferred<T> {
  let resolve: ((value: T) => void) | undefined
  let reject: ((error: Error) => void) | undefined
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  if (resolve === undefined || reject === undefined) throw new Error('deferred: no executor ran')
  return { promise, resolve, reject }
}

/** A library module whose every setup waits for the test to end or fail it. */
export interface ManualSoundLibraryModule {
  readonly module: SoundLibraryModule
  /** The contexts `setUp` was called on, in call order. */
  readonly setUpCalls: readonly SoundLibraryContextPort[]
  /** End the setup started on `context` (its oldest pending one); throws if none is pending. */
  readonly endSetUp: (context: SoundLibraryContextPort) => FakeSoundLibraryInstance
  /** Fail the setup started on `context`; throws if none is pending. */
  readonly failSetUp: (context: SoundLibraryContextPort, error: Error) => void
}

/** A library module whose setups stay pending until `endSetUp` or `failSetUp`. */
export function createManualSoundLibraryModule(): ManualSoundLibraryModule {
  const setUpCalls: SoundLibraryContextPort[] = []
  const pending = new Map<SoundLibraryContextPort, Deferred<SoundLibraryInstance>[]>()

  /** The oldest pending setup on `context`, removed; throws if none is pending. */
  function takePending(context: SoundLibraryContextPort): Deferred<SoundLibraryInstance> {
    const setup = pending.get(context)?.shift()
    if (setup === undefined) throw new Error('fake sound library: no setup pending on that context')
    return setup
  }

  return {
    module: {
      setUp: (context) => {
        setUpCalls.push(context)
        const setup = deferred<SoundLibraryInstance>()
        pending.set(context, [...(pending.get(context) ?? []), setup])
        return setup.promise
      },
    },
    setUpCalls,
    endSetUp: (context) => {
      const instance = createFakeSoundLibraryInstance(context)
      takePending(context).resolve(instance)
      return instance
    },
    failSetUp: (context, error) => takePending(context).reject(error),
  }
}

/** A dynamic import of the library's chunk that a test resolves or rejects by hand. */
export interface ManualLibraryImport {
  readonly importLibrary: () => Promise<SoundLibraryModule>
  /** How many times the import was started. */
  readonly imports: () => number
  readonly resolve: (module: SoundLibraryModule) => void
  readonly reject: (error: Error) => void
}

/** A library import that stays pending until `resolve` or `reject`. */
export function createManualLibraryImport(): ManualLibraryImport {
  const chunk = deferred<SoundLibraryModule>()
  let imports = 0
  return {
    importLibrary: () => {
      imports += 1
      return chunk.promise
    },
    imports: () => imports,
    resolve: chunk.resolve,
    reject: chunk.reject,
  }
}

/** Wait until every settled promise's callbacks have run. */
export function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * A loader whose chunk import never starts, so it stays loading: the library a test that is not
 * about the library hands the Web Audio output.
 */
export function unloadedSoundLibrary(): SoundLibraryLoader {
  return createSoundLibraryLoader({
    importLibrary: () => {
      throw new Error('fake sound library: this test never loads the library')
    },
    reportFailure: (error) => {
      throw error
    },
  })
}

/**
 * The harness's sound-library modes: `ready` (the chunk loads and every setup ends at once),
 * `loading` (the chunk stays loading until `finishLoading`), `failed` (the chunk fails to load) and
 * `setup-fails` (the chunk loads, every setup fails).
 */
export type FakeSoundLibraryMode = 'ready' | 'loading' | 'failed' | 'setup-fails'

/** A fake library's loader, and the hand that ends a `loading` library's load. */
export interface FakeSoundLibrary {
  readonly loader: SoundLibraryLoader
  /** In `loading` mode, let the chunk load (setups then end at once); throws in another mode. */
  readonly finishLoading: () => void
}

/** A library module whose setup ends at once with a recording instance on the context. */
const instantModule: SoundLibraryModule = {
  setUp: (context) => Promise.resolve(createFakeSoundLibraryInstance(context)),
}

/** A library module whose setup always fails. */
const failingSetUpModule: SoundLibraryModule = {
  setUp: () => Promise.reject(new Error('fake sound library: the setup failed (setup-fails mode)')),
}

/**
 * A loader on a fake chunk in `mode`, its load started at once. Failures are reported through
 * `reportFailure`, as the production loader reports them. The chunk that loads in `ready` mode,
 * and in `loading` mode at `finishLoading`, is `readyModule`: by default one whose setup ends at
 * once with a recording instance.
 */
export function createFakeSoundLibrary(
  mode: FakeSoundLibraryMode,
  reportFailure: (error: unknown) => void,
  readyModule: SoundLibraryModule = instantModule,
): FakeSoundLibrary {
  const chunk = createManualLibraryImport()
  const loader = createSoundLibraryLoader({ importLibrary: chunk.importLibrary, reportFailure })
  loader.load()
  if (mode === 'ready') chunk.resolve(readyModule)
  if (mode === 'setup-fails') chunk.resolve(failingSetUpModule)
  if (mode === 'failed') chunk.reject(new Error('fake sound library: the chunk failed to load'))
  return {
    loader,
    finishLoading: () => {
      if (mode !== 'loading') {
        throw new Error(`fake sound library: finishLoading() needs the loading mode, not ${mode}`)
      }
      chunk.resolve(readyModule)
    },
  }
}

/** A loader's read-only status a test moves by hand, and how many listen to it now. */
export interface SettableSoundLibraryStatus {
  readonly status: SoundLibraryStatus
  /** Move to `state` and tell every listener, as the loader does (no listener on no change). */
  readonly enter: (state: SoundLibraryState) => void
  readonly listenerCount: () => number
}

/** A sound-library status at `initial` (ready by default), moved by the test's `enter`. */
export function settableSoundLibraryStatus(
  initial: SoundLibraryState = 'ready',
): SettableSoundLibraryStatus {
  let state = initial
  const listeners = new Set<(state: SoundLibraryState) => void>()
  return {
    status: {
      state: () => state,
      onStateChange: (listener) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
    },
    enter: (next) => {
      if (next === state) return
      state = next
      listeners.forEach((listener) => listener(next))
    },
    listenerCount: () => listeners.size,
  }
}
