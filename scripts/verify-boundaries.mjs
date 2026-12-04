import { realpathSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { readFile, readdir, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { importViolations, resolveSpecifier } from './import-specifiers.mjs'

const sourceExtensions = new Set(['.css', '.js', '.jsx', '.ts', '.tsx', '.vue'])
/**
 * Browser storage no authored source file may touch, in any directory, `src/storage/` included:
 * the app's one store is IndexedDB under `src/storage/` (see `directoryScopedApis` below).
 */
// @spec-link [[rule_ephemeral_session_state]]
// @spec-link [[specification_ephemeral_state_verification]]
// @spec-link [[rule_session_data_never_sent_or_stored]]
const forbiddenPersistence = /\b(localStorage|sessionStorage|caches)\b/u

/**
 * APIs no authored source file may touch, in any directory: the network (the app is browser-only,
 * and session data is never sent anywhere), cookies (`document.cookie` and the Cookie Store API's
 * `cookieStore`), the microphone/camera, and media-element playback. Identifiers that are
 * unambiguous on their own are matched word-bounded; `fetch`, `new Audio` and `document.cookie`
 * are matched as their exact invocation/property-access form, since the bare words are common
 * outside this meaning (e.g. "prefetch" a lazy chunk, "audio" in a font comment).
 */
// @spec-link [[specification_browser_only_operation_verification]]
// @spec-link [[rule_session_data_never_sent_or_stored]]
// @spec-link [[rule_optional_midi_privacy]]
const alwaysForbidden =
  /\b(getUserMedia|mediaDevices|XMLHttpRequest|WebSocket|EventSource|sendBeacon|cookieStore)\b|\bnew\s+Audio\s*\(|\bfetch\s*\(|document\.cookie/u

/**
 * Calls no authored source file may make, in any directory, `src/audio/` included, because they
 * decode, stream or play recorded audio: `decodeAudioData`, `createMediaElementSource` (both
 * unambiguous method names) and a media element's construction, `new Audio(`, which the
 * always-forbidden APIs above also reject. The network (`fetch(`) is among the always-forbidden
 * APIs. Sound the app generates itself passes: buffers it fills (`createBuffer`,
 * `createBufferSource`, `new AudioBuffer(`), audio worklets and effects.
 */
// @spec-link [[module_recorded_sound_boundary]]
// @spec-link [[rule_no_recorded_sound]]
const recordedSoundApis = /\b(decodeAudioData|createMediaElementSource)\b|\bnew\s+Audio\s*\(/u

/**
 * File extensions of recorded audio, MIDI files and sample libraries, none of which the build
 * output may ship: the app plays no recorded sound. Matched case-insensitively.
 */
// @spec-link [[module_recorded_sound_boundary]]
// @spec-link [[rule_no_recorded_sound]]
const audioAssetExtensions = new Set([
  '.wav',
  '.mp3',
  '.ogg',
  '.oga',
  '.opus',
  '.flac',
  '.aac',
  '.m4a',
  '.weba',
  '.mid',
  '.midi',
  '.sf2',
  '.sfz',
])

/**
 * APIs allowed in exactly one directory of `src/` and rejected everywhere else: Web Audio contexts
 * (the live `AudioContext`, its legacy `webkitAudioContext` name, and `OfflineAudioContext`, which
 * renders audio off-line) only under `src/audio/`, Web MIDI access only under `src/midi/`, and
 * on-device storage (IndexedDB, and the storage manager `navigator.storage`, which asks for
 * persistent storage and reports usage) only under `src/storage/`. Keeping each capability in one
 * named place means every use of it sits behind that directory's code, where the rules on when
 * audio may start, when MIDI may be requested and what may be saved on the device are applied.
 */
// @spec-link [[specification_browser_only_operation_verification]]
// @spec-link [[req_on_device_storage]]
const directoryScopedApis = [
  {
    pattern: /\b(AudioContext|webkitAudioContext|OfflineAudioContext)\b/u,
    allowedDirectory: 'audio/',
    boundary: 'browser-only boundary: AudioContext is allowed only under src/audio/',
  },
  {
    pattern: /\brequestMIDIAccess\b/u,
    allowedDirectory: 'midi/',
    boundary: 'browser-only boundary: requestMIDIAccess is allowed only under src/midi/',
  },
  {
    pattern: /\bindexedDB\b|\bnavigator\s*\??\.\s*storage\b/u,
    allowedDirectory: 'storage/',
    boundary:
      'on-device storage boundary: indexedDB and navigator.storage are allowed only under src/storage/',
  },
]

/**
 * Every authored source file under `directory`, recursively, as absolute paths.
 *
 * @param {string} directory
 * @returns {Promise<string[]>}
 */
async function authoredSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = join(directory, entry.name)
      if (entry.isDirectory()) {
        return authoredSourceFiles(entryPath)
      }

      return sourceExtensions.has(extname(entry.name)) ? [entryPath] : []
    }),
  )

  return nested.flat()
}

/**
 * The boundary labels one authored source file breaks, given its path relative to the
 * application source root (forward slashes, e.g. `audio/transport.ts`) and its contents.
 *
 * @param {string} relativePath
 * @param {string} contents
 * @returns {string[]}
 */
export function sourceBoundaryViolations(relativePath, contents) {
  const boundaries = []
  if (forbiddenPersistence.test(contents)) {
    boundaries.push('ephemeral-state boundary: browser persistence API found')
  }
  if (alwaysForbidden.test(contents)) {
    boundaries.push('browser-only boundary: network, cookie, microphone or media-element API found')
  }
  if (recordedSoundApis.test(contents)) {
    boundaries.push(
      'recorded-sound boundary: recorded audio decoded, streamed or played (no recorded sound)',
    )
  }
  for (const { pattern, allowedDirectory, boundary } of directoryScopedApis) {
    if (pattern.test(contents) && !relativePath.startsWith(allowedDirectory)) {
      boundaries.push(boundary)
    }
  }
  return boundaries
}

/**
 * Every file under `directory`, recursively, whatever its extension, as absolute paths.
 *
 * @param {string} directory
 * @returns {Promise<string[]>}
 */
async function everyFile(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const entryPath = join(directory, entry.name)
      return entry.isDirectory() ? everyFile(entryPath) : [entryPath]
    }),
  )
  return nested.flat()
}

