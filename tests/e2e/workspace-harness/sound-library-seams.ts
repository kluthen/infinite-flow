/**
 * The workspace harness's sound-library seam: the page's loader, on a fake library chunk the URL
 * chooses with `?soundLibrary=`: `ready` (the default: the chunk has loaded and every setup ends
 * at once), `loading` (the chunk stays loading until `soundLibrary.finishLoading()`), `failed`
 * (the chunk failed to load) or `setup-fails` (the chunk loads, every setup fails). With
 * `?audio=real` the real Web Audio output opens each session's view of the library through this
 * loader; the fake audio rig has no Web Audio context, so there only the state is published.
 * Failures the loader reports are recorded for `soundLibrary.failures()`.
 */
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

/** Build the harness's loader in `mode`, its failures recorded, and its API. */
export function createHarnessSoundLibrary(mode: FakeSoundLibraryMode): HarnessSoundLibrary {
  const failures: string[] = []
  const library = createFakeSoundLibrary(mode, (error) => {
    failures.push(error instanceof Error ? error.message : String(error))
  })
  return {
    loader: library.loader,
    api: {
      mode: () => mode,
      state: () => library.loader.state(),
      finishLoading: library.finishLoading,
      failures: () => [...failures],
    },
  }
}
