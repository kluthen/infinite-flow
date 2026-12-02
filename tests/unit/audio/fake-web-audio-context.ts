/**
 * A recording stand-in for the browser's audio context, for the Web Audio output tests. Every node
 * it creates remembers what it was connected to and every call made on its parameters, so a test
 * can read back the graph and the automation the output built. The context itself records the
 * name of every member read on it, so a test can prove nothing ever reached for suspend or close.
 * It also offers what the sound library uses: a sample rate, a worklet registry that records
 * every module added, buffers of zeroed channels, biquad filters and convolvers, parameters that
 * can hold their curve, and nodes that connect into a parameter.
 */

import type { AudioOutput, MixGain } from '@/audio/audio-ports'
import type {
  SoundLibraryBufferPort,
  SoundLibraryContextPort,
  SoundLibraryNodePort,
  SoundLibraryParamPort,
} from '@/audio/sound-library-ports'
import type { WebAudioOscillatorNodePort } from '@/audio/web-audio-voices'

/** One call on a fake audio parameter: the method name and its two numeric arguments, or one. */
export type ParamCall = readonly [method: string, ...args: number[]]

/** A fake audio parameter that records every automation call made on it. */
export interface FakeParam extends SoundLibraryParamPort {
  readonly calls: ParamCall[]
}

/**
 * A fake audio node: its label, the nodes it was connected to, the parameters it was connected
 * into, and whether it was disconnected.
 */
export interface FakeNode extends SoundLibraryNodePort {
  readonly label: string
  readonly outputs: FakeNode[]
  readonly paramOutputs: FakeParam[]
  readonly disconnected: () => boolean
}

/** A fake gain node. */
export interface FakeGainNode extends FakeNode {
  readonly gain: FakeParam
}

/** A fake biquad filter. */
export interface FakeFilterNode extends FakeNode {
  type: BiquadFilterType
  readonly frequency: FakeParam
  readonly Q: FakeParam
}

/** A fake convolver: the impulse buffer it was given. */
export interface FakeConvolverNode extends FakeNode {
  buffer: SoundLibraryBufferPort | null
}

/**
 * A fake oscillator: its start and stop times (the latest stop, and every stop in call order), and
 * a way to fire its `ended` event.
 */
export interface FakeOscillatorNode
  extends FakeNode, Omit<WebAudioOscillatorNodePort, 'connect' | 'frequency'> {
  readonly frequency: FakeParam
  readonly startedAt: () => number | undefined
  readonly stoppedAt: () => number | undefined
  readonly stops: () => readonly number[]
  readonly end: () => void
}

/** The test's handle on a fake context: the port to hand to the output, and its recordings. */
export interface FakeWebAudioContext {
  readonly port: SoundLibraryContextPort
  readonly destination: FakeNode
  /** The worklet module URLs added to the context, in call order. */
  readonly addedModules: readonly string[]
  readonly gains: FakeGainNode[]
  readonly oscillators: FakeOscillatorNode[]
  readonly filters: FakeFilterNode[]
  readonly convolvers: FakeConvolverNode[]
  readonly accessedMembers: Set<string | symbol>
  readonly resumeCalls: () => number
  readonly setCurrentTime: (seconds: number) => void
  readonly setOutputLatency: (seconds: number) => void
  /** Set what the context's `getOutputTimestamp()` reads from now on. */
  readonly setOutputTimestamp: (timestamp: FakeOutputTimestamp) => void
  /** The page's performance.now() clock beside the context, as the output's injected reader. */
  readonly performanceNow: () => number
  readonly setPerformanceNow: (ms: number) => void
  readonly changeState: (state: string) => void
}

/** What the fake context's `getOutputTimestamp()` returns: lib.dom's `AudioTimestamp` shape. */
export interface FakeOutputTimestamp {
  readonly contextTime?: number
  readonly performanceTime?: number
}