/**
 * The boundary labels one build-output file breaks, given its path relative to the build
 * output root (forward slashes, e.g. `assets/index-abc.js`).
 *
 * @param {string} relativePath
 * @returns {string[]}
 */
// @spec-link [[module_recorded_sound_boundary]]
// @spec-link [[rule_no_recorded_sound]]
export function buildOutputBoundaryViolations(relativePath) {
  if (audioAssetExtensions.has(extname(relativePath).toLowerCase())) {
    return [
      'recorded-sound boundary: audio, MIDI or sample file found in the build output (no recorded sound)',
    ]
  }
  return []
}

/**
 * Scan every file under `outputRoot` (the directory that stands for the build output
 * `dist/`) and report each boundary it breaks, with paths relative to `outputRoot` in forward
 * slashes, so the same scan runs over the real `dist/` or over a test tree laid out like it.
 *
 * @param {string} outputRoot
 * @returns {Promise<{ files: string[], violations: { file: string, boundary: string }[] }>}
 */
// @spec-link [[module_recorded_sound_boundary]]
export async function scanBuildOutputBoundaries(outputRoot) {
  const files = (await everyFile(outputRoot))
    .map((absolutePath) => relative(outputRoot, absolutePath).split(sep).join('/'))
    .sort()
  const violations = files.flatMap((file) =>
    buildOutputBoundaryViolations(file).map((boundary) => ({ file, boundary })),
  )
  return { files, violations }
}

/**
 * Scan every authored source file under `sourceRoot` (the directory that stands for the
 * application's `src/`) and report each boundary it breaks. Paths are reported relative to
 * `sourceRoot` with forward slashes, which is also how directory allowlists are matched, so the
 * same scan runs over the real `src/` or over a fixture tree laid out like it.
 *
 * @param {string} sourceRoot
 * @returns {Promise<{ files: string[], violations: { file: string, boundary: string }[] }>}
 */
export async function scanSourceBoundaries(sourceRoot) {
  const absolutePaths = (await authoredSourceFiles(sourceRoot)).sort()
  const files = []
  const violations = []
  for (const absolutePath of absolutePaths) {
    const file = relative(sourceRoot, absolutePath).split(sep).join('/')
    files.push(file)
    const contents = await readFile(absolutePath, 'utf8')
    for (const boundary of sourceBoundaryViolations(file, contents)) {
      violations.push({ file, boundary })
    }
  }
  return { files, violations }
}

/**
 * The library set: the four folders of `src/`, relative to it with a trailing slash, whose `.ts`
 * files may import only files inside them and no package (the music core, the generation worker,
 * the MIDI and MusicXML encoders).
 */
const libraryDirectories = ['domain/', 'generation-worker/', 'export/midi/', 'export/musicxml/']

/**
 * Whether a path relative to the application source root (forward slashes) lies in the library
 * set; a library folder itself (e.g. `domain`, reached by an index import) counts as inside.
 *
 * @param {string} relativePath
 * @returns {boolean}
 */
function isInLibrary(relativePath) {
  return libraryDirectories.some((directory) => `${relativePath}/`.startsWith(directory))
}

/**
 * The session core's folder, relative to the application source root with a trailing slash: its
 * `.ts` files may import only files inside it and in the library set, and no package. It is not
 * part of the library set: a library file still imports no session file.
 */
const sessionDirectory = 'session/'

/**
 * Whether a path relative to the application source root (forward slashes) lies in the session
 * folder; the folder itself counts as inside.
 *
 * @param {string} relativePath
 * @returns {boolean}
 */
function isInSession(relativePath) {
  return `${relativePath}/`.startsWith(sessionDirectory)
}

/**
 * The library-boundary label one specifier breaks, written in the library file at `relativePath`
 * (relative to the application source root, forward slashes), or undefined when it resolves inside
 * the library set (see `resolveSpecifier`).
 *
 * @param {string} relativePath
 * @param {string} specifier
 * @returns {string | undefined}
 */
function libraryBoundaryOf(relativePath, specifier) {
  const resolved = resolveSpecifier(relativePath, specifier)
  if (resolved === null) return 'library boundary: package import'
  const { target, escapesRoot } = resolved
  if (!escapesRoot && isInLibrary(target)) return undefined
  return `library boundary: resolves to ${target} outside the library set`
}

/**
 * The session-boundary label one specifier breaks, written in the session file at `relativePath`
 * (relative to the application source root, forward slashes), or undefined when it resolves inside
 * the session folder or the library set (see `resolveSpecifier`).
 *
 * @param {string} relativePath
 * @param {string} specifier
 * @returns {string | undefined}
 */
function sessionBoundaryOf(relativePath, specifier) {
  const resolved = resolveSpecifier(relativePath, specifier)
  if (resolved === null) return 'session boundary: package import'
  const { target, escapesRoot } = resolved
  if (!escapesRoot && (isInSession(target) || isInLibrary(target))) return undefined
  return `session boundary: resolves to ${target} outside session and the library set`
}

