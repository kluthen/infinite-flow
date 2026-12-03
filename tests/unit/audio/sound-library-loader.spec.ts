/**
 * The sound library's loader: its state from loading to ready or failed, its one chunk import,
 * its setup memoized per audio context, each session's view of the library latched at the
 * session's first backing note, and the load started once the page is idle after its first paint.
 */

import { describe, expect, it } from 'vitest'

import {
  createSoundLibraryLoader,
  loadWhenIdle,
  type SoundLibraryState,
} from '@/audio/sound-library-loader'
import {
  createManualLibraryImport,
  createManualSoundLibraryModule,
  flushPromises,
} from './fake-sound-library'
import { createFakeWebAudioContext } from './fake-web-audio-context'

/** A loader on a hand-settled chunk import, with its reported failures and state changes. */
function setUp() {
  const chunk = createManualLibraryImport()
  const library = createManualSoundLibraryModule()
  const failures: unknown[] = []
  const loader = createSoundLibraryLoader({
    importLibrary: chunk.importLibrary,
    reportFailure: (error) => failures.push(error),
  })
  const states: SoundLibraryState[] = []
  loader.onStateChange((state) => states.push(state))
  return { chunk, library, failures, loader, states }
}

/** A loader whose chunk has loaded the hand-settled library module. */
async function readyLoader() {
  const rig = setUp()
  rig.loader.load()
  rig.chunk.resolve(rig.library.module)
  await flushPromises()
  return rig
}

// @test-link [[module_sound_library_loading]]
describe('the loader state', () => {
  // @test-link [[module_sound_library_loading]]
  it('starts loading, with nothing imported', () => {
    const { loader, chunk } = setUp()
    expect(loader.state()).toBe('loading')
    expect(chunk.imports()).toBe(0)
  })

  // @test-link [[module_sound_library_loading]]
  it('turns ready when the chunk import resolves, and says so once', async () => {
    const { loader, chunk, library, states } = setUp()
    loader.load()
    expect(loader.state()).toBe('loading')
    chunk.resolve(library.module)
    await flushPromises()
    expect(loader.state()).toBe('ready')
    expect(states).toEqual(['ready'])
  })

  // @test-link [[module_sound_library_loading]]
  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('turns failed when the chunk import rejects, reports the error, and stays failed', async () => {
    const { loader, chunk, failures, states } = setUp()
    const error = new Error('offline')
    loader.load()
    chunk.reject(error)
    await flushPromises()
    loader.load()
    await flushPromises()
    expect(loader.state()).toBe('failed')
    expect(states).toEqual(['failed'])
    expect(failures).toEqual([error])
    expect(chunk.imports()).toBe(1)
  })

  // @test-link [[module_sound_library_loading]]
  it('imports the chunk once, however often load() is called', async () => {
    const { loader, chunk, library } = setUp()
    loader.load()
    loader.load()
    chunk.resolve(library.module)
    await flushPromises()
    loader.load()
    expect(chunk.imports()).toBe(1)
    expect(loader.state()).toBe('ready')
  })

  // @test-link [[module_sound_library_loading]]
  it('stops telling a listener once it unsubscribes', async () => {
    const { loader, chunk, library } = setUp()
    const heard: SoundLibraryState[] = []
    const unsubscribe = loader.onStateChange((state) => heard.push(state))
    unsubscribe()
    loader.load()
    chunk.resolve(library.module)
    await flushPromises()
    expect(heard).toEqual([])
  })
})

// @test-link [[module_sound_library_loading]]
describe('the setup on an audio context', () => {
  // @test-link [[module_sound_library_loading]]
  it('sets the library up once per context, however many sessions open on it', async () => {
    const { loader, library } = await readyLoader()
    const first = createFakeWebAudioContext().port
    const second = createFakeWebAudioContext().port
    loader.openSession(first)
    loader.openSession(first)
    loader.openSession(second)
    expect(library.setUpCalls).toEqual([first, second])
  })

  // @test-link [[module_sound_library_loading]]
  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('turns the loader failed, and reports the error, when the setup rejects', async () => {
    const { loader, library, failures, states } = await readyLoader()
    const context = createFakeWebAudioContext().port
    const error = new Error('worklet refused')
    loader.openSession(context)
    library.failSetUp(context, error)
    await flushPromises()
    expect(loader.state()).toBe('failed')
    expect(states).toEqual(['ready', 'failed'])
    expect(failures).toEqual([error])
  })

  // @test-link [[module_sound_library_loading]]
  it('opens no setup for a session started while the library is loading or failed', async () => {
    const { loader, chunk, library } = setUp()
    loader.openSession(createFakeWebAudioContext().port)
    loader.load()
    chunk.reject(new Error('offline'))
    await flushPromises()
    loader.openSession(createFakeWebAudioContext().port)
    expect(library.setUpCalls).toEqual([])
  })
})