/** A fake parameter starting at `initial` that records every automation call. */
function fakeParam(initial: number): FakeParam {
  const calls: ParamCall[] = []
  return {
    value: initial,
    calls,
    cancelScheduledValues: (time) => calls.push(['cancelScheduledValues', time]),
    setValueAtTime: (value, time) => calls.push(['setValueAtTime', value, time]),
    linearRampToValueAtTime: (value, time) => calls.push(['linearRampToValueAtTime', value, time]),
    exponentialRampToValueAtTime: (value, time) =>
      calls.push(['exponentialRampToValueAtTime', value, time]),
    cancelAndHoldAtTime: (time) => calls.push(['cancelAndHoldAtTime', time]),
  }
}

/** A fake node labelled `label` that records its connections and disconnection. */
function fakeNode(label: string): FakeNode {
  const outputs: FakeNode[] = []
  const paramOutputs: FakeParam[] = []
  let disconnected = false
  return {
    label,
    outputs,
    paramOutputs,
    disconnected: () => disconnected,
    connect: (destination: FakeNode | FakeParam) => {
      if ('calls' in destination) paramOutputs.push(destination)
      else outputs.push(destination)
      return destination
    },
    disconnect: () => {
      disconnected = true
    },
  }
}

/** A fake oscillator that records its start and stop times and can fire `ended`. */
function fakeOscillator(label: string): FakeOscillatorNode {
  const endedListeners: (() => void)[] = []
  let startedAt: number | undefined
  const stops: number[] = []
  return {
    ...fakeNode(label),
    // A real oscillator starts as a sine; a fake one starts as a square, so a test sees the
    // output choose the waveform itself.
    type: 'square',
    frequency: fakeParam(440),
    startedAt: () => startedAt,
    stoppedAt: () => stops.at(-1),
    stops: () => [...stops],
    start: (when) => {
      startedAt = when
    },
    stop: (when) => {
      stops.push(when)
    },
    addEventListener: (_type, listener) => endedListeners.push(listener),
    end: () => endedListeners.forEach((listener) => listener()),
  }
}

/** A fake buffer of `numberOfChannels` zeroed channels of `length` samples. */
function fakeBuffer(numberOfChannels: number, length: number): SoundLibraryBufferPort {
  const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length))
  return {
    length,
    numberOfChannels,
    getChannelData: (channel) => {
      const data = channels[channel]
      if (data === undefined) throw new Error(`fake buffer: no channel ${channel}`)
      return data
    },
  }
}

/**
 * A real gain node starts at 1; a fake one starts at NaN, so a test sees that the output set every
 * starting gain it relies on instead of inheriting it.
 */
const UNSET_GAIN = Number.NaN