/**
 * Every import of one library file that leaves the library set or names a package, given its path
 * relative to the application source root (forward slashes, e.g. `domain/phrase/phrase.ts`) and
 * its contents (see `importViolations`).
 *
 * @param {string} relativePath
 * @param {string} contents
 * @returns {{ line: number, specifier: string, boundary: string }[]}
 */
// @spec-link [[module_library_code_boundary]]
export function libraryImportViolations(relativePath, contents) {
  return importViolations(relativePath, contents, libraryBoundaryOf)
}

/**
 * Every import of one session file that leaves the session folder and the library set or names a
 * package, given its path relative to the application source root (forward slashes, e.g.
 * `session/session-engine.ts`) and its contents (see `importViolations`).
 *
 * @param {string} relativePath
 * @param {string} contents
 * @returns {{ line: number, specifier: string, boundary: string }[]}
 */
// @spec-link [[module_session_code_boundary]]
export function sessionImportViolations(relativePath, contents) {
  return importViolations(relativePath, contents, sessionBoundaryOf)
}

/**
 * Scan every file under `sourceRoot` (the directory that stands for the application's `src/`)
 * with one of `extensions` (`.ts` alone by default) that `inScope` selects, and report each import
 * `violationsOf` finds, with paths relative to `sourceRoot` in forward slashes, so the same scan
 * runs over the real `src/` or over a fixture tree laid out like it.
 *
 * @param {string} sourceRoot
 * @param {(relativePath: string) => boolean} inScope
 * @param {(relativePath: string, contents: string) => { line: number, specifier: string, boundary: string }[]} violationsOf
 * @param {string[]} [extensions]
 * @returns {Promise<{ files: string[], violations: { file: string, line: number, specifier: string, boundary: string }[] }>}
 */
async function scanImportBoundary(sourceRoot, inScope, violationsOf, extensions = ['.ts']) {
  const files = (await authoredSourceFiles(sourceRoot))
    .map((absolutePath) => relative(sourceRoot, absolutePath).split(sep).join('/'))
    .filter((file) => extensions.includes(extname(file)) && inScope(file))
    .sort()
  const violations = []
  for (const file of files) {
    const contents = await readFile(join(sourceRoot, file), 'utf8')
    for (const violation of violationsOf(file, contents)) {
      violations.push({ file, ...violation })
    }
  }
  return { files, violations }
}

/**
 * Scan every `.ts` file of the library set under `sourceRoot` and report each import that leaves
 * the set or names a package (see `scanImportBoundary`). A library folder missing from the tree is
 * simply not scanned.
 *
 * @param {string} sourceRoot
 * @returns {Promise<{ files: string[], violations: { file: string, line: number, specifier: string, boundary: string }[] }>}
 */
// @spec-link [[module_library_code_boundary]]
export async function scanLibraryBoundary(sourceRoot) {
  return scanImportBoundary(sourceRoot, isInLibrary, libraryImportViolations)
}

/**
 * Scan every `.ts` file of the session folder under `sourceRoot` and report each import that
 * leaves session and the library set or names a package (see `scanImportBoundary`).
 *
 * @param {string} sourceRoot
 * @returns {Promise<{ files: string[], violations: { file: string, line: number, specifier: string, boundary: string }[] }>}
 */
// @spec-link [[module_session_code_boundary]]
export async function scanSessionBoundary(sourceRoot) {
  return scanImportBoundary(sourceRoot, isInSession, sessionImportViolations)
}

/**
 * The app's lower parts, relative to the application source root with a trailing slash: no file
 * under them imports from `components/`, the interface's components (the import-direction rule).
 */
const lowerLayerDirectories = ['storage/', 'jam/', 'audio/', 'midi/', 'notation/']

/** The interface's components, and the part of them a Jam view may not import from. */
const componentsDirectory = 'components/'
const workspaceComponentsDirectory = 'components/workspace/'

/**
 * The files the import-direction rule lets import from `components/` for now. Transitional:
 * `jam/jam-mode.ts` re-exports useJamHost and KeptDoodleStaff.vue from components/workspace/
 * until they move out of it; chunk 12c moves them and removes this exception.
 */
const transitionalDirectionExceptions = ['jam/jam-mode.ts']

/** The neutral module the interface, the application layer, storage and Jam share. */
const sharedDirectory = 'shared/'

/** What the neutral module may name by type only, never import by value. */
const sharedForbiddenValueDirectories = ['components/', 'workspace/', 'jam/']

/**
 * Whether a path relative to the application source root (forward slashes) lies under one of
 * `directories` (each with a trailing slash); the directory itself counts as inside.
 *
 * @param {string} relativePath
 * @param {string[]} directories
 * @returns {boolean}
 */
function isUnder(relativePath, directories) {
  return directories.some((directory) => `${relativePath}/`.startsWith(directory))
}

/**
 * Whether a path relative to the application source root (forward slashes) lies under one of the
 * app's lower parts (`lowerLayerDirectories`).
 *
 * @param {string} relativePath
 * @returns {boolean}
 */
function isInLowerLayer(relativePath) {
  return isUnder(relativePath, lowerLayerDirectories)
}

/**
 * Whether a path relative to the application source root (forward slashes) lies in the neutral
 * module.
 *
 * @param {string} relativePath
 * @returns {boolean}
 */
function isInShared(relativePath) {
  return isUnder(relativePath, [sharedDirectory])
}

/**
 * The import-direction label one specifier breaks, written in the lower-layer file at
 * `relativePath` (relative to the application source root, forward slashes), or undefined when it
 * resolves outside `components/` (a package included). A Jam view, a `.vue` file under `jam/`, may
 * import from `components/` outside `components/workspace/`.
 *
 * @param {string} relativePath
 * @param {string} specifier
 * @returns {string | undefined}
 */
