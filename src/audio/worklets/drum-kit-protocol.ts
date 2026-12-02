/**
 * What the sound library's drum-kit node (./../native-voices.ts) and its worklet processor
 * (./drum-kit.worklet.ts) agree on: the processor's name, the options it is built with and the
 * messages the node posts to it. Times are audio-clock seconds.
 */

import type { LibraryDrum, LibraryDrumName } from '../sound-roles'

/** The name the drum-kit worklet registers its processor under. */
export const DRUM_KIT_PROCESSOR = 'infinite-flow-drum-kit'

/** The processor's options: every drum's data entry, by name. */
export type DrumKitOptions = Readonly<Record<LibraryDrumName, LibraryDrum>>

/**
 * A message to the processor: `hit` sounds `drum` from audio time `at` at `velocity` (0 to 1);
 * `end` stops the processor at audio time `at`, every hit still ringing included.
 */
// @spec-link [[module_sound_library_voices]]
export type DrumKitMessage =
  | {
      readonly type: 'hit'
      readonly drum: LibraryDrumName
      readonly at: number
      readonly velocity: number
    }
  | { readonly type: 'end'; readonly at: number }

/** The one message the processor posts back: it has ended and renders no more. */
export const DRUM_KIT_ENDED = 'ended'
