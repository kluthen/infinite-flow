// @vitest-environment node
/**
 * The authored-source scan of `scripts/verify-boundaries.mjs`, run over the fixture tree in
 * `tests/fixtures/boundaries/src/`, which is laid out like the application's `src/` (`audio/`,
 * `midi/`, `storage/`, `session/`, `export/`, `components/` and `other/` directories) but lives
 * outside it, so the real `npm run verify:boundaries` scan never sees these deliberately forbidden
 * calls. The library-boundary scan runs over the same tree's `domain/` imports and over the real
 * `src/`, the session-boundary scan over its `session/` imports and over the real `src/`. The
 * build-output scan runs over file names
 * and over a throwaway directory tree made in the system temp directory. Jam's code boundary and
 * the lexicon's first-load boundary run over the module-graph fixtures in
 * `tests/fixtures/boundaries/module-graphs/`, shaped like the build's
 * `dist/.vite/module-graph.json`. The first-load budget's startup-JavaScript total runs over a
 * throwaway build output whose chunks have known sizes.
 */
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { beforeAll, describe, expect, test } from 'vitest'

import {
  buildOutputBoundaryViolations,
  chunkByteBudget,
  firstLoadJamViolations,
  firstLoadLexiconViolations,
  jamChunkFileNames,
  lexiconWordsFileNames,
  libraryImportViolations,
  pageEntryChunks,
  readModuleGraph,
  scanBuildOutputBoundaries,
  scanLibraryBoundary,
  scanSessionBoundary,
  scanSourceBoundaries,
  sessionImportViolations,
  sourceBoundaryViolations,
  startupJavaScriptBytes,
} from '../../../scripts/verify-boundaries.mjs'

const fixtureSourceRoot = fileURLToPath(new URL('../../fixtures/boundaries/src/', import.meta.url))
const applicationSourceRoot = fileURLToPath(new URL('../../../src/', import.meta.url))
const moduleGraphFixtures = new URL('../../fixtures/boundaries/module-graphs/', import.meta.url)

const audioOutsideAudioDirectory =
  'browser-only boundary: AudioContext is allowed only under src/audio/'
const midiOutsideMidiDirectory =
  'browser-only boundary: requestMIDIAccess is allowed only under src/midi/'
const storageOutsideStorageDirectory =
  'on-device storage boundary: indexedDB and navigator.storage are allowed only under src/storage/'
const alwaysForbidden =
  'browser-only boundary: network, cookie, microphone or media-element API found'
const persistence = 'ephemeral-state boundary: browser persistence API found'
const recordedSound =
  'recorded-sound boundary: recorded audio decoded, streamed or played (no recorded sound)'
const audioAsset =
  'recorded-sound boundary: audio, MIDI or sample file found in the build output (no recorded sound)'
const packageImport = 'library boundary: package import'

/** The library-boundary label of an import that resolves to `target` (relative to `src/`). */
function outsideLibrary(target: string): string {
  return `library boundary: resolves to ${target} outside the library set`
}

const sessionPackageImport = 'session boundary: package import'

/** The session-boundary label of an import that resolves to `target` (relative to `src/`). */
function outsideSession(target: string): string {
  return `session boundary: resolves to ${target} outside session and the library set`
}

/** Every directory an always-forbidden call is probed in, the three allowlisted ones included. */
const probedDirectories = ['audio', 'midi', 'storage', 'other'] as const

/** The directories, other than `storage/`, that the IndexedDB and storage-manager fixtures sit in. */
const directoriesOutsideStorage = ['audio', 'midi', 'session', 'export', 'components'] as const