function directionBoundaryOf(relativePath, specifier) {
  const resolved = resolveSpecifier(relativePath, specifier)
  if (resolved === null || resolved.escapesRoot) return undefined
  const { target } = resolved
  if (!isUnder(target, [componentsDirectory])) return undefined
  if (transitionalDirectionExceptions.includes(relativePath)) return undefined
  const isJamView = relativePath.startsWith('jam/') && extname(relativePath) === '.vue'
  if (isJamView && !isUnder(target, [workspaceComponentsDirectory])) return undefined
  return isJamView
    ? `import direction: a Jam view imports ${target} from components/workspace/`
    : `import direction: resolves to ${target} under components/`
}

/**
 * The neutral module's label one specifier breaks, written in the file at `relativePath` under
 * `shared/` (relative to the application source root, forward slashes), or undefined when it is
 * erased from the build (`typeOnly`) or resolves outside `components/`, `workspace/` and `jam/`.
 *
 * @param {string} relativePath
 * @param {string} specifier
 * @param {boolean} typeOnly
 * @returns {string | undefined}
 */
function sharedBoundaryOf(relativePath, specifier, typeOnly) {
  if (typeOnly) return undefined
  const resolved = resolveSpecifier(relativePath, specifier)
  if (resolved === null || resolved.escapesRoot) return undefined
  const { target } = resolved
  if (!isUnder(target, sharedForbiddenValueDirectories)) return undefined
  return `neutral module: value import of ${target}`
}

/**
 * Every import of one file under the app's lower parts (`storage/`, `jam/`, `audio/`, `midi/`,
 * `notation/`) that reaches the interface's components, given its path relative to the
 * application source root (forward slashes, e.g. `storage/records/setting-defaults.ts`) and its
 * contents, a `.vue` file's read through its scripts (see `importViolations`).
 *
 * @param {string} relativePath
 * @param {string} contents
 * @returns {{ line: number, specifier: string, boundary: string }[]}
 */
// @spec-link [[module_application_layer]]
export function directionImportViolations(relativePath, contents) {
  return importViolations(relativePath, contents, directionBoundaryOf)
}

/**
 * Every value import of one file of the neutral module (`shared/`) from `components/`,
 * `workspace/` or `jam/`, given its path relative to the application source root (forward
 * slashes, e.g. `shared/review-types.ts`) and its contents (see `importViolations`).
 *
 * @param {string} relativePath
 * @param {string} contents
 * @returns {{ line: number, specifier: string, boundary: string }[]}
 */
// @spec-link [[module_application_layer]]
export function sharedImportViolations(relativePath, contents) {
  return importViolations(relativePath, contents, sharedBoundaryOf)
}

/**
 * Scan every `.ts` and `.vue` file of the app's lower parts under `sourceRoot` and report each
 * import that reaches the interface's components (see `scanImportBoundary`).
 *
 * @param {string} sourceRoot
 * @returns {Promise<{ files: string[], violations: { file: string, line: number, specifier: string, boundary: string }[] }>}
 */
// @spec-link [[module_application_layer]]
export async function scanDirectionBoundary(sourceRoot) {
  return scanImportBoundary(sourceRoot, isInLowerLayer, directionImportViolations, ['.ts', '.vue'])
}

/**
 * Scan every `.ts` and `.vue` file of the neutral module under `sourceRoot` and report each value
 * import from `components/`, `workspace/` or `jam/` (see `scanImportBoundary`).
 *
 * @param {string} sourceRoot
 * @returns {Promise<{ files: string[], violations: { file: string, line: number, specifier: string, boundary: string }[] }>}
 */
// @spec-link [[module_application_layer]]
export async function scanSharedBoundary(sourceRoot) {
  return scanImportBoundary(sourceRoot, isInShared, sharedImportViolations, ['.ts', '.vue'])
}

/**
 * The build's module graph as scripts/module-graph-plugin.mjs writes it: every JS chunk, its file
 * name relative to the build output root, whether it is an entry, the chunks it imports statically
 * and dynamically, and the source modules it holds (paths from the project root, e.g.
 * `src/jam/jam-mode.ts`).
 *
 * @typedef {{ fileName: string, isEntry: boolean, imports: string[], dynamicImports: string[], modules: string[] }} GraphChunk
 * @typedef {{ chunks: GraphChunk[] }} ModuleGraph
 */

/** Where Jam's code lives, as the module graph names source modules. */
const jamSourceDirectory = 'src/jam/'

/**
 * The lexicon's words' file, as the module graph names it: the build-only module
 * `virtual:lexicon-words` that scripts/lexicon-words-plugin.ts emits as `assets/lexicon-words-*.js`.
 * The build emits it as an entry of its own so it exists whatever imports it; the app reaches it
 * only through a dynamic `import()`, so it is not one of the page's entries.
 */
const lexiconWordsFilePrefix = 'assets/lexicon-words-'
const lexiconWordsModule = 'virtual:lexicon-words'

/** Where the lexicon module and the lexicon page's code live, as the module graph names them. */
const lexiconSourceDirectories = ['src/lexicon/', 'src/components/lexicon/']

/**
 * Whether a chunk, by its file name relative to the build output root, is the lexicon's words'
 * file.
 *
 * @param {string} fileName
 * @returns {boolean}
 */
function isLexiconWordsFile(fileName) {
  return fileName.startsWith(lexiconWordsFilePrefix)
}

/**
 * The page's entry chunks: every entry chunk but the lexicon's words' file, which the build emits
 * as an entry only so that it exists on its own (see lexiconWordsFilePrefix).
 *
 * @param {ModuleGraph} graph
 * @returns {GraphChunk[]}
 */