/** A fake audio context in `initialState`, with every member read on it recorded. */
export function createFakeWebAudioContext(initialState = 'running'): FakeWebAudioContext {
  const destination = fakeNode('destination')
  const gains: FakeGainNode[] = []
  const oscillators: FakeOscillatorNode[] = []
  const filters: FakeFilterNode[] = []
  const convolvers: FakeConvolverNode[] = []
  const stateListeners: (() => void)[] = []
  const accessedMembers = new Set<string | symbol>()
  let resumeCalls = 0
  let outputTimestamp: FakeOutputTimestamp = { contextTime: 0, performanceTime: 0 }
  let performanceNowMs = 0
  const addedModules: string[] = []
  const context = {
    currentTime: 0,
    outputLatency: 0.02,
    sampleRate: 48_000,
    state: initialState,
    destination,
    audioWorklet: {
      addModule: (moduleUrl: string): Promise<void> => {
        addedModules.push(moduleUrl)
        return Promise.resolve()
      },
    },
    createBuffer: (numberOfChannels: number, length: number): SoundLibraryBufferPort =>
      fakeBuffer(numberOfChannels, length),
    createGain: (): FakeGainNode => {
      const node = { ...fakeNode(`gain ${gains.length}`), gain: fakeParam(UNSET_GAIN) }
      gains.push(node)
      return node
    },
    createOscillator: (): FakeOscillatorNode => {
      const node = fakeOscillator(`oscillator ${oscillators.length}`)
      oscillators.push(node)
      return node
    },
    createBiquadFilter: (): FakeFilterNode => {
      const node: FakeFilterNode = {
        ...fakeNode(`filter ${filters.length}`),
        // A real filter starts as a low-pass; a fake one starts as a high-pass, so a test sees
        // the library choose the type itself.
        type: 'highpass',
        frequency: fakeParam(350),
        Q: fakeParam(1),
      }
      filters.push(node)
      return node
    },
    createConvolver: (): FakeConvolverNode => {
      const node: FakeConvolverNode = {
        ...fakeNode(`convolver ${convolvers.length}`),
        buffer: null,
      }
      convolvers.push(node)
      return node
    },
    resume: (): Promise<void> => {
      resumeCalls += 1
      return Promise.resolve()
    },
    getOutputTimestamp: (): FakeOutputTimestamp => ({ ...outputTimestamp }),
    addEventListener: (_type: 'statechange', listener: () => void) => stateListeners.push(listener),
  }
  const port = new Proxy(context, {
    get: (target, member, receiver) => {
      accessedMembers.add(member)
      return Reflect.get(target, member, receiver)
    },
  })
  return {
    port,
    destination,
    addedModules,
    gains,
    oscillators,
    filters,
    convolvers,
    accessedMembers,
    resumeCalls: () => resumeCalls,
    setCurrentTime: (seconds) => {
      context.currentTime = seconds
    },
    setOutputLatency: (seconds) => {
      context.outputLatency = seconds
    },
    setOutputTimestamp: (timestamp) => {
      outputTimestamp = timestamp
    },
    performanceNow: () => performanceNowMs,
    setPerformanceNow: (ms) => {
      performanceNowMs = ms
    },
    changeState: (state) => {
      context.state = state
      stateListeners.forEach((listener) => listener())
    },
  }
}

/**
 * The chain of nodes from `node` to the destination, each hop being the node's one and
 * only output. Throws if a node on the way has no output or more than one.
 */
export function pathToDestination(node: FakeNode, destination: FakeNode): FakeNode[] {
  const path: FakeNode[] = [node]
  let current = node
  while (current !== destination) {
    if (current.outputs.length !== 1) {
      throw new Error(`${current.label} has ${current.outputs.length} outputs, expected 1`)
    }
    current = current.outputs[0]!
    path.push(current)
  }
  return path
}

/** Whether `node` reaches `destination` through one single output at each hop. */
function feedsDestination(node: FakeNode, destination: FakeNode): boolean {
  let current = node
  while (current !== destination) {
    if (current.outputs.length !== 1) return false
    current = current.outputs[0]!
  }
  return true
}

/**
 * The one fake gain node behind the mix gain `gain`, found by the automation a probe
 * `setGain` call leaves on it; the probe's calls are then cleared from every node that took it.
 * The `dry` node (the default) is the one on a path to the speakers; the `wet` node is its twin
 * on the way to the reverb, which a reverb-fed channel's gains also set. Throws unless exactly
 * one node of the kind asked for took the probe.
 */
export function mixNode(
  output: AudioOutput,
  fake: FakeWebAudioContext,
  gain: MixGain,
  kind: 'dry' | 'wet' = 'dry',
): FakeGainNode {
  const probe = 0.123
  output.setGain(gain, probe, 0)
  const probed = fake.gains.filter((node) =>
    node.gain.calls.some(([method, value]) => method === 'setValueAtTime' && value === probe),
  )
  const hits = probed.filter(
    (node) => feedsDestination(node, fake.destination) === (kind === 'dry'),
  )
  const [hit] = hits
  if (hits.length !== 1 || hit === undefined) {
    throw new Error(`${hits.length} ${kind} gain nodes took the ${gain} probe, expected 1`)
  }
  for (const node of probed) node.gain.calls.length = 0
  return hit
}

/** The envelope gain node a click's oscillator feeds. Throws if it feeds no gain node. */
export function envelopeOf(
  fake: FakeWebAudioContext,
  oscillator: FakeOscillatorNode,
): FakeGainNode {
  const envelope = fake.gains.find((node) => node === oscillator.outputs[0])
  if (envelope === undefined) throw new Error(`${oscillator.label} feeds no gain node`)
  return envelope
}