describe('verify-boundaries source scan over the fixture tree', () => {
  let scan: Awaited<ReturnType<typeof scanSourceBoundaries>>

  beforeAll(async () => {
    scan = await scanSourceBoundaries(fixtureSourceRoot)
  })

  /** The boundaries one fixture file breaks; throws if the scan never saw that file. */
  function boundariesOf(file: string): string[] {
    if (!scan.files.includes(file)) {
      throw new Error(`fixture ${file} was not scanned; scanned: ${scan.files.join(', ')}`)
    }
    return scan.violations.filter((violation) => violation.file === file).map((v) => v.boundary)
  }

  // @test-link [[specification_browser_only_operation_verification]]
  test('AudioContext is allowed under the audio directory', () => {
    expect(boundariesOf('audio/audio-context.ts')).toEqual([])
  })

  // @test-link [[specification_browser_only_operation_verification]]
  test('AudioContext is rejected anywhere else, the MIDI directory included', () => {
    expect(boundariesOf('midi/audio-context.ts')).toEqual([audioOutsideAudioDirectory])
    expect(boundariesOf('other/audio-context.ts')).toEqual([audioOutsideAudioDirectory])
  })

  // @test-link [[specification_browser_only_operation_verification]]
  test('requestMIDIAccess is allowed under the MIDI directory', () => {
    expect(boundariesOf('midi/midi-access.ts')).toEqual([])
  })

  // @test-link [[specification_browser_only_operation_verification]]
  test('requestMIDIAccess is rejected anywhere else, the audio directory included', () => {
    expect(boundariesOf('audio/midi-access.ts')).toEqual([midiOutsideMidiDirectory])
    expect(boundariesOf('other/midi-access.ts')).toEqual([midiOutsideMidiDirectory])
  })

  // @test-link [[specification_browser_only_operation_verification]]
  test('a network call is rejected even inside the audio and MIDI directories', () => {
    expect(boundariesOf('audio/network.ts')).toEqual([alwaysForbidden])
    expect(boundariesOf('midi/network.ts')).toEqual([alwaysForbidden])
  })

  // @test-link [[specification_browser_only_operation_verification]]
  test('a microphone call is rejected even inside the audio and MIDI directories', () => {
    expect(boundariesOf('audio/microphone.ts')).toEqual([alwaysForbidden])
    expect(boundariesOf('midi/microphone.ts')).toEqual([alwaysForbidden])
  })

  // @test-link [[specification_ephemeral_state_verification]]
  test('a storage call is rejected even inside the audio and MIDI directories', () => {
    expect(boundariesOf('audio/storage.ts')).toEqual([persistence])
    expect(boundariesOf('midi/storage.ts')).toEqual([persistence])
  })

  // @test-link [[req_on_device_storage]]
  test('indexedDB.open and navigator.storage.persist() are allowed under the storage directory', () => {
    expect(boundariesOf('storage/indexed-db.ts')).toEqual([])
    expect(boundariesOf('storage/storage-persist.ts')).toEqual([])
  })

  // @test-link [[req_on_device_storage]]
  // @test-link [[specification_ephemeral_state_verification]]
  test.each(directoriesOutsideStorage)(
    'indexedDB.open and navigator.storage.persist() are rejected in the %s directory',
    (directory) => {
      expect(boundariesOf(`${directory}/indexed-db.ts`)).toEqual([storageOutsideStorageDirectory])
      expect(boundariesOf(`${directory}/storage-persist.ts`)).toEqual([
        storageOutsideStorageDirectory,
      ])
    },
  )

  // @test-link [[specification_ephemeral_state_verification]]
  test('localStorage, sessionStorage and caches are rejected even inside the storage directory', () => {
    expect(boundariesOf('storage/local-storage.ts')).toEqual([persistence])
    expect(boundariesOf('storage/session-storage.ts')).toEqual([persistence])
    expect(boundariesOf('storage/cache-api.ts')).toEqual([persistence])
  })

  // @test-link [[specification_browser_only_operation_verification]]
  test('document.cookie and cookieStore are rejected even inside the storage directory', () => {
    expect(boundariesOf('storage/document-cookie.ts')).toEqual([alwaysForbidden])
    expect(boundariesOf('storage/cookie-store.ts')).toEqual([alwaysForbidden])
  })
})

