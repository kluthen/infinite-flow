/**
 * The sound library's voices on the browser's native audio nodes, inside the library's lazy chunk:
 * each pitched voice built per note from oscillators, gains and biquad filters to its data entry
 * (./sound-roles.ts), the drums through a drum-kit worklet node, and the shared reverb's routing,
 * its return shut after each session's end until that session's tail has died out.
 * Every node a note creates is started at the note's start, stopped by its end and unhooked once
 * it has ended, so a session's node count does not grow.
 */

import type {
  SoundLibraryContextPort,
  SoundLibraryConvolverNodePort,
  SoundLibraryDrumKit,
  SoundLibraryDrumNodePort,
  SoundLibraryGainNodePort,
  SoundLibraryInstance,
  SoundLibraryNodePort,
  SoundLibraryNote,
  SoundLibraryOscillatorNodePort,
  SoundLibraryParamPort,
} from './sound-library-ports'
import type { PartVoice } from '../domain/backing/accompaniment-part'
import type { ScheduledPartNote } from './audio-ports'
import {
  LIBRARY_DRUMS,
  LIBRARY_VOICES,
  type LibraryEnvelope,
  type LibraryVoice,
  type LibraryVoiceName,
} from './sound-roles'
import type { WebAudioNodePort } from './web-audio-voices'
import { DRUM_KIT_ENDED, type DrumKitOptions } from './worklets/drum-kit-protocol'

/** How the library makes its drum-kit worklet node on a context, with these options. */
export type CreateDrumNode = (
  context: SoundLibraryContextPort,
  options: {
    readonly numberOfInputs: 0
    readonly numberOfOutputs: 1
    readonly outputChannelCount: readonly [1]
    readonly processorOptions: DrumKitOptions
  },
) => SoundLibraryDrumNodePort

/** One automation call on an audio parameter: its method, its value and its time. */
export type EnvelopeEvent = readonly [
  method: 'setValueAtTime' | 'linearRampToValueAtTime' | 'exponentialRampToValueAtTime',
  value: number,
  time: number,
]

/** The lowest share of the peak an exponential decay falls to (it cannot reach 0). */
const DECAY_FLOOR = 1e-4

/** How fast a note whose place a new note takes is faded out, from the new note's start. */
const STEAL_FADE_SECONDS = 0.005

/** The top MIDI velocity: a drum note at it hits at full level. */
const MAX_VELOCITY = 127

/**
 * The automation that fits `envelope`, scaled to `peak`, inside a note from `at` to `until`:
 * silence at `at`, a linear rise to the peak over the attack, an exponential fall towards the
 * sustain over the decay, the level reached held until the release starts, then a linear fall to
 * silence at `until`. The release takes at most half the note, the attack at most what is left
 * before the release.
 */
// @spec-link [[module_sound_library_voices]]
export function envelopeEvents(
  envelope: LibraryEnvelope,
  peak: number,
  at: number,
  until: number,
): EnvelopeEvent[] {
  const [attack, decay, sustain, release] = envelope
  const releaseAt = until - Math.min(release, (until - at) / 2)
  const attackEnd = at + Math.min(attack, releaseAt - at)
  const floor = peak * Math.max(sustain, DECAY_FLOOR)
  const decayed = decay > 0 ? Math.min((releaseAt - attackEnd) / decay, 1) : 1
  const held = peak * (floor / peak) ** decayed
  const events: EnvelopeEvent[] = [
    ['setValueAtTime', 0, at],
    ['linearRampToValueAtTime', peak, attackEnd],
  ]
  if (releaseAt > attackEnd) {
    events.push(['exponentialRampToValueAtTime', held, Math.min(attackEnd + decay, releaseAt)])
  }
  events.push(['setValueAtTime', held, releaseAt], ['linearRampToValueAtTime', 0, until])
  return events
}

/** Lay `events` on `param`. */
function automate(param: SoundLibraryParamPort, events: readonly EnvelopeEvent[]): void {
  for (const [method, value, time] of events) param[method](value, time)
}

/** The equal-tempered frequency of a MIDI pitch, A4 (69) at 440 Hz. */
function midiFrequency(pitch: number): number {
  return 440 * 2 ** ((pitch - 69) / 12)
}

/** Throw unless `note` can sound: finite times, an end after its start, a whole MIDI pitch. */
function assertPlayable(note: SoundLibraryNote, voice: LibraryVoiceName): void {
  const { pitch, at, until } = note
  if (!Number.isFinite(at) || !Number.isFinite(until) || !(until > at)) {
    throw new Error(`A ${voice} note must start and end at finite times, got ${at} to ${until}`)
  }
  if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) {
    throw new Error(`A ${voice} note pitch must be a whole MIDI number 0-127, got ${pitch}`)
  }
}