// @spec-link [[module_lexicon_single_source]]
export function pageEntryChunks(graph) {
  return graph.chunks.filter((chunk) => chunk.isEntry && !isLexiconWordsFile(chunk.fileName))
}

/**
 * The build's module graph, read from `<outputRoot>/.vite/module-graph.json`. A missing
 * file fails loudly (ENOENT), like a missing dist/sw.js: the check needs a production build.
 *
 * @param {string} outputRoot the directory that stands for the build output `dist/`
 * @returns {Promise<ModuleGraph>}
 */
// @spec-link [[module_jam_code_boundary]]
export async function readModuleGraph(outputRoot) {
  const graph = JSON.parse(await readFile(join(outputRoot, '.vite', 'module-graph.json'), 'utf8'))
  if (typeof graph !== 'object' || graph === null || !Array.isArray(graph.chunks)) {
    throw new Error(`${join(outputRoot, '.vite', 'module-graph.json')} holds no chunks list`)
  }
  return graph
}

/**
 * The chunks of the first load: every page entry chunk (see pageEntryChunks) and every chunk they
 * import statically, transitively. Chunks imported only dynamically load on demand and stay out of
 * it.
 *
 * @param {ModuleGraph} graph
 * @returns {GraphChunk[]}
 */
function firstLoadChunks(graph) {
  const byFileName = new Map(graph.chunks.map((chunk) => [chunk.fileName, chunk]))
  const reached = new Set()
  const pending = pageEntryChunks(graph)
  while (pending.length > 0) {
    const chunk = pending.pop()
    if (chunk === undefined || reached.has(chunk)) continue
    reached.add(chunk)
    for (const imported of chunk.imports) {
      const importedChunk = byFileName.get(imported)
      if (importedChunk !== undefined) pending.push(importedChunk)
    }
  }
  return graph.chunks.filter((chunk) => reached.has(chunk))
}

/**
 * Every src/jam/ module the first load holds (see firstLoadChunks), with the chunk that
 * holds it: Jam's code must load only on demand, through its loader, so the list is empty in a
 * sound build.
 *
 * @param {ModuleGraph} graph
 * @returns {{ chunk: string, module: string }[]}
 */
// @spec-link [[module_jam_code_boundary]]
export function firstLoadJamViolations(graph) {
  return firstLoadChunks(graph).flatMap((chunk) =>
    chunk.modules
      .filter((module) => module.startsWith(jamSourceDirectory))
      .map((module) => ({ chunk: chunk.fileName, module })),
  )
}

/**
 * Every module of the lexicon module or the lexicon page (src/lexicon/, src/components/lexicon/),
 * and the lexicon's words (`virtual:lexicon-words`), that the first load holds (see
 * firstLoadChunks), with the chunk that holds it: they load only on demand, so the list is empty
 * in a sound build.
 *
 * @param {ModuleGraph} graph
 * @returns {{ chunk: string, module: string }[]}
 */
// @spec-link [[module_lexicon_single_source]]
export function firstLoadLexiconViolations(graph) {
  return firstLoadChunks(graph).flatMap((chunk) =>
    chunk.modules
      .filter(
        (module) =>
          module === lexiconWordsModule ||
          lexiconSourceDirectories.some((directory) => module.startsWith(directory)),
      )
      .map((module) => ({ chunk: chunk.fileName, module })),
  )
}

/** The accompaniment arranger, as the module graph names it. */
const arrangerModule = 'src/domain/backing/accompaniment-arranger.ts'

/**
 * The accompaniment arranger, if the first load holds it (see firstLoadChunks), with the chunk
 * that holds it: the session's phrase steps call it right before queuing a phrase, and they load
 * with the session controller, on demand, so the list is empty in a sound build.
 *
 * @param {ModuleGraph} graph
 * @returns {{ chunk: string, module: string }[]}
 */
export function firstLoadArrangerViolations(graph) {
  return firstLoadChunks(graph).flatMap((chunk) =>
    chunk.modules
      .filter((module) => module === arrangerModule)
      .map((module) => ({ chunk: chunk.fileName, module })),
  )
}

/**
 * The production migration steps' modules, as the module graph names them: the list the
 * database imports on demand and the four steps it holds.
 */
const upgradeStepModules = [
  'src/storage/migrations/production-migrations.ts',
  'src/storage/migrations/kept-sessions-v2.ts',
  'src/storage/migrations/settings-v3.ts',
  'src/storage/migrations/kept-sessions-v4.ts',
  'src/storage/migrations/presets-and-kept-sessions-v5.ts',
]

/**
 * Every module of the production migration steps the first load holds (see firstLoadChunks), with
 * the chunk that holds it: the database imports them only when an upgrade is due, so the list is
 * empty in a sound build.
 *
 * @param {ModuleGraph} graph
 * @returns {{ chunk: string, module: string }[]}
 */
// @spec-link [[module_database_upgrade_step_loading]]
export function firstLoadUpgradeStepViolations(graph) {
  return firstLoadChunks(graph).flatMap((chunk) =>
    chunk.modules
      .filter((module) => upgradeStepModules.includes(module))
      .map((module) => ({ chunk: chunk.fileName, module })),
  )
}

/**
 * The modules of Jam's host outside src/jam/, as the module graph names them: Jam's by what they
 * serve (module_jam_host_seam), they load with Jam's code, out of the first load.
 */
