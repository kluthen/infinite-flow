/**
 * The seam between the app and the sound library, types only: the audio context the library is
 * set up on, the library's lazy chunk as the loader receives it, the library once set up on a
 * context, and one session's view of it. Nothing here is code, so importing these types from the
 * first load brings none of the library into it; the library itself is ./sound-library.ts,
 * reached only through a dynamic `import()`.
 */

import type { PartVoice } from '../domain/backing/accompaniment-part'
import type { ScheduledPartNote } from './audio-ports'
import type { LibraryDrumName, LibraryVoiceName } from './sound-roles'
import type { WebAudioContextPort } from './web-audio-output'
import type {
  WebAudioNodePort,
  WebAudioOscillatorNodePort,
  WebAudioParamPort,
} from './web-audio-voices'
import type { DrumKitMessage } from './worklets/drum-kit-protocol'

/** An audio parameter as the library automates it: it can also hold its curve at a time. */
export interface SoundLibraryParamPort extends WebAudioParamPort {
  cancelAndHoldAtTime(cancelTime: number): unknown
}

/** An audio node as the library wires it: into another node, or into a node's parameter. */
export interface SoundLibraryNodePort extends WebAudioNodePort {
  connect(destination: WebAudioNodePort | SoundLibraryParamPort): unknown
}

/** A gain node as the library uses it. */
export interface SoundLibraryGainNodePort extends SoundLibraryNodePort {
  readonly gain: SoundLibraryParamPort
}

/** An oscillator as the library uses it. */
export interface SoundLibraryOscillatorNodePort
  extends SoundLibraryNodePort, Omit<WebAudioOscillatorNodePort, 'connect' | 'frequency'> {
  readonly frequency: SoundLibraryParamPort
}

/** A biquad filter as the library uses it. */
export interface SoundLibraryFilterNodePort extends SoundLibraryNodePort {
  type: BiquadFilterType
  readonly frequency: SoundLibraryParamPort
  readonly Q: SoundLibraryParamPort
}

/** A convolver as the library uses it: its impulse buffer. */
export interface SoundLibraryConvolverNodePort extends SoundLibraryNodePort {
  buffer: SoundLibraryBufferPort | null
}

/**
 * The library's drum-kit worklet node: messages go to its processor through `port`, the
 * processor's one message back says it has ended, and its `processorerror` event says the
 * processor failed.
 */
export interface SoundLibraryDrumNodePort extends WebAudioNodePort {
  addEventListener(type: 'processorerror', listener: () => void): void
  readonly port: {
    postMessage(message: DrumKitMessage): void
    addEventListener(type: 'message', listener: (event: { readonly data: unknown }) => void): void
    start(): void
  }
}

/** An audio buffer as the library fills it: one channel's samples, written in place. */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryBufferPort {
  readonly length: number
  readonly numberOfChannels: number
  getChannelData(channel: number): Float32Array
}

/**
 * The part of the app's one audio context the library's setup uses, on top of what the output
 * uses: its sample rate, its worklet registry (to add the library's worklet module once) and the
 * creation of a buffer the library fills itself. The browser's real context fits it without a
 * cast; the library never creates a context of its own.
 */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryContextPort extends WebAudioContextPort {
  readonly sampleRate: number
  readonly audioWorklet: { addModule(moduleUrl: string): Promise<void> }
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): SoundLibraryBufferPort
  createGain(): SoundLibraryGainNodePort
  createOscillator(): SoundLibraryOscillatorNodePort
  createBiquadFilter(): SoundLibraryFilterNodePort
  createConvolver(): SoundLibraryConvolverNodePort
}

/** One note a pitched library voice plays: its concert MIDI pitch, its start and its end. */
// @spec-link [[module_sound_library_voices]]
export interface SoundLibraryNote {
  readonly pitch: number
  readonly at: number
  readonly until: number
}

