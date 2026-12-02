/**
 * The sound library's one AudioWorklet: a processor that sounds the kick, the snare and the hi-hat
 * into one mono output, each hit at the exact sample frame of the audio time its message gives,
 * rendered by ./drum-kit-dsp.ts. Built as its own JavaScript file, loaded from the app's own origin
 * by the library's setup.
 */

import { createDrumKit, type DrumKit } from './drum-kit-dsp'
import { DRUM_KIT_ENDED, DRUM_KIT_PROCESSOR } from './drum-kit-protocol'

/** The worklet scope's sample rate and current frame (the DOM library lacks its types). */
declare const sampleRate: number
declare const currentFrame: number

/** The worklet scope's processor base class: its message port to the node. */
declare class AudioWorkletProcessor {
  readonly port: MessagePort
  constructor()
}

/** The worklet scope's processor registration. */
declare function registerProcessor(
  name: string,
  processor: new (options: { processorOptions?: unknown }) => AudioWorkletProcessor,
): void

/** The drum-kit processor: the node's messages to the kit, the kit's samples to the output. */
// @spec-link [[module_sound_library_voices]]
class DrumKitProcessor extends AudioWorkletProcessor {
  private readonly kit: DrumKit

  /** Build the kit from the node's processor options; throws on malformed options. */
  constructor(options: { processorOptions?: unknown }) {
    super()
    this.kit = createDrumKit(options.processorOptions, sampleRate)
    this.port.onmessage = (event: MessageEvent<unknown>) => this.kit.receive(event.data)
  }

  /**
   * Render one block into the first output's first channel; once the kit has ended, tell the
   * node and return false so the browser stops calling it.
   */
  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const channel = outputs[0]?.[0]
    if (channel === undefined) throw new Error('The drum kit has no output channel to render into')
    const running = this.kit.render(channel, currentFrame)
    if (!running) this.port.postMessage(DRUM_KIT_ENDED)
    return running
  }
}

registerProcessor(DRUM_KIT_PROCESSOR, DrumKitProcessor)