const jamHostModules = [
  'src/components/workspace/use-jam-host.ts',
  'src/components/workspace/use-jam-settings.ts',
  'src/components/workspace/use-jam-idle-cue.ts',
  'src/components/workspace/use-fresh-jam.ts',
  'src/components/workspace/use-jam-bar.ts',
  'src/components/workspace/use-jam-pregeneration.ts',
  'src/components/workspace/jam-pregeneration.ts',
  'src/components/workspace/use-kept-doodle-host.ts',
  'src/components/workspace/use-kept-doodle-jam.ts',
  'src/components/workspace/use-kept-doodle-phrase.ts',
  'src/components/workspace/use-jam-view-props.ts',
  'src/components/workspace/use-tap-tempo-host.ts',
  'src/components/workspace/jam-session-cue.ts',
  'src/components/workspace/workspace-review-jam-ports.ts',
  'src/components/workspace/KeptDoodleStaff.vue',
]

/**
 * Every module of Jam's host outside src/jam/ the first load holds (see firstLoadChunks), with the
 * chunk that holds it: the shell's Jam host seam reaches them only once Jam's code has loaded, so
 * the list is empty in a sound build.
 *
 * @param {ModuleGraph} graph
 * @returns {{ chunk: string, module: string }[]}
 */
// @spec-link [[module_jam_host_seam]]
export function firstLoadJamHostViolations(graph) {
  return firstLoadChunks(graph).flatMap((chunk) =>
    chunk.modules
      .filter((module) => jamHostModules.includes(module))
      .map((module) => ({ chunk: chunk.fileName, module })),
  )
}

/**
 * The lexicon's words' file in the build, by file name, for the check's report of its size; an
 * empty list when the build has none.
 *
 * @param {ModuleGraph} graph
 * @returns {string[]}
 */
export function lexiconWordsFileNames(graph) {
  return graph.chunks.map((chunk) => chunk.fileName).filter(isLexiconWordsFile)
}

/**
 * Per-chunk minified-size budgets (bytes), matched by file-name prefix, for every JS chunk but the
 * page's entry chunk, which the first-load budget covers. The lazy VexFlow engraver chunk
 * (src/notation/vexflow-engraver-loader.ts) holds VexFlow's core build and is intentionally
 * large (its notation fonts are separate woff2 files) -- see its budget and the matching comment
 * on vite.config.ts's `chunkSizeWarningLimit`, which silences Vite's own generic size warning in
 * favor of this
 * targeted check. The lexicon's words' file holds every shown entry's text (v3.4, spec D549: room
 * for the lexicon to grow by half). Every other JS chunk is expected to stay small; an unmatched
 * chunk falls back to the tightest budget so unexpected new chunks are still guarded.
 */
const generationWorkerChunkByteBudget = 170 * 1024
const vexflowEngraverChunkByteBudget = 800 * 1024
const lexiconWordsChunkByteBudget = 448 * 1024
const defaultChunkByteBudget = 100 * 1024

const chunkByteBudgets = [
  {
    prefix: 'generation.worker-',
    budget: generationWorkerChunkByteBudget,
    label: 'generation Worker chunk (generation.worker-*.js)',
  },
  {
    prefix: 'vexflow-engraver-',
    budget: vexflowEngraverChunkByteBudget,
    label: 'VexFlow engraver chunk (vexflow-engraver-*.js)',
  },
  {
    prefix: 'lexicon-words-',
    budget: lexiconWordsChunkByteBudget,
    label: "lexicon's words' file (lexicon-words-*.js)",
  },
]

/**
 * The size budget of one JS chunk of `dist/assets/`, by its file name there (e.g.
 * `lexicon-words-abc.js`), with the label the check reports it under.
 *
 * @param {string} assetName
 * @returns {{ budget: number, label: string }}
 */
// @spec-link [[module_lexicon_single_source]]
export function chunkByteBudget(assetName) {
  const matched = chunkByteBudgets.find(({ prefix }) => assetName.startsWith(prefix))
  return matched ?? { budget: defaultChunkByteBudget, label: 'other JS chunk' }
}

/**
 * The chunks that hold Jam's code (any src/jam/ module), by file name, for the check's
 * report of their sizes.
 *
 * @param {ModuleGraph} graph
 * @returns {string[]}
 */
// @spec-link [[module_jam_code_boundary]]
export function jamChunkFileNames(graph) {
  return graph.chunks
    .filter((chunk) => chunk.modules.some((module) => module.startsWith(jamSourceDirectory)))
    .map((chunk) => chunk.fileName)
}

/**
 * The byte sizes of the given chunks of the build output, as `<file name> <size> B`
 * separated by commas, for the check's report.
 *
 * @param {string} outputRoot the directory that stands for the build output `dist/`
 * @param {string[]} fileNames chunk file names relative to `outputRoot`
 * @returns {Promise<string>}
 */
async function chunkSizes(outputRoot, fileNames) {
  const sized = await Promise.all(
    fileNames.map(
      async (fileName) => `${fileName} ${(await stat(join(outputRoot, fileName))).size} B`,
    ),
  )
  return sized.join(', ')
}

/**
 * The JavaScript the browser loads at startup, as the first-load budget counts it: the
 * entry chunk `index-*.js` and every chunk it imports statically, transitively (see
 * firstLoadChunks), in minified bytes on disk. Chunks reached only through a dynamic `import()`
 * load on demand and are not counted. Gives the total, which the budget gates, and the entry
 * chunks' own bytes, which the check only reports.
 *
 * @param {string} outputRoot the directory that stands for the build output `dist/`
 * @param {ModuleGraph} graph the build's module graph (see readModuleGraph)
 * @returns {Promise<{ totalBytes: number, entryBytes: number, chunks: { fileName: string, bytes: number, isEntry: boolean }[] }>}
 */
export async function startupJavaScriptBytes(outputRoot, graph) {
  const chunks = await Promise.all(
    firstLoadChunks(graph).map(async ({ fileName, isEntry }) => ({
      fileName,
      bytes: (await stat(join(outputRoot, fileName))).size,
      isEntry,
    })),
  )
  let totalBytes = 0
  let entryBytes = 0
  for (const { bytes, isEntry } of chunks) {
    totalBytes += bytes
    if (isEntry) entryBytes += bytes
  }
  return { totalBytes, entryBytes, chunks }
}