/** A note still sounding: its end, its envelope gain and its sources. */
interface Sounding {
  readonly until: number
  readonly amp: SoundLibraryGainNodePort
  readonly sources: readonly SoundLibraryOscillatorNodePort[]
}

/** What a voice's note is made of: its sources and every other node, its output last. */
interface NoteGraph {
  readonly sources: readonly SoundLibraryOscillatorNodePort[]
  readonly nodes: readonly SoundLibraryNodePort[]
  readonly out: SoundLibraryNodePort
}

/**
 * The library's voices on `context`, its reverb `convolver` (impulse already set) feeding the
 * return through a gate of its own, its drum nodes made by `createDrumNode`: the set-up library's
 * instance.
 */
// @spec-link [[module_sound_library_voices]]
// @spec-link [[rule_stop_ends_session]]
// @spec-link [[rule_voices_keep_lead_clear]]
// @spec-link [[rule_voice_sounds_not_chosen]]
// @spec-link [[rule_no_recorded_sound]]
export function createNativeVoices(
  context: SoundLibraryContextPort,
  convolver: SoundLibraryConvolverNodePort,
  createDrumNode: CreateDrumNode,
): SoundLibraryInstance {
  const sounding = new Map<LibraryVoiceName, Sounding[]>()
  const reverbInputs = new WeakSet<WebAudioNodePort>()
  const drumKits = new WeakMap<WebAudioNodePort, SoundLibraryDrumKit>()
  /** The reverb's return gate: open, but shut from a session's end until its tail has died out. */
  const reverbGate = context.createGain()
  reverbGate.gain.value = 1

  /** An oscillator of `type` at `hz` from `at`. */
  function oscillator(type: OscillatorType, hz: number, at: number) {
    const node = context.createOscillator()
    node.type = type
    node.frequency.setValueAtTime(hz, at)
    return node
  }

  /** A gain node at `value`. */
  function gain(value: number): SoundLibraryGainNodePort {
    const node = context.createGain()
    node.gain.value = value
    return node
  }

  /** The nodes of one note of `voice` from `at` to `until` at `hz`, unconnected to its amp. */
  function buildNote(voice: LibraryVoice, hz: number, at: number, until: number): NoteGraph {
    if (voice.kind === 'filtered') {
      const source = oscillator(voice.waveform, hz, at)
      const filter = context.createBiquadFilter()
      const [cornerHz, q, sustainHz, sweep] = voice.filter
      filter.type = 'lowpass'
      filter.Q.value = q
      filter.frequency.setValueAtTime(cornerHz, at)
      if (sustainHz !== undefined && sweep !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(sustainHz, Math.min(at + sweep, until))
      }
      source.connect(filter)
      return { sources: [source], nodes: [filter], out: filter }
    }
    const carrier = oscillator('sine', hz, at)
    const modulator = oscillator('sine', hz * voice.harmonicity, at)
    if (voice.kind === 'fm') {
      const depth = gain(0)
      automate(depth.gain, envelopeEvents(voice.modulation, voice.index * hz, at, until))
      modulator.connect(depth)
      depth.connect(carrier.frequency)
      return { sources: [carrier, modulator], nodes: [depth], out: carrier }
    }
    const level = gain(1 - voice.depth)
    const depth = gain(voice.depth)
    modulator.connect(depth)
    depth.connect(level.gain)
    carrier.connect(level)
    return { sources: [carrier, modulator], nodes: [depth, level], out: level }
  }

  /** Fade `note` out from `at`, its sources stopping with the fade. */
  function steal(note: Sounding, at: number): void {
    note.amp.gain.cancelAndHoldAtTime(at)
    note.amp.gain.linearRampToValueAtTime(0, at + STEAL_FADE_SECONDS)
    for (const source of note.sources) source.stop(at + STEAL_FADE_SECONDS)
  }

  /** Make room for a note of `name` from `at`: past notes forgotten, the oldest over the limit stolen. */
  function makeRoom(name: LibraryVoiceName, polyphony: number, at: number): Sounding[] {
    const notes = (sounding.get(name) ?? []).filter((note) => note.until > at)
    while (notes.length >= polyphony) steal(notes.shift()!, at)
    sounding.set(name, notes)
    return notes
  }

  /** Sound one note of `name` into `dry`, and its reverb send into `wet`. */
  function playNote(
    name: LibraryVoiceName,
    note: SoundLibraryNote,
    dry: WebAudioNodePort,
    wet?: WebAudioNodePort,
  ): void {
    assertPlayable(note, name)
    const voice = LIBRARY_VOICES[name]
    if (voice.send > 0 && wet === undefined) {
      throw new Error(`The ${name} voice sends to the reverb: its note needs a wet destination`)
    }
    const { at, until } = note
    const notes = makeRoom(name, voice.polyphony, at)
    const graph = buildNote(voice, midiFrequency(note.pitch), at, until)
    const amp = gain(0)
    automate(amp.gain, envelopeEvents(voice.envelope, voice.peak, at, until))
    graph.out.connect(amp)
    amp.connect(dry)
    const nodes: SoundLibraryNodePort[] = [...graph.sources, ...graph.nodes, amp]
    if (voice.send > 0 && wet !== undefined) {
      const send = gain(voice.send)
      amp.connect(send)
      send.connect(wet)
      nodes.push(send)
    }
    graph.sources[0]!.addEventListener('ended', () => {
      for (const node of nodes) node.disconnect()
    })
    for (const source of graph.sources) {
      source.start(at)
      source.stop(until)
    }
    notes.push({ until, amp, sources: graph.sources })
  }

  /**
   * Open a drum-kit node into `destination`, unhooked once its processor says it has ended, or
   * once it fails, `onFailure` then told.
   */
  // @spec-link [[module_accompaniment_part_playback]]
  function openDrumKit(
    destination: WebAudioNodePort,
    onFailure?: (error: unknown) => void,
  ): SoundLibraryDrumKit {
    const node = createDrumNode(context, {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: LIBRARY_DRUMS,
    })
    node.port.addEventListener('message', ({ data }) => {
      if (data === DRUM_KIT_ENDED) node.disconnect()
    })
    node.addEventListener('processorerror', () => {
      node.disconnect()
      onFailure?.(new Error("The drum kit's processor failed"))
    })
    node.port.start()
    node.connect(destination)
    return {
      hit: (drum, at, velocity) => {
        if (!Number.isFinite(at) || !(velocity > 0 && velocity <= 1)) {
          throw new Error(`A ${drum} hit needs a finite time and a velocity in (0, 1], got ${at}`)
        }
        node.port.postMessage({ type: 'hit', drum, at, velocity })
      },
      end: (at) => node.port.postMessage({ type: 'end', at }),
    }
  }

  /**
   * Sound one accompaniment part's note into `dry` (and `wet`): a pitched note on its part's
   * voice, a drum note as a hit at its velocity over 127 on the kit opened into `dry` at its first
   * hit, `onFailure` told if its processor fails, the closed hi-hat on the hi-hat.
   */
  // @spec-link [[module_accompaniment_part_playback]]
  function playPart(
    { voice, sound, velocity, at, until }: ScheduledPartNote<PartVoice>,
    dry: WebAudioNodePort,
    wet?: WebAudioNodePort,
    onFailure?: (error: unknown) => void,
  ): void {
    if (voice !== 'drums') {
      if (sound.kind !== 'pitch') throw new Error(`A ${voice} note must have a pitch`)
      return playNote(voice, { pitch: sound.pitch, at, until }, dry, wet)
    }
    if (sound.kind !== 'drum') throw new Error('A drums note must be a drum sound')
    let kit = drumKits.get(dry)
    if (kit === undefined) {
      kit = openDrumKit(dry, onFailure)
      drumKits.set(dry, kit)
    }
    kit.hit(sound.drum === 'closed-hi-hat' ? 'hi-hat' : sound.drum, at, velocity / MAX_VELOCITY)
  }

  /**
   * End one session at `at`: its drum kit, opened into `drums`, ends, and the reverb's return is
   * shut from `at` for the impulse's length, a later session's end replacing the reopening.
   */
  // @spec-link [[rule_stop_ends_session]]
  // @spec-link [[module_sound_library_voices]]
  function endSession(drums: WebAudioNodePort, at: number): void {
    drumKits.get(drums)?.end(at)
    const tailSeconds = (convolver.buffer?.length ?? 0) / context.sampleRate
    reverbGate.gain.cancelScheduledValues(at)
    reverbGate.gain.setValueAtTime(0, at)
    reverbGate.gain.setValueAtTime(1, at + tailSeconds)
  }

  return {
    context,
    playNote,
    openDrumKit,
    playPart,
    endSession,
    connectReverb: (input, into) => {
      if (reverbInputs.has(input)) return
      reverbInputs.add(input)
      input.connect(convolver)
      convolver.connect(reverbGate)
      reverbGate.connect(into)
    },
  }
}