/** One drum-kit node, opened into one destination. */
// @spec-link [[module_sound_library_voices]]
export interface SoundLibraryDrumKit {
  /** Sound `drum` from audio time `at` at `velocity` (above 0, at most 1). */
  hit(drum: LibraryDrumName, at: number, velocity: number): void
  /** Stop the kit at audio time `at`; the node is unhooked once its processor has ended. */
  end(at: number): void
}

/**
 * The library set up on one audio context: the context, its voices and its shared reverb.
 * `playNote` sounds one note of a pitched voice, starting at the note's start and silent by its
 * end, into `dry`, and, for a voice with a reverb send, its send into `wet` (required then).
 * `openDrumKit` opens a drum-kit node into `destination`; `onFailure`, if given, is called once
 * with an error when its processor fails. `playPart` sounds one note of an accompaniment part into
 * `dry` (and `wet`, as `playNote`): a pitched part's on its own voice at the voice's level, a drum
 * hit at its velocity on the one drum kit it opens into `dry` at its first hit (a closed hi-hat on
 * the hi-hat), with that first hit's `onFailure`. `endSession` ends one session's use of the
 * library at audio time `at`: the drum kit opened into `drums` ends, if any, and the reverb's
 * return is shut from `at` for the impulse's length, so the tail of what was sent before `at` is
 * never heard in a later session. `connectReverb` routes `input` through the reverb into `into`,
 * once per input. Every method throws on an argument it cannot play.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[module_sound_library_voices]]
export interface SoundLibraryInstance {
  readonly context: SoundLibraryContextPort
  playNote(
    voice: LibraryVoiceName,
    note: SoundLibraryNote,
    dry: WebAudioNodePort,
    wet?: WebAudioNodePort,
  ): void
  openDrumKit(
    destination: WebAudioNodePort,
    onFailure?: (error: unknown) => void,
  ): SoundLibraryDrumKit
  playPart(
    note: ScheduledPartNote<PartVoice>,
    dry: WebAudioNodePort,
    wet?: WebAudioNodePort,
    onFailure?: (error: unknown) => void,
  ): void
  endSession(drums: WebAudioNodePort, at: number): void
  connectReverb(input: WebAudioNodePort, into: WebAudioNodePort): void
}

/**
 * The library's lazy chunk, as its dynamic import gives it: `setUp` sets the library up on
 * `context` (its worklet module added, its generated buffers made) and resolves the instance, or
 * rejects when the setup fails.
 */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryModule {
  setUp(context: SoundLibraryContextPort): Promise<SoundLibraryInstance>
}

/**
 * One session's view of the library, taken at session start. `atPhraseOne()` is called when the
 * session schedules its first backing note; its first call latches the answer for the whole
 * session: the instance when the library was ready at session start and its setup on the
 * session's context had ended by then, `undefined` otherwise (the session then plays as one
 * started while the library was loading). Every later call returns the latched answer.
 * `forParts()` answers anew at each call: `'failed'` once the library failed, `undefined` while it
 * loads or its setup on the session's context has not ended (a ready library's first call starts
 * that setup if none was, never awaited), and otherwise the instance with `since`, the audio time
 * the setup ended at. `reportFailure` reports a part's sound failing, never silently.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[rule_session_start_never_waits_for_sound_library]]
// @spec-link [[module_accompaniment_part_playback]]
export interface SessionSoundLibrary {
  atPhraseOne(): SoundLibraryInstance | undefined
  forParts(): SoundLibraryForParts
  reportFailure(error: unknown): void
}

/** The library as a session's parts find it: set up since an audio time, failed, or not yet. */
// @spec-link [[module_accompaniment_part_playback]]
export type SoundLibraryForParts =
  { readonly instance: SoundLibraryInstance; readonly since: number } | 'failed' | undefined

/** What opens a session's view of the library on the app's one audio context, at session start. */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibrarySessions {
  openSession(context: SoundLibraryContextPort): SessionSoundLibrary
}