describe('verify-boundaries per-file check of every always-forbidden API', () => {
  const networkCookieMicrophoneAndMediaCalls = [
    'navigator.mediaDevices.getUserMedia({ audio: true })',
    'navigator.mediaDevices.enumerateDevices()',
    "fetch('/session')",
    'new XMLHttpRequest()',
    "new WebSocket('wss://example.com')",
    "new EventSource('/events')",
    "navigator.sendBeacon('/session')",
    'document.cookie',
    "cookieStore.set('k', 'v')",
    "window.cookieStore.get('k')",
  ]
  const storageCalls = [
    "localStorage.setItem('k', 'v')",
    "sessionStorage.setItem('k', 'v')",
    "caches.open('c')",
  ]

  // @test-link [[specification_browser_only_operation_verification]]
  test.each(
    probedDirectories.flatMap((directory) =>
      networkCookieMicrophoneAndMediaCalls.map((call) => ({ directory, call })),
    ),
  )('$call is rejected in $directory/', ({ directory, call }) => {
    expect(
      sourceBoundaryViolations(`${directory}/probe.ts`, `export const probe = ${call}\n`),
    ).toEqual([alwaysForbidden])
  })

  // @test-link [[specification_ephemeral_state_verification]]
  test.each(
    probedDirectories.flatMap((directory) => storageCalls.map((call) => ({ directory, call }))),
  )('$call is rejected in $directory/', ({ directory, call }) => {
    expect(
      sourceBoundaryViolations(`${directory}/probe.ts`, `export const probe = ${call}\n`),
    ).toEqual([persistence])
  })

  const recordedSoundCalls = [
    'context.decodeAudioData(bytes)',
    'context.createMediaElementSource(element)',
  ]

  // @test-link [[module_recorded_sound_boundary]]
  // @test-link [[rule_no_recorded_sound]]
  test.each(
    probedDirectories.flatMap((directory) =>
      recordedSoundCalls.map((call) => ({ directory, call })),
    ),
  )('$call is rejected in $directory/', ({ directory, call }) => {
    expect(
      sourceBoundaryViolations(`${directory}/probe.ts`, `export const probe = ${call}\n`),
    ).toEqual([recordedSound])
  })

  // @test-link [[module_recorded_sound_boundary]]
  // @test-link [[rule_no_recorded_sound]]
  // @test-link [[specification_browser_only_operation_verification]]
  test.each(probedDirectories)(
    'new Audio() is rejected in %s/, as media-element playback and as recorded sound',
    (directory) => {
      expect(
        sourceBoundaryViolations(
          `${directory}/probe.ts`,
          "export const probe = new Audio('note.mp3')\n",
        ),
      ).toEqual([alwaysForbidden, recordedSound])
    },
  )

  const generatedSoundCalls = [
    'context.createBufferSource()',
    'new AudioBuffer({ length: 1, sampleRate: 44100 })',
    'context.createBuffer(2, 48000, 48000)',
    "context.audioWorklet.addModule(new URL('./worklets/noise.js', import.meta.url).href)",
    'context.createConvolver()',
  ]

  // @test-link [[module_recorded_sound_boundary]]
  // @test-link [[rule_no_recorded_sound]]
  test.each(
    probedDirectories.flatMap((directory) =>
      generatedSoundCalls.map((call) => ({ directory, call })),
    ),
  )('$call is allowed in $directory/', ({ directory, call }) => {
    expect(
      sourceBoundaryViolations(`${directory}/probe.ts`, `export const probe = ${call}\n`),
    ).toEqual([])
  })

  // @test-link [[module_recorded_sound_boundary]]
  test('an audio worklet file and a dynamic import of the library are allowed under audio/', () => {
    const worklet =
      "registerProcessor('noise', class extends AudioWorkletProcessor {\n  process() {\n    return true\n  }\n})\n"
    const loader = "export const load = () => import('./sound-library')\n"
    expect(sourceBoundaryViolations('audio/worklets/noise.js', worklet)).toEqual([])
    expect(sourceBoundaryViolations('audio/sound-library-loader.ts', loader)).toEqual([])
  })

  const storageDirectoryCalls = [
    "indexedDB.open('db')",
    "window.indexedDB.open('db')",
    "globalThis.indexedDB.deleteDatabase('db')",
    "self.indexedDB.open('db')",
    'navigator.storage.persist()',
    'navigator.storage.estimate()',
    'navigator?.storage.persist()',
  ]

  // @test-link [[req_on_device_storage]]
  test.each(storageDirectoryCalls)('%s is allowed in storage/', (call) => {
    expect(sourceBoundaryViolations('storage/probe.ts', `export const probe = ${call}\n`)).toEqual(
      [],
    )
  })

  // @test-link [[req_on_device_storage]]
  // @test-link [[specification_ephemeral_state_verification]]
  test.each(
    ['audio', 'midi', 'other'].flatMap((directory) =>
      storageDirectoryCalls.map((call) => ({ directory, call })),
    ),
  )('$call is rejected in $directory/', ({ directory, call }) => {
    expect(
      sourceBoundaryViolations(`${directory}/probe.ts`, `export const probe = ${call}\n`),
    ).toEqual([storageOutsideStorageDirectory])
  })

  // @test-link [[module_recorded_sound_boundary]]
  test('oscillators and gains are allowed under the audio directory', () => {
    const voice = 'const tone = context.createOscillator()\nconst level = context.createGain()\n'
    expect(sourceBoundaryViolations('audio/voice.ts', voice)).toEqual([])
  })
})

