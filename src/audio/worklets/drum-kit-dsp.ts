/**
 * The sound library's drum synthesis, as plain functions of sample frames, so it runs the same in
 * the worklet processor (./drum-kit.worklet.ts) and in a unit test: a kit that takes the node's
 * messages, queues each hit at its exact sample frame and renders blocks of mono samples. Each drum
 * is one voice: a new hit restarts it.
 */

import type { LibraryDrum, LibraryDrumName } from '../sound-roles'
import type { DrumKitMessage, DrumKitOptions } from './drum-kit-protocol'
import { createWhiteNoise } from './white-noise'

/** The drums, in the order the kit sums them. */
const DRUM_NAMES: readonly LibraryDrumName[] = ['kick', 'snare', 'hi-hat']

/** The metal drum's square waves, in hertz: the classic drum-machine hi-hat set. */
const METAL_HZ = [205.3, 304.4, 369.6, 522.7, 540, 800] as const

/** The metal drum's high-pass corner, in hertz, and its resonance. */
const METAL_HIGHPASS_HZ = 7000
const METAL_HIGHPASS_Q = 0.707

/** Below this level a ringing drum is silent and stops. */
const SILENT_LEVEL = 1e-4

/** The noise's fixed seed, so a kit's noise is the same on every run. */
const NOISE_SEED = 0x2f6b_1d3a

/** One queued hit: its drum, its sample frame and its velocity. */
interface QueuedHit {
  readonly drum: LibraryDrumName
  readonly frame: number
  readonly velocity: number
}

/** A drum's ringing state: its level now, its per-sample fall, its age in samples, its phase. */
interface DrumVoice {
  readonly drum: LibraryDrum
  readonly fall: number
  level: number
  age: number
  phase: number
}

/** The kit as the processor drives it. */
export interface DrumKit {
  /** Take one message from the node; throws on one that is not a drum-kit message. */
  receive(message: unknown): void
  /**
   * Render `output.length` samples, the first at sample frame `startFrame`, starting each hit at
   * its own frame (a hit already late starts on the block's first frame). Returns false once the
   * kit has reached its end frame, the rest of the block silent; true otherwise.
   */
  render(output: Float32Array, startFrame: number): boolean
}

/** The sample frame of audio time `at`. */
// @spec-link [[module_sound_library_voices]]
export function frameOf(at: number, sampleRate: number): number {
  return Math.round(at * sampleRate)
}

/** Throw unless `value`, named `what`, is a finite number above 0. */
function assertPositive(value: unknown, what: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`The drum kit needs ${what} to be a number above 0, got ${String(value)}`)
  }
}

/** One drum's entry from the processor options, checked; throws on a malformed one. */
function readDrum(options: unknown, name: LibraryDrumName): LibraryDrum {
  const drum: unknown =
    typeof options === 'object' && options !== null
      ? (options as Partial<Record<LibraryDrumName, unknown>>)[name]
      : undefined
  if (typeof drum !== 'object' || drum === null) {
    throw new Error(`The drum kit's options have no ${name}`)
  }
  const entry = drum as Partial<LibraryDrum>
  assertPositive(entry.peak, `the ${name}'s peak`)
  assertPositive(entry.decay, `the ${name}'s decay`)
  if (entry.kind === 'membrane') {
    const [fromHz, toHz, seconds] = entry.sweep ?? []
    assertPositive(fromHz, `the ${name}'s sweep start`)
    assertPositive(toHz, `the ${name}'s sweep end`)
    assertPositive(seconds, `the ${name}'s sweep time`)
  } else if (entry.kind !== 'noise' && entry.kind !== 'metal') {
    throw new Error(`The drum kit's ${name} has no known kind, got ${String(entry.kind)}`)
  }
  return entry as LibraryDrum
}

/** The processor options, every drum checked; throws on a malformed entry. */
// @spec-link [[module_sound_library_voices]]
export function readDrumKitOptions(options: unknown): DrumKitOptions {
  return {
    kick: readDrum(options, 'kick'),
    snare: readDrum(options, 'snare'),
    'hi-hat': readDrum(options, 'hi-hat'),
  }
}

/** The node's message `message`, checked; throws on anything else. */
function readMessage(message: unknown): DrumKitMessage {
  const candidate = (typeof message === 'object' && message !== null ? message : {}) as Partial<
    Record<'type' | 'drum' | 'at' | 'velocity', unknown>
  >
  const { type, drum, at, velocity } = candidate
  if (typeof at !== 'number' || !Number.isFinite(at)) {
    throw new Error(`A drum-kit message needs a finite time, got ${String(at)}`)
  }
  if (type === 'end') return { type, at }
  if (type !== 'hit' || !DRUM_NAMES.includes(drum as LibraryDrumName)) {
    throw new Error(`A drum-kit message must be a hit of a known drum or an end`)
  }
  if (typeof velocity !== 'number' || !(velocity > 0 && velocity <= 1)) {
    throw new Error(`A drum hit's velocity must be above 0 and at most 1, got ${String(velocity)}`)
  }
  return { type, drum: drum as LibraryDrumName, at, velocity }
}

