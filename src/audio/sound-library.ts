/**
 * The sound library's lazy chunk: its entry, reached only through the loader's dynamic `import()`
 * (./sound-library-loader.ts, wired in ./browser-audio-transport.ts), never imported statically,
 * so none of it is in the first load. Its setup works on the context it is given and creates
 * none. In this form the setup only names that context; the worklet module and the generated
 * buffers are added to it as the library's voices are built.
 */

import type { SoundLibraryModule } from './sound-library-ports'

/** The library as its chunk exports it: `setUp` resolves the instance on `context`. */
// @spec-link [[module_sound_library_loading]]
export const soundLibrary: SoundLibraryModule = {
  setUp: (context) => Promise.resolve({ context }),
}
