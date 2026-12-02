/**
 * The workspace harness's sound-library seam: the page's loader, on a library chunk the URL
 * chooses with `?soundLibrary=`: `ready` (the default: the chunk has loaded), `loading` (the chunk
 * stays loading until `soundLibrary.finishLoading()`), `failed` (the chunk failed to load) or
 * `setup-fails` (the chunk loads, every setup fails). With `?audio=real` the chunk that loads is
 * the real library (src/audio/sound-library.ts), each note it is asked to play recorded for
 * `soundLibrary.libraryNotes()`, and the real Web Audio output opens each session's view of the
 * library through this loader; the fake audio rig has no Web Audio context, so there the chunk is
 * a fake whose setups end at once and only the state is published. Failures the loader reports
 * are recorded for `soundLibrary.failures()`.
 */
import type { SoundLibraryModule } from '../../../src/audio/sound-library-ports'
import { soundLibrary } from '../../../src/audio/sound-library'
import type { SoundLibraryLoader } from '../../../src/audio/sound-library-loader'
import {
  createFakeSoundLibrary,
  type FakeSoundLibraryMode,
} from '../../unit/audio/fake-sound-library'

/** The harness's page loader and the API published for specs. */
export interface HarnessSoundLibrary {
  readonly loader: SoundLibraryLoader
  readonly api: WorkspaceHarnessSoundLibraryApi
}

/** The sound-library mode the page URL asks for: `?soundLibrary=`, `ready` by default. */
export function harnessSoundLibraryMode(search: string): FakeSoundLibraryMode {
  const mode = new URLSearchParams(search).get('soundLibrary')
  if (mode === null) return 'ready'
  if (mode === 'ready' || mode === 'loading' || mode === 'failed' || mode === 'setup-fails') {
    return mode
  }
  throw new Error(
    `Workspace harness: unknown sound-library mode "${mode}"; use "ready", "loading", "failed" or "setup-fails"`,
  )
}

/** The real library, each note its instances are asked to play pushed onto `played`. */
function recordingRealLibrary(played: WorkspaceHarnessLibraryNote[]): SoundLibraryModule {
  return {
    setUp: async (context) => {
      const instance = await soundLibrary.setUp(context)
      return {
        ...instance,
        playNote: (voice, note, dry, wet) => {
          played.push({ voice, pitch: note.pitch, at: note.at, until: note.until })
          instance.playNote(voice, note, dry, wet)
        },
      }
    },
  }
}

/**
 * Build the harness's loader in `mode`, its failures recorded, and its API. With `realLibrary`
 * (the page's `?audio=real`), the chunk that loads is the real library, its notes recorded.
 */
export function createHarnessSoundLibrary(
  mode: FakeSoundLibraryMode,
  realLibrary: boolean,
): HarnessSoundLibrary {
  const failures: string[] = []
  const played: WorkspaceHarnessLibraryNote[] = []
  const library = createFakeSoundLibrary(
    mode,
    (error) => {
      failures.push(error instanceof Error ? error.message : String(error))
    },
    realLibrary ? recordingRealLibrary(played) : undefined,
  )
  return {
    loader: library.loader,
    api: {
      mode: () => mode,
      state: () => library.loader.state(),
      finishLoading: library.finishLoading,
      failures: () => [...failures],
      libraryNotes: () => played.map((note) => ({ ...note })),
    },
  }
}