/** A second-order high-pass biquad (the audio-EQ cookbook's), direct form I. */
function createHighPass(cornerHz: number, q: number, sampleRate: number) {
  const w0 = (2 * Math.PI * Math.min(cornerHz, sampleRate * 0.45)) / sampleRate
  const alpha = Math.sin(w0) / (2 * q)
  const cos = Math.cos(w0)
  const a0 = 1 + alpha
  const b0 = (1 + cos) / 2 / a0
  const b1 = -(1 + cos) / a0
  const a1 = (-2 * cos) / a0
  const a2 = (1 - alpha) / a0
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  return {
    reset: () => {
      ;[x1, x2, y1, y2] = [0, 0, 0, 0]
    },
    next: (x: number): number => {
      const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
      ;[x2, x1, y2, y1] = [x1, x, y1, y]
      return y
    },
  }
}

/**
 * A drum kit on `options` (every drum's data, checked; throws on a malformed one) at
 * `sampleRate`, its noise from `noise` (seeded white noise by default).
 */
// @spec-link [[module_sound_library_voices]]
// @spec-link [[rule_no_recorded_sound]]
export function createDrumKit(
  options: unknown,
  sampleRate: number,
  noise: () => number = createWhiteNoise(NOISE_SEED),
): DrumKit {
  const drums = readDrumKitOptions(options)
  const voices = DRUM_NAMES.map((name): DrumVoice => ({
    drum: drums[name],
    fall: 0.001 ** (1 / (drums[name].decay * sampleRate)),
    level: 0,
    age: 0,
    phase: 0,
  }))
  const metalPhases = METAL_HZ.map(() => 0)
  const metalFilter = createHighPass(METAL_HIGHPASS_HZ, METAL_HIGHPASS_Q, sampleRate)
  const queue: QueuedHit[] = []
  let endFrame = Number.POSITIVE_INFINITY

  /** Start `hit`: its drum's voice restarts at its velocity. */
  function start(hit: QueuedHit): void {
    const voice = voices[DRUM_NAMES.indexOf(hit.drum)]!
    if (voice.drum.kind === 'metal' && voice.level < SILENT_LEVEL) metalFilter.reset()
    voice.level = voice.drum.peak * hit.velocity
    voice.age = 0
    voice.phase = 0
  }

  /** One metal sample: the square waves summed, high-passed. */
  function metalSample(): number {
    let sum = 0
    metalPhases.forEach((phase, index) => {
      const next = (phase + METAL_HZ[index]! / sampleRate) % 1
      metalPhases[index] = next
      sum += next < 0.5 ? 1 : -1
    })
    return metalFilter.next(sum / METAL_HZ.length)
  }

  /** One sample of `voice` before its level falls. */
  function voiceSample(voice: DrumVoice): number {
    const { drum } = voice
    if (drum.kind === 'noise') return noise()
    if (drum.kind === 'metal') return metalSample()
    const [fromHz, toHz, seconds] = drum.sweep!
    const hz = fromHz * (toHz / fromHz) ** Math.min(voice.age / (seconds * sampleRate), 1)
    voice.phase = (voice.phase + hz / sampleRate) % 1
    return Math.sin(2 * Math.PI * voice.phase)
  }

  /** The kit's sample at the current frame, every ringing voice moved on one sample. */
  function sample(): number {
    let sum = 0
    for (const voice of voices) {
      if (voice.level < SILENT_LEVEL) continue
      sum += voiceSample(voice) * voice.level
      voice.level *= voice.fall
      voice.age += 1
    }
    return sum
  }

  return {
    receive: (message) => {
      const read = readMessage(message)
      const frame = frameOf(read.at, sampleRate)
      if (read.type === 'end') {
        endFrame = Math.min(endFrame, frame)
        return
      }
      const hit = { drum: read.drum, frame, velocity: read.velocity }
      const after = queue.findIndex((queued) => queued.frame > frame)
      queue.splice(after === -1 ? queue.length : after, 0, hit)
    },
    render: (output, startFrame) => {
      for (let index = 0; index < output.length; index += 1) {
        const frame = startFrame + index
        if (frame >= endFrame) {
          output.fill(0, index)
          return false
        }
        while (queue.length > 0 && queue[0]!.frame <= frame) start(queue.shift()!)
        output[index] = sample()
      }
      return true
    },
  }
}