/**
 * The full boundary verification run by `npm run verify:boundaries`: the authored-source
 * scan of `src/`, the library boundary (every `.ts` file of src/domain/, src/generation-worker/,
 * src/export/midi/ and src/export/musicxml/ imports only those folders and no package), the
 * session boundary (every `.ts` file of src/session/ imports only src/session/ and the library
 * set, and no package), the
 * Workbox runtime-caching setting, the precache manifest, the build output's
 * audio-asset scan, the first-load budget (all JavaScript loaded at startup), the per-chunk size
 * budgets (the lexicon's words' file included), Jam's code boundary (no src/jam/ module in the
 * first load) and the lexicon's (no src/lexicon/ or src/components/lexicon/ module, and none of
 * the lexicon's words, in the first load), both read from the build's module graph. Throws with
 * every violation found.
 */
async function verifyBoundaries() {
  const { files, violations: sourceViolations } = await scanSourceBoundaries(
    fileURLToPath(new URL('../src/', import.meta.url)),
  )
  const violations = sourceViolations.map(({ file, boundary }) => `src/${file} (${boundary})`)

  const { files: libraryFiles, violations: libraryViolations } = await scanLibraryBoundary(
    fileURLToPath(new URL('../src/', import.meta.url)),
  )
  for (const { file, line, specifier, boundary } of libraryViolations) {
    violations.push(`src/${file}:${line} imports '${specifier}' (${boundary})`)
  }

  const { files: sessionFiles, violations: sessionViolations } = await scanSessionBoundary(
    fileURLToPath(new URL('../src/', import.meta.url)),
  )
  for (const { file, line, specifier, boundary } of sessionViolations) {
    violations.push(`src/${file}:${line} imports '${specifier}' (${boundary})`)
  }

  const { files: directionFiles, violations: directionViolations } = await scanDirectionBoundary(
    fileURLToPath(new URL('../src/', import.meta.url)),
  )
  for (const { file, line, specifier, boundary } of directionViolations) {
    violations.push(`src/${file}:${line} imports '${specifier}' (${boundary})`)
  }

  const { files: sharedFiles, violations: sharedViolations } = await scanSharedBoundary(
    fileURLToPath(new URL('../src/', import.meta.url)),
  )
  for (const { file, line, specifier, boundary } of sharedViolations) {
    violations.push(`src/${file}:${line} imports '${specifier}' (${boundary})`)
  }

  const viteConfigPath = new URL('../vite.config.ts', import.meta.url)
  const viteConfig = await readFile(viteConfigPath, 'utf8')
  if (!/runtimeCaching\s*:\s*\[\s*\]/u.test(viteConfig)) {
    violations.push('vite.config.ts (runtimeCaching must be an explicit empty array)')
  }

  // The precache checks below need a production build (`npm run build`) to exist; a missing
  // dist/sw.js fails loudly here (ENOENT) rather than silently skipping the check.
  const serviceWorkerPath = new URL('../dist/sw.js', import.meta.url)
  const distAssetsPath = new URL('../dist/assets/', import.meta.url)
  const serviceWorker = await readFile(serviceWorkerPath, 'utf8')

  const precachedUrls = new Set(
    [...serviceWorker.matchAll(/url:"([^"]+)"/gu)].map((match) => match[1]),
  )

  if (!precachedUrls.has('index.html')) {
    violations.push('dist/sw.js (index.html is missing from precacheAndRoute)')
  }

  const { files: outputFiles, violations: outputViolations } = await scanBuildOutputBoundaries(
    fileURLToPath(new URL('../dist/', import.meta.url)),
  )
  for (const { file, boundary } of outputViolations) {
    violations.push(`dist/${file} (${boundary})`)
  }

  // Every emitted JS/CSS/woff2 asset (the main chunk, the lazy notation chunk, the worker chunk, the
  // self-hosted fonts) must be offline-available, so each one must appear in the precache manifest.
  const precacheableExtensions = new Set(['.js', '.css', '.woff2'])
  const assetEntries = await readdir(distAssetsPath.pathname, { withFileTypes: true })
  let precacheableAssetCount = 0
  for (const entry of assetEntries) {
    if (!entry.isFile() || !precacheableExtensions.has(extname(entry.name))) continue
    precacheableAssetCount += 1
    const precacheUrl = `assets/${entry.name}`
    if (!precachedUrls.has(precacheUrl)) {
      violations.push(`dist/sw.js (${precacheUrl} is missing from precacheAndRoute)`)
    }
  }

  /**
   * The first-load budget (bytes): all JavaScript loaded at startup, the entry chunk index-*.js and
   * every chunk it imports statically, transitively, minified on disk (startupJavaScriptBytes). The
   * entry chunk alone is reported, not gated. v3.3 wave 4 (spec D536, the owner's ruling on O235,
   * replacing spec D504's 320 KiB budget on the entry chunk alone): 400 KiB; at the wave-4 gate the
   * startup total was 385,440 B (wave 3: 380,072 B), the entry chunk 330,428 B of it.
   */
  const startupJavaScriptByteBudget = 400 * 1024

  const distRoot = fileURLToPath(new URL('../dist/', import.meta.url))
  const moduleGraph = await readModuleGraph(distRoot)
  const entryChunks = pageEntryChunks(moduleGraph).map((chunk) => chunk.fileName)

  const startup = await startupJavaScriptBytes(distRoot, moduleGraph)
  if (startup.totalBytes > startupJavaScriptByteBudget) {
    violations.push(
      `dist/assets (startup JavaScript exceeds the first-load budget: ${startup.totalBytes} B in ${startup.chunks.length} chunk(s) > ${startupJavaScriptByteBudget} B)`,
    )
  }

  let jsChunkCount = 0
  for (const entry of assetEntries) {
    if (!entry.isFile() || extname(entry.name) !== '.js') continue
    jsChunkCount += 1
    if (entryChunks.includes(`assets/${entry.name}`)) continue
    const { budget, label } = chunkByteBudget(entry.name)
    const { size } = await stat(join(distAssetsPath.pathname, entry.name))
    if (size > budget) {
      violations.push(
        `dist/assets/${entry.name} (${label} exceeds its budget: ${Math.round(size / 1024)} kB > ${Math.round(budget / 1024)} kB)`,
      )
    }
  }

  // Jam's code boundary: no src/jam/ module in the entry chunk or a chunk it imports statically.
  for (const { chunk, module } of firstLoadJamViolations(moduleGraph)) {
    violations.push(`dist/${chunk} (Jam's code boundary: ${module} is in the first load)`)
  }

  // The lexicon's boundary: no module of the lexicon module or page, and none of its words, in the
  // first load.
  for (const { chunk, module } of firstLoadLexiconViolations(moduleGraph)) {
    violations.push(
      `dist/${chunk} (the lexicon's first-load boundary: ${module} is in the first load)`,
    )
  }
  // The arranger's boundary: it loads with the session controller, not in the first load.
  for (const { chunk, module } of firstLoadArrangerViolations(moduleGraph)) {
    violations.push(
      `dist/${chunk} (the arranger's first-load boundary: ${module} is in the first load)`,
    )
  }
  // The upgrade steps' boundary: the database imports them only when an upgrade is due.
  for (const { chunk, module } of firstLoadUpgradeStepViolations(moduleGraph)) {
    violations.push(
      `dist/${chunk} (the upgrade steps' first-load boundary: ${module} is in the first load)`,
    )
  }
  // Jam's host's boundary: the shell's Jam host seam reaches it only once Jam's code has loaded.
  for (const { chunk, module } of firstLoadJamHostViolations(moduleGraph)) {
    violations.push(
      `dist/${chunk} (Jam's host's first-load boundary: ${module} is in the first load)`,
    )
  }

  const lexiconWordsFiles = lexiconWordsFileNames(moduleGraph)
  if (lexiconWordsFiles.length !== 1) {
    violations.push(
      `dist/assets (the build must emit exactly one lexicon's words' file lexicon-words-*.js, found ${lexiconWordsFiles.length})`,
    )
  }

  if (violations.length > 0) {
    throw new Error(`Boundary violation(s) found: ${violations.join('; ')}`)
  }

  console.log(
    `Boundary verification passed for ${files.length} authored source files, ${outputFiles.length} build-output files with no audio, MIDI or sample file (no recorded sound), ${precacheableAssetCount} precacheable dist/assets entries, and ${jsChunkCount} JS chunk(s) within budget ` +
      `(startup JavaScript ${startupJavaScriptByteBudget / 1024} kB, generation.worker ${generationWorkerChunkByteBudget / 1024} kB, vexflow-engraver ${vexflowEngraverChunkByteBudget / 1024} kB, lexicon-words ${lexiconWordsChunkByteBudget / 1024} kB, other ${defaultChunkByteBudget / 1024} kB).`,
  )
  console.log(
    `First-load budget passed: startup JavaScript ${startup.totalBytes} B of ${startupJavaScriptByteBudget} B, in ${startup.chunks.length} chunk(s) (the entry chunk and its static imports). ` +
      `Entry chunk alone (reported, not gated): ${startup.entryBytes} B.`,
  )
  console.log(
    `Library boundary passed: ${libraryFiles.length} library files import only the library set and no package.`,
  )
  console.log(
    `Session boundary passed: ${sessionFiles.length} session files import only session, the library set and no package.`,
  )
  console.log(
    `Import direction passed: ${directionFiles.length} files under src/storage/, src/jam/, src/audio/, src/midi/ and src/notation/ import nothing under src/components/ (a Jam view only its shared pieces outside src/components/workspace/). ` +
      `Neutral module passed: ${sharedFiles.length} src/shared/ files import nothing under src/components/, src/workspace/ or src/jam/ by value.`,
  )
  const jamChunks = jamChunkFileNames(moduleGraph)
  console.log(
    `Jam's code boundary passed: no src/jam/ module in the first load. Entry chunk: ${await chunkSizes(distRoot, entryChunks)}. ` +
      `Jam's chunks: ${jamChunks.length > 0 ? await chunkSizes(distRoot, jamChunks) : 'none in the build'}.`,
  )
  console.log(
    `The lexicon's first-load boundary passed: no src/lexicon/ or src/components/lexicon/ module, and not the lexicon's words, in the first load. ` +
      `The lexicon's words' file: ${await chunkSizes(distRoot, lexiconWordsFiles)} of ${lexiconWordsChunkByteBudget} B.`,
  )
  console.log(
    `The arranger's first-load boundary passed: ${arrangerModule} is not in the first load.`,
  )
  console.log(
    `The upgrade steps' first-load boundary passed: no module of src/storage/migrations/production-migrations.ts or its four steps in the first load.`,
  )
  console.log(
    `Jam's host's first-load boundary passed: none of the ${jamHostModules.length} modules of Jam's host outside src/jam/ in the first load.`,
  )
}

// Runs the verification only when this file is the Node entry point (`node scripts/verify-boundaries.mjs`),
// so importing it for its exported scan does not also read `dist/`.
if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await verifyBoundaries()
}
