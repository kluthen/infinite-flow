/**
 * The sound library's lazy chunk: its entry, reached only through the loader's dynamic `import()`
 * (./sound-library-loader.ts, wired in ./browser-audio-transport.ts), never imported statically,
 * so none of it is in the first load. Its setup works on the context it is given and creates
 * none: it adds the drum-kit worklet module (its own JavaScript file, from the app's origin),
 * generates the reverb's impulse and builds the one convolver, then resolves the library's voices
 * on that context (./native-voices.ts).
 */

import drumKitWorkletUrl from './worklets/drum-kit.worklet.ts?worker&url'
import { createNativeVoices, type CreateDrumNode } from './native-voices'
import type {
  SoundLibraryBufferPort,
  SoundLibraryContextPort,
  SoundLibraryModule,
} from './sound-library-ports'
import { DRUM_KIT_PROCESSOR } from './worklets/drum-kit-protocol'
import { createWhiteNoise } from './worklets/white-noise'

/** The reverb impulse's length, in seconds: the time it takes to fall 60 dB. */
export const REVERB_SECONDS = 1.5

/** The impulse noise's seeds, one per channel, so the reverb is the same on every run. */
const IMPULSE_SEEDS = [0x1b87_3593, 0x2c1b_3c6d] as const

/**
 * The reverb's impulse on `context`: two channels of `REVERB_SECONDS` of seeded white noise,
 * each falling exponentially by 60 dB over its length, made with `context.createBuffer`.
 */
// @spec-link [[module_sound_library_voices]]
// @spec-link [[rule_no_recorded_sound]]
export function generateReverbImpulse(context: SoundLibraryContextPort): SoundLibraryBufferPort {
  const { sampleRate } = context
  const length = Math.ceil(REVERB_SECONDS * sampleRate)
  const impulse = context.createBuffer(IMPULSE_SEEDS.length, length, sampleRate)
  const fallPerSample = 0.001 ** (1 / length)
  IMPULSE_SEEDS.forEach((seed, channel) => {
    const noise = createWhiteNoise(seed)
    const samples = impulse.getChannelData(channel)
    let level = 1
    for (let frame = 0; frame < length; frame += 1) {
      samples[frame] = noise() * level
      level *= fallPerSample
    }
  })
  return impulse
}

/**
 * The library's setup with its seams: `workletUrl` is the drum-kit worklet module's URL, and
 * `createDrumNode` makes a drum-kit worklet node. The setup adds the module, generates the impulse,
 * builds the convolver and resolves the voices; it rejects when adding the module fails.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[module_sound_library_voices]]
export function createSoundLibrary(
  workletUrl: string,
  createDrumNode: CreateDrumNode,
): SoundLibraryModule {
  return {
    setUp: async (context) => {
      await context.audioWorklet.addModule(workletUrl)
      const convolver = context.createConvolver()
      convolver.buffer = generateReverbImpulse(context)
      return createNativeVoices(context, convolver, createDrumNode)
    },
  }
}

/**
 * A drum-kit worklet node on the browser's own audio context; throws on any other context, since
 * a worklet node can only be built on a real one.
 */
const createBrowserDrumNode: CreateDrumNode = (context, options) => {
  if (!(context instanceof BaseAudioContext)) {
    throw new Error('The drum kit needs a browser audio context')
  }
  return new AudioWorkletNode(context, DRUM_KIT_PROCESSOR, {
    ...options,
    outputChannelCount: [...options.outputChannelCount],
  })
}

/** The library as its chunk exports it: `setUp` resolves the instance on `context`. */
// @spec-link [[module_sound_library_loading]]
export const soundLibrary: SoundLibraryModule = createSoundLibrary(
  drumKitWorkletUrl,
  createBrowserDrumNode,
)