describe('verify-boundaries library boundary over the fixture tree and the real src/', () => {
  let scan: Awaited<ReturnType<typeof scanLibraryBoundary>>

  beforeAll(async () => {
    scan = await scanLibraryBoundary(fixtureSourceRoot)
  })

  /** The library violations of one fixture file; throws if the scan never saw that file. */
  function violationsOf(file: string): { line: number; specifier: string; boundary: string }[] {
    if (!scan.files.includes(file)) {
      throw new Error(`fixture ${file} was not scanned; scanned: ${scan.files.join(', ')}`)
    }
    return scan.violations
      .filter((violation) => violation.file === file)
      .map(({ line, specifier, boundary }) => ({ line, specifier, boundary }))
  }

  // @test-link [[module_library_code_boundary]]
  test('only the .ts files of the library set are scanned', () => {
    expect(scan.files.length).toBeGreaterThan(0)
    expect(scan.files.every((file) => file.startsWith('domain/') && file.endsWith('.ts'))).toBe(
      true,
    )
  })

  // @test-link [[module_library_code_boundary]]
  test('a relative import leaving the set is rejected with its line and specifier', () => {
    expect(violationsOf('domain/relative-import.ts')).toEqual([
      {
        line: 1,
        specifier: '../notation/staff-layout',
        boundary: outsideLibrary('notation/staff-layout'),
      },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('a type-only import leaving the set is rejected', () => {
    expect(violationsOf('domain/type-import.ts')).toEqual([
      { line: 1, specifier: '../session/session', boundary: outsideLibrary('session/session') },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('an @/ import leaving the set is rejected', () => {
    expect(violationsOf('domain/alias-import.ts')).toEqual([
      {
        line: 1,
        specifier: '@/components/format-time',
        boundary: outsideLibrary('components/format-time'),
      },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('an export … from leaving the set is rejected', () => {
    expect(violationsOf('domain/re-export.ts')).toEqual([
      { line: 2, specifier: '../audio/mixer', boundary: outsideLibrary('audio/mixer') },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('a dynamic import() leaving the set is rejected', () => {
    expect(violationsOf('domain/dynamic-import.ts')).toEqual([
      {
        line: 3,
        specifier: '../components/workspace/workspace-view',
        boundary: outsideLibrary('components/workspace/workspace-view'),
      },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('a new URL(…, import.meta.url) leaving the set is rejected', () => {
    expect(violationsOf('domain/module-url.ts')).toEqual([
      {
        line: 3,
        specifier: '../session/session-worker.ts',
        boundary: outsideLibrary('session/session-worker.ts'),
      },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('a package import is rejected', () => {
    expect(violationsOf('domain/package-import.ts')).toEqual([
      { line: 1, specifier: 'vue', boundary: packageImport },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('imports into the generation worker, the encoders, @/domain/ and a sibling pass, and comments and strings never count', () => {
    expect(violationsOf('domain/library-imports.ts')).toEqual([])
  })

  // @test-link [[module_library_code_boundary]]
  test('the same ../notation/ text resolves inside from a domain subfolder and outside from domain/', () => {
    expect(violationsOf('domain/harmony/relative-inside.ts')).toEqual([])
    expect(violationsOf('domain/relative-import.ts').map(({ specifier }) => specifier)).toEqual([
      '../notation/staff-layout',
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test.each(['node:fs', '@scope/package', 'virtual:lexicon-words', 'vexflow'])(
    'the package specifier %s is rejected',
    (specifier) => {
      expect(
        libraryImportViolations('generation-worker/probe.ts', `import '${specifier}'\n`),
      ).toEqual([{ line: 1, specifier, boundary: packageImport }])
    },
  )

  // @test-link [[module_library_code_boundary]]
  test('an absolute path or one climbing above src/ is rejected, an import() type leaving the set too', () => {
    const probe = [
      "import '/src/domain/phrase'",
      "import '../../../outside'",
      "export type Session = import('../../session/session').Session",
    ].join('\n')
    expect(libraryImportViolations('export/midi/probe.ts', probe)).toEqual([
      { line: 1, specifier: '/src/domain/phrase', boundary: outsideLibrary('/src/domain/phrase') },
      { line: 2, specifier: '../../../outside', boundary: outsideLibrary('../outside') },
      {
        line: 3,
        specifier: '../../session/session',
        boundary: outsideLibrary('session/session'),
      },
    ])
  })

  // @test-link [[module_library_code_boundary]]
  test('the real src/ has no library violation', async () => {
    const real = await scanLibraryBoundary(applicationSourceRoot)
    expect(real.files.length).toBeGreaterThan(0)
    expect(real.violations).toEqual([])
  })
})

describe('verify-boundaries session boundary over the fixture tree and the real src/', () => {
  let scan: Awaited<ReturnType<typeof scanSessionBoundary>>

  beforeAll(async () => {
    scan = await scanSessionBoundary(fixtureSourceRoot)
  })

  /** The session violations of one fixture file; throws if the scan never saw that file. */
  function violationsOf(file: string): { line: number; specifier: string; boundary: string }[] {
    if (!scan.files.includes(file)) {
      throw new Error(`fixture ${file} was not scanned; scanned: ${scan.files.join(', ')}`)
    }
    return scan.violations
      .filter((violation) => violation.file === file)
      .map(({ line, specifier, boundary }) => ({ line, specifier, boundary }))
  }

  // @test-link [[module_session_code_boundary]]
  test('only the .ts files of session/ are scanned, so files outside it, the library included, get no session rule', () => {
    expect(scan.files.length).toBeGreaterThan(0)
    expect(scan.files.every((file) => file.startsWith('session/') && file.endsWith('.ts'))).toBe(
      true,
    )
    expect(scan.files).not.toContain('domain/re-export.ts')
  })

  // @test-link [[module_session_code_boundary]]
  test('a value import from audio is rejected with its line and specifier', () => {
    expect(violationsOf('session/audio-import.ts')).toEqual([
      {
        line: 1,
        specifier: '../audio/click-track',
        boundary: outsideSession('audio/click-track'),
      },
    ])
  })

  // @test-link [[module_session_code_boundary]]
  test('a type-only import from notation, through @/, is rejected the same way', () => {
    expect(violationsOf('session/notation-type-import.ts')).toEqual([
      {
        line: 1,
        specifier: '@/notation/notation-layout-policy',
        boundary: outsideSession('notation/notation-layout-policy'),
      },
    ])
  })

  // @test-link [[module_session_code_boundary]]
  test('a type-only import from a composable is rejected', () => {
    expect(violationsOf('session/composable-type-import.ts')).toEqual([
      {
        line: 1,
        specifier: '../composables/window-width',
        boundary: outsideSession('composables/window-width'),
      },
    ])
  })

  // @test-link [[module_session_code_boundary]]
  test('an export … from leaving session and the library set is rejected', () => {
    expect(violationsOf('session/re-export.ts')).toEqual([
      { line: 2, specifier: '../audio/mixer', boundary: outsideSession('audio/mixer') },
    ])
  })

  // @test-link [[module_session_code_boundary]]
  test('a package import is rejected', () => {
    expect(violationsOf('session/package-import.ts')).toEqual([
      { line: 1, specifier: 'vue', boundary: sessionPackageImport },
    ])
  })

  // @test-link [[module_session_code_boundary]]
  test('imports into session and every folder of the library set pass, and comments and strings never count', () => {
    expect(violationsOf('session/session-and-library-imports.ts')).toEqual([])
  })

  // @test-link [[module_session_code_boundary]]
  test('a dynamic import(), a new URL(…, import.meta.url) and an import() type leaving the set are rejected', () => {
    const probe = [
      "export const load = () => import('../components/workspace/workspace-view')",
      "export const url = new URL('../audio/worklet.ts', import.meta.url)",
      "export type Staff = import('../notation/staff').Staff",
      "export const engine = () => import('./session-engine')",
    ].join('\n')
    expect(sessionImportViolations('session/probe.ts', probe)).toEqual([
      {
        line: 1,
        specifier: '../components/workspace/workspace-view',
        boundary: outsideSession('components/workspace/workspace-view'),
      },
      { line: 2, specifier: '../audio/worklet.ts', boundary: outsideSession('audio/worklet.ts') },
      { line: 3, specifier: '../notation/staff', boundary: outsideSession('notation/staff') },
    ])
  })

  // @test-link [[module_session_code_boundary]]
  test('the real src/ has no session violation', async () => {
    const real = await scanSessionBoundary(applicationSourceRoot)
    expect(real.files.length).toBeGreaterThan(0)
    expect(real.violations).toEqual([])
  })
})

describe('verify-boundaries build-output check for audio and sample assets', () => {
  const audioAssets = [
    'assets/tone.wav',
    'assets/tone.mp3',
    'assets/tone.ogg',
    'assets/tone.oga',
    'assets/tone.opus',
    'assets/tone.flac',
    'assets/tone.aac',
    'assets/tone.m4a',
    'assets/tone.weba',
    'assets/song.mid',
    'assets/song.midi',
    'piano.sf2',
    'piano.sfz',
    'assets/TONE.WAV',
  ]

  // @test-link [[module_recorded_sound_boundary]]
  // @test-link [[rule_no_recorded_sound]]
  test.each(audioAssets)('%s is rejected in the build output', (file) => {
    expect(buildOutputBoundaryViolations(file)).toEqual([audioAsset])
  })

  // @test-link [[module_recorded_sound_boundary]]
  test.each([
    'index.html',
    'sw.js',
    'assets/index-abc.js',
    'assets/sound-library-abc.js',
    'assets/noise-processor-abc.js',
    'assets/font.woff2',
    'manifest.webmanifest',
  ])('%s is allowed in the build output', (file) => {
    expect(buildOutputBoundaryViolations(file)).toEqual([])
  })

  // @test-link [[module_recorded_sound_boundary]]
  test('the scan walks nested build-output directories', async () => {
    const root = await mkdtemp(join(tmpdir(), 'verify-boundaries-'))
    try {
      await mkdir(join(root, 'assets', 'sounds'), { recursive: true })
      await writeFile(join(root, 'index.html'), '')
      await writeFile(join(root, 'assets', 'sounds', 'bass.ogg'), '')
      const scan = await scanBuildOutputBoundaries(root)
      expect(scan.files).toEqual(['assets/sounds/bass.ogg', 'index.html'])
      expect(scan.violations).toEqual([{ file: 'assets/sounds/bass.ogg', boundary: audioAsset }])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe("verify-boundaries Jam's code boundary over the build's module graph", () => {
  type ModuleGraph = Awaited<ReturnType<typeof readModuleGraph>>

  /** One module-graph fixture, parsed. */
  async function moduleGraphFixture(name: string): Promise<ModuleGraph> {
    return JSON.parse(await readFile(new URL(name, moduleGraphFixtures), 'utf8')) as ModuleGraph
  }

  // @test-link [[module_jam_code_boundary]]
  test('a src/jam/ module in the entry chunk is a violation', async () => {
    const graph = await moduleGraphFixture('entry-holds-jam.json')
    expect(firstLoadJamViolations(graph)).toEqual([
      { chunk: 'assets/index-a1.js', module: 'src/jam/jam-mode.ts' },
    ])
  })

  // @test-link [[module_jam_code_boundary]]
  test('a src/jam/ module in a chunk the entry imports statically, through another, is a violation', async () => {
    const graph = await moduleGraphFixture('static-import-holds-jam.json')
    expect(firstLoadJamViolations(graph)).toEqual([
      { chunk: 'assets/quantizer-c3.js', module: 'src/jam/doodle-quantizer.ts' },
    ])
  })

  // @test-link [[module_jam_code_boundary]]
  test("Jam's code in a chunk imported only dynamically is no violation, and is Jam's chunk", async () => {
    const graph = await moduleGraphFixture('jam-loaded-on-demand.json')
    expect(firstLoadJamViolations(graph)).toEqual([])
    expect(jamChunkFileNames(graph)).toEqual(['assets/jam-mode-d4.js'])
  })

  // @test-link [[module_jam_code_boundary]]
  test('the module graph is read from .vite/module-graph.json under the build output', async () => {
    const root = await mkdtemp(join(tmpdir(), 'verify-boundaries-'))
    try {
      await mkdir(join(root, '.vite'))
      await copyFile(
        new URL('jam-loaded-on-demand.json', moduleGraphFixtures),
        join(root, '.vite', 'module-graph.json'),
      )
      const graph = await readModuleGraph(root)
      expect(graph).toEqual(await moduleGraphFixture('jam-loaded-on-demand.json'))
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  // @test-link [[module_jam_code_boundary]]
  test('a build output without the module graph fails loudly', async () => {
    const root = await mkdtemp(join(tmpdir(), 'verify-boundaries-'))
    try {
      await expect(readModuleGraph(root)).rejects.toThrow(/ENOENT/)
      await mkdir(join(root, '.vite'))
      await writeFile(join(root, '.vite', 'module-graph.json'), '{}')
      await expect(readModuleGraph(root)).rejects.toThrow(/holds no chunks list/)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe('verify-boundaries first-load budget: all JavaScript loaded at startup', () => {
  type ModuleGraph = Awaited<ReturnType<typeof readModuleGraph>>

  /** One graph chunk with no modules, which the startup total does not read. */
  function chunk(
    fileName: string,
    isEntry: boolean,
    imports: string[],
    dynamicImports: string[] = [],
  ): ModuleGraph['chunks'][number] {
    return { fileName, isEntry, imports, dynamicImports, modules: [] }
  }

  test('counts the entry chunk and every chunk it imports statically, transitively, and no chunk imported only dynamically', async () => {
    const root = await mkdtemp(join(tmpdir(), 'verify-boundaries-'))
    try {
      const sizes = {
        'assets/index-a1.js': 300,
        'assets/shared-b2.js': 40,
        'assets/deep-c3.js': 7,
        'assets/lazy-d4.js': 5000,
        'assets/lazy-dep-e5.js': 900,
      }
      await mkdir(join(root, 'assets'))
      for (const [fileName, size] of Object.entries(sizes)) {
        await writeFile(join(root, fileName), 'x'.repeat(size))
      }
      const graph: ModuleGraph = {
        chunks: [
          chunk('assets/index-a1.js', true, ['assets/shared-b2.js'], ['assets/lazy-d4.js']),
          chunk('assets/shared-b2.js', false, ['assets/deep-c3.js']),
          chunk('assets/deep-c3.js', false, []),
          chunk('assets/lazy-d4.js', false, ['assets/lazy-dep-e5.js', 'assets/shared-b2.js']),
          chunk('assets/lazy-dep-e5.js', false, []),
        ],
      }

      const startup = await startupJavaScriptBytes(root, graph)

      expect(startup.totalBytes).toBe(300 + 40 + 7)
      expect(startup.entryBytes).toBe(300)
      expect(startup.chunks.map(({ fileName }) => fileName).sort()).toEqual([
        'assets/deep-c3.js',
        'assets/index-a1.js',
        'assets/shared-b2.js',
      ])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe("verify-boundaries the lexicon's first-load boundary and its words' budget", () => {
  type ModuleGraph = Awaited<ReturnType<typeof readModuleGraph>>

  /** One module-graph fixture, parsed. */
  async function moduleGraphFixture(name: string): Promise<ModuleGraph> {
    return JSON.parse(await readFile(new URL(name, moduleGraphFixtures), 'utf8')) as ModuleGraph
  }

  // @test-link [[module_lexicon_single_source]]
  test("the lexicon's code and words loaded only on demand are no violation, and the words' file is not a page entry", async () => {
    const graph = await moduleGraphFixture('lexicon-loaded-on-demand.json')
    expect(firstLoadLexiconViolations(graph)).toEqual([])
    expect(firstLoadJamViolations(graph)).toEqual([])
    expect(pageEntryChunks(graph).map(({ fileName }) => fileName)).toEqual(['assets/index-a1.js'])
    expect(lexiconWordsFileNames(graph)).toEqual(['assets/lexicon-words-c3.js'])
  })

  // @test-link [[module_lexicon_single_source]]
  test('a planted static import that puts src/lexicon/ and the page in the first load is a violation', async () => {
    const graph = await moduleGraphFixture('entry-imports-lexicon.json')
    expect(firstLoadLexiconViolations(graph)).toEqual([
      { chunk: 'assets/shared-b2.js', module: 'src/components/lexicon/LexiconPage.vue' },
      { chunk: 'assets/shared-b2.js', module: 'src/lexicon/read-lexicon.ts' },
    ])
  })

  // @test-link [[module_lexicon_single_source]]
  test("a static import of the lexicon's words from the entry is a violation", async () => {
    const graph = await moduleGraphFixture('entry-imports-lexicon-words.json')
    expect(firstLoadLexiconViolations(graph)).toEqual([
      { chunk: 'assets/lexicon-words-c3.js', module: 'virtual:lexicon-words' },
    ])
  })

  // @test-link [[module_lexicon_single_source]]
  test("the words' file is not counted in the startup JavaScript", async () => {
    const root = await mkdtemp(join(tmpdir(), 'verify-boundaries-'))
    try {
      await mkdir(join(root, 'assets'))
      await writeFile(join(root, 'assets/index-a1.js'), 'x'.repeat(300))
      await writeFile(join(root, 'assets/LexiconPage-b2.js'), 'x'.repeat(50))
      await writeFile(join(root, 'assets/lexicon-words-c3.js'), 'x'.repeat(9000))
      const graph = await moduleGraphFixture('lexicon-loaded-on-demand.json')
      const startup = await startupJavaScriptBytes(root, graph)
      expect(startup.totalBytes).toBe(300)
      expect(startup.entryBytes).toBe(300)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  // @test-link [[module_lexicon_single_source]]
  test("the words' file has its own 448 KiB budget, every other new file 100 KiB", () => {
    expect(chunkByteBudget('lexicon-words-B6DOSTWA.js').budget).toBe(458_752)
    expect(chunkByteBudget('LexiconPage-b2.js').budget).toBe(102_400)
    expect(chunkByteBudget('read-lexicon-d4.js').budget).toBe(102_400)
  })
})
