/**
 * The workspace harness's sound-library seam: the page's loader, on a library chunk the URL
 * chooses with `?soundLibrary=`: `ready` (the default: the chunk has loaded), `loading` (the chunk
 * stays loading until `soundLibrary.finishLoading()`), `failed` (the chunk failed to load) or
 * `setup-fails` (the chunk loads, every setup fails). With `?audio=real` the chunk that loads is
 * the real library (src/audio/sound-library.ts), each note it is asked to play recorded for
 * `soundLibrary.libraryNotes()`, each part's note for `soundLibrary.libraryPartNotes()` and each
 * session's end on it (its drum kit's end) for `soundLibrary.drumKitEnds()`, a part named to
 * `soundLibrary.failPart()` throwing on its notes from then on; the real Web Audio output opens
 * each session's view of the library through this loader. The fake audio rig has no Web Audio
 * context, so there the chunk is a fake whose setups end at once and only the state is published.
 * Failures the loader reports are recorded for `soundLibrary.failures()`.
 */
import type { PartVoice } from '../../../src/domain/backing/accompaniment-part'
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

/** What the real library's instances were asked, and the parts made to throw. */
interface RealLibraryRecord {
  readonly played: WorkspaceHarnessLibraryNote[]
  readonly playedParts: WorkspaceHarnessLibraryPartNote[]
  readonly drumKitEnds: number[]
  readonly failing: Set<PartVoice>
}

/**
 * The real library, each note and part note its instances are asked to play and each session's
 * end recorded in `record`, a part note of a part in `record.failing` recorded, then thrown on.
 */
function recordingRealLibrary(record: RealLibraryRecord): SoundLibraryModule {
  return {
    setUp: async (context) => {
      const instance = await soundLibrary.setUp(context)
      return {
        ...instance,
        playNote: (voice, note, dry, wet) => {
          record.played.push({ voice, pitch: note.pitch, at: note.at, until: note.until })
          instance.playNote(voice, note, dry, wet)
        },
        playPart: (note, dry, wet, onFailure) => {
          const { voice, at, until, phraseAt } = note
          record.playedParts.push({ voice, at, until, phraseAt })
          if (record.failing.has(voice)) {
            throw new Error(`Workspace harness: the ${voice} part's sounds fail (failPart)`)
          }
          instance.playPart(note, dry, wet, onFailure)
        },
        endSession: (drums, at) => {
          record.drumKitEnds.push(at)
          instance.endSession(drums, at)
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
  const record: RealLibraryRecord = {
    played: [],
    playedParts: [],
    drumKitEnds: [],
    failing: new Set(),
  }
  const library = createFakeSoundLibrary(
    mode,
    (error) => {
      failures.push(error instanceof Error ? error.message : String(error))
    },
    realLibrary ? recordingRealLibrary(record) : undefined,
  )
  return {
    loader: library.loader,
    api: {
      mode: () => mode,
      state: () => library.loader.state(),
      finishLoading: library.finishLoading,
      failures: () => [...failures],
      libraryNotes: () => record.played.map((note) => ({ ...note })),
      libraryPartNotes: () => record.playedParts.map((note) => ({ ...note })),
      drumKitEnds: () => [...record.drumKitEnds],
      failPart: (part) => {
        if (!realLibrary) {
          throw new Error('Workspace harness: soundLibrary.failPart() needs ?audio=real')
        }
        record.failing.add(part)
      },
    },
  }
}