// @test-link [[module_sound_library_loading]]
// @test-link [[rule_session_start_never_waits_for_sound_library]]
describe("a session's view of the library", () => {
  // @test-link [[rule_session_start_never_waits_for_sound_library]]
  it('opens synchronously, starting the setup without waiting for it', async () => {
    const { loader, library } = await readyLoader()
    const context = createFakeWebAudioContext().port
    const session = loader.openSession(context)
    expect(library.setUpCalls).toEqual([context])
    expect(session.atPhraseOne()).toBeUndefined()
  })

  // @test-link [[rule_session_start_never_waits_for_sound_library]]
  it('stays a loading session all along when the library was not ready at its start', async () => {
    const { loader, chunk, library } = setUp()
    const context = createFakeWebAudioContext().port
    loader.load()
    const session = loader.openSession(context)
    chunk.resolve(library.module)
    await flushPromises()
    expect(loader.state()).toBe('ready')
    expect(session.atPhraseOne()).toBeUndefined()
    expect(library.setUpCalls).toEqual([])
  })

  // @test-link [[module_sound_library_loading]]
  it('gives the instance all session long when the setup ended before phrase 1', async () => {
    const { loader, library } = await readyLoader()
    const context = createFakeWebAudioContext().port
    const session = loader.openSession(context)
    const instance = library.endSetUp(context)
    await flushPromises()
    expect(session.atPhraseOne()).toBe(instance)
    expect(session.atPhraseOne()).toBe(instance)
  })

  // @test-link [[module_sound_library_loading]]
  it('stays a loading session all along when the setup had not ended at phrase 1', async () => {
    const { loader, library } = await readyLoader()
    const context = createFakeWebAudioContext().port
    const session = loader.openSession(context)
    expect(session.atPhraseOne()).toBeUndefined()
    library.endSetUp(context)
    await flushPromises()
    expect(session.atPhraseOne()).toBeUndefined()
  })

  // @test-link [[module_sound_library_loading]]
  it('gives a later session on the same context the instance its setup made', async () => {
    const { loader, library } = await readyLoader()
    const context = createFakeWebAudioContext().port
    expect(loader.openSession(context).atPhraseOne()).toBeUndefined()
    const instance = library.endSetUp(context)
    await flushPromises()
    expect(loader.openSession(context).atPhraseOne()).toBe(instance)
    expect(library.setUpCalls).toEqual([context])
  })

  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('stays a loading session all along when the setup failed', async () => {
    const { loader, library } = await readyLoader()
    const context = createFakeWebAudioContext().port
    const session = loader.openSession(context)
    library.failSetUp(context, new Error('worklet refused'))
    await flushPromises()
    expect(session.atPhraseOne()).toBeUndefined()
  })
})

// @test-link [[module_sound_library_loading]]
// @test-link [[module_accompaniment_part_playback]]
describe("a session's view of the library for its parts", () => {
  // @test-link [[module_sound_library_loading]]
  it('gives nothing while the library loads', () => {
    const { loader, chunk } = setUp()
    loader.load()
    const session = loader.openSession(createFakeWebAudioContext().port)
    expect(session.forParts()).toBeUndefined()
    expect(chunk.imports()).toBe(1)
  })

  // @test-link [[module_sound_library_loading]]
  it('gives the instance once the setup ended, with the audio time the setup ended at', async () => {
    const { loader, library } = await readyLoader()
    const fake = createFakeWebAudioContext()
    const session = loader.openSession(fake.port)
    expect(session.forParts()).toBeUndefined()
    fake.setCurrentTime(3.25)
    const instance = library.endSetUp(fake.port)
    await flushPromises()
    fake.setCurrentTime(9)
    expect(session.forParts()).toMatchObject({ instance, since: 3.25 })
  })

  // @test-link [[module_sound_library_loading]]
  it('starts the setup on the session context once the library turns ready mid-session', async () => {
    const { loader, chunk, library } = setUp()
    loader.load()
    const fake = createFakeWebAudioContext()
    const session = loader.openSession(fake.port)
    chunk.resolve(library.module)
    await flushPromises()
    expect(library.setUpCalls).toEqual([])

    expect(session.forParts()).toBeUndefined()
    expect(library.setUpCalls).toEqual([fake.port])
    expect(session.forParts()).toBeUndefined()
    expect(library.setUpCalls).toEqual([fake.port])

    fake.setCurrentTime(12.5)
    const instance = library.endSetUp(fake.port)
    await flushPromises()
    expect(session.forParts()).toMatchObject({ instance, since: 12.5 })
    expect(session.atPhraseOne()).toBeUndefined()
  })

  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('says failed when the chunk failed to load, or the setup failed', async () => {
    const failedChunk = setUp()
    failedChunk.loader.load()
    failedChunk.chunk.reject(new Error('offline'))
    await flushPromises()
    expect(failedChunk.loader.openSession(createFakeWebAudioContext().port).forParts()).toBe(
      'failed',
    )

    const { loader, library } = await readyLoader()
    const context = createFakeWebAudioContext().port
    const session = loader.openSession(context)
    library.failSetUp(context, new Error('worklet refused'))
    await flushPromises()
    expect(session.forParts()).toBe('failed')
  })

  // @test-link [[module_sound_library_loading]]
  it('reports a failure through the loader without turning it failed', async () => {
    const { loader, failures } = await readyLoader()
    const session = loader.openSession(createFakeWebAudioContext().port)
    const error = new Error('a part failed')
    session.reportFailure(error)
    expect(failures).toEqual([error])
    expect(loader.state()).toBe('ready')
  })
})

// @test-link [[module_sound_library_loading]]
describe('the idle load', () => {
  // @test-link [[module_sound_library_loading]]
  it('starts the chunk import only once the page is idle after its first paint', () => {
    const { loader, chunk } = setUp()
    const idleCallbacks: (() => void)[] = []
    loadWhenIdle(loader, (callback) => idleCallbacks.push(callback))
    expect(chunk.imports()).toBe(0)
    expect(idleCallbacks).toHaveLength(1)
    idleCallbacks[0]!()
    expect(chunk.imports()).toBe(1)
  })
})
