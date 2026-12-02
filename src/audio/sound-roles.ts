/**
 * The mix's channels and the sound roles a session's notes are played in: the backing's bass and
 * chord, and the two guides, each role's oscillator voice as data (oscillators and gains only);
 * beside them, the sound library's voices and drums as data; and the backing and guide notes the
 * audio transport schedules on a session's bus (./audio-ports.ts). Time is audio time, plain
 * seconds on the audio clock.
 */
import type { AudioTime } from '../session/session-types'

/**
 * The mix's channels: the click, the backing, the two guides, then the four accompaniment parts.
 * Each has an on/off gain (`<channel>-enable`) and a volume gain (`<channel>-volume`), looked up
 * by channel, so a channel added later joins without reshaping the mix.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[module_guide_playback_layers]]
export const MIX_CHANNELS = [
  'click',
  'backing',
  'melody-guide',
  'rhythm-guide',
  'thirds',
  'counter-melody',
  'fills',
  'drums',
] as const

/** One of the mix's channels: the click, the backing, one of the two guides or one of the parts. */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[module_guide_playback_layers]]
export type MixChannel = (typeof MIX_CHANNELS)[number]

/**
 * The sound roles a session's notes are played in: the backing's bass and chord, and the two
 * guides. Each role's sound is one data entry of `SOUND_ROLE_VOICES`, and each role plays into one
 * mix channel.
 */
// @spec-link [[module_guide_playback_layers]]
// @spec-link [[rule_guide_fixed_voices]]
export type SoundRole = 'bass' | 'chord' | 'melody-guide' | 'rhythm-guide'

/** Which backing voice a note belongs to: the bass line or one note of a block chord. */
// @spec-link [[req_session_backing_track]]
export type BackingVoice = Extract<SoundRole, 'bass' | 'chord'>

/** Which guide a note belongs to: the melody guide or the rhythm guide. */
// @spec-link [[req_guide_playback]]
export type GuideRole = Extract<SoundRole, 'melody-guide' | 'rhythm-guide'>

/** The two guides, melody first. */
// @spec-link [[req_guide_playback]]
export const GUIDE_ROLES: readonly GuideRole[] = ['melody-guide', 'rhythm-guide']

/**
 * One sound role's voice, as data: its oscillator waveform, its peak gain, its attack, its
 * release (an exponential fall to `releaseEndGain`), where that release sits, and the mix channel
 * the role plays into. A release that `'ends-at-note-end'` falls over the note's last
 * `releaseSeconds`, the oscillator stopping at the note's end, so a note must last at least the
 * attack plus the release. A release that `'starts-at-note-end'` starts at the note's end, the
 * oscillator stopping once it is over, so the note rings on after its end; its attack is at most
 * half the note, and any length plays.
 */
// @spec-link [[module_guide_playback_layers]]
// @spec-link [[rule_guide_note_rings_out]]
export interface SoundRoleVoice {
  readonly waveform: 'sine' | 'triangle'
  readonly peak: number
  readonly attackSeconds: number
  readonly releaseSeconds: number
  readonly releaseEndGain: number
  readonly release: 'ends-at-note-end' | 'starts-at-note-end'
  readonly channel: MixChannel
}

/**
 * Every sound role's voice, made from oscillators and gains only, no sample, in placeholder
 * timbres set by ear. The backing's bass is a triangle and each chord note a quieter sine; both
 * rise in 5 ms and fall over the 40 ms before the note's end, as they always have. The guides
 * imitate no instrument and are told apart by waveform and release: the melody guide a sine
 * ringing out over 600 ms after the note's end, the rhythm guide a triangle with a short, plucked
 * 300 ms release; both rise in at most 5 ms.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[rule_guide_fixed_voices]]
// @spec-link [[rule_guide_sound_from_oscillators]]
// @spec-link [[rule_guide_note_rings_out]]
export const SOUND_ROLE_VOICES: Readonly<Record<SoundRole, SoundRoleVoice>> = {
  bass: {
    waveform: 'triangle',
    peak: 0.35,
    attackSeconds: 0.005,
    releaseSeconds: 0.04,
    releaseEndGain: 0.0001,
    release: 'ends-at-note-end',
    channel: 'backing',
  },
  chord: {
    waveform: 'sine',
    peak: 0.12,
    attackSeconds: 0.005,
    releaseSeconds: 0.04,
    releaseEndGain: 0.0001,
    release: 'ends-at-note-end',
    channel: 'backing',
  },
  'melody-guide': {
    waveform: 'sine',
    peak: 0.39,
    attackSeconds: 0.005,
    releaseSeconds: 0.6,
    releaseEndGain: 0.0001,
    release: 'starts-at-note-end',
    channel: 'melody-guide',
  },
  'rhythm-guide': {
    waveform: 'triangle',
    peak: 0.25,
    attackSeconds: 0.003,
    releaseSeconds: 0.3,
    releaseEndGain: 0.0001,
    release: 'starts-at-note-end',
    channel: 'rhythm-guide',
  },
}

/**
 * A sound-library envelope as data: its attack, its decay and its release in seconds, and its
 * sustain as a share of the peak. The library fits it inside each note: the attack rises from the
 * note's start, the decay falls exponentially towards the sustain, and the release falls to silence
 * by the note's end.
 */
// @spec-link [[module_sound_library_voices]]
export type LibraryEnvelope = readonly [
  attack: number,
  decay: number,
  sustain: number,
  release: number,
]

/** The sound library's pitched voices: the backing's bass and chords, and three of the parts. */
// @spec-link [[module_sound_library_voices]]
export type LibraryVoiceName = 'bass' | 'chords' | 'thirds' | 'counter-melody' | 'fills'

/** The sound library's drums, all three synthesized in its worklet. */
// @spec-link [[module_sound_library_voices]]
export type LibraryDrumName = 'kick' | 'snare' | 'hi-hat'

/**
 * One pitched library voice, as data: its kind and the kind's options, its per-note peak gain,
 * its amplitude envelope, how many notes it sounds at once (a note over that takes the oldest's
 * place), its reverb send level (0 for a dry voice) and its mix channel. A `filtered` voice is one
 * oscillator through a low-pass filter whose corner (`filter[0]`, hertz, at resonance `filter[1]`)
 * falls to `filter[2]` hertz over `filter[3]` seconds when both are given. An `fm` voice is a sine
 * whose frequency a sine at `harmonicity` times its pitch deviates by `index` times its pitch, the
 * deviation shaped by its own `modulation` envelope. An `am` voice is a sine whose level a sine at
 * `harmonicity` times its pitch moves by `depth`.
 */
// @spec-link [[module_sound_library_voices]]
export type LibraryVoice = {
  readonly peak: number
  readonly envelope: LibraryEnvelope
  readonly polyphony: number
  readonly send: number
  readonly channel: MixChannel
} & (
  | {
      readonly kind: 'filtered'
      readonly waveform: 'square' | 'sawtooth'
      readonly filter: readonly [cornerHz: number, q: number, sustainHz?: number, sweep?: number]
    }
  | {
      readonly kind: 'fm'
      readonly harmonicity: number
      readonly index: number
      readonly modulation: LibraryEnvelope
    }
  | { readonly kind: 'am'; readonly harmonicity: number; readonly depth: number }
)

/**
 * One library drum, as data: its kind (`membrane`: a sine falling from `sweep[0]` to `sweep[1]`
 * hertz over `sweep[2]` seconds; `noise`: white noise; `metal`: inharmonic square waves,
 * high-passed), its peak gain at full velocity, the seconds it takes to fall 60 dB, and its mix
 * channel.
 */
// @spec-link [[module_sound_library_voices]]
export interface LibraryDrum {
  readonly kind: 'membrane' | 'noise' | 'metal'
  readonly peak: number
  readonly decay: number
  readonly channel: MixChannel
  readonly sweep?: readonly [fromHz: number, toHz: number, seconds: number]
}

/**
 * Every pitched voice of the sound library, software synthesis only, each a fixed choice set by
 * ear that no setting reads.
 */
// @spec-link [[module_sound_library_voices]]
// @spec-link [[rule_voices_keep_lead_clear]]
export const LIBRARY_VOICES: Readonly<Record<LibraryVoiceName, LibraryVoice>> = {
  bass: {
    kind: 'filtered',
    waveform: 'square',
    filter: [700, 1, 350, 0.15],
    envelope: [0.005, 0.1, 0.8, 0.04],
    peak: 0.22,
    polyphony: 1,
    send: 0,
    channel: 'backing',
  },
  chords: {
    kind: 'fm',
    harmonicity: 3,
    index: 2,
    modulation: [0.005, 0.3, 0.3, 0.05],
    envelope: [0.01, 0.6, 0.4, 0.05],
    peak: 0.1,
    polyphony: 8,
    send: 0.25,
    channel: 'backing',
  },
  thirds: {
    kind: 'am',
    harmonicity: 3,
    depth: 0.3,
    envelope: [0.025, 0.1, 0.8, 0.05],
    peak: 0.2,
    polyphony: 1,
    send: 0,
    channel: 'thirds',
  },
  'counter-melody': {
    kind: 'filtered',
    waveform: 'sawtooth',
    filter: [1200, 0.7],
    envelope: [0.06, 0.2, 0.7, 0.1],
    peak: 0.12,
    polyphony: 1,
    send: 0.3,
    channel: 'counter-melody',
  },
  fills: {
    kind: 'fm',
    harmonicity: 3.5,
    index: 10,
    modulation: [0.001, 0.1, 0, 0.05],
    envelope: [0.001, 0.25, 0, 0.05],
    peak: 0.15,
    polyphony: 4,
    send: 0.3,
    channel: 'fills',
  },
}

/** Every drum of the sound library, synthesized in its worklet, each a fixed choice set by ear. */
// @spec-link [[module_sound_library_voices]]
export const LIBRARY_DRUMS: Readonly<Record<LibraryDrumName, LibraryDrum>> = {
  kick: { kind: 'membrane', sweep: [150, 50, 0.05], peak: 0.8, decay: 0.3, channel: 'drums' },
  snare: { kind: 'noise', peak: 0.3, decay: 0.15, channel: 'drums' },
  'hi-hat': { kind: 'metal', peak: 0.08, decay: 0.05, channel: 'drums' },
}

/**
 * One backing note to sound: its voice, its concert MIDI pitch, and when it starts and ends on
 * the audio clock. It goes through the backing on/off gain and the backing volume.
 */
// @spec-link [[req_session_backing_track]]
export interface ScheduledBackingNote {
  readonly voice: BackingVoice
  readonly pitch: number
  readonly at: AudioTime
  readonly until: AudioTime
}

/**
 * One guide note to sound: its guide, its concert MIDI pitch, and when it starts and when its
 * written length ends on the audio clock; it rings on after that end, through its release. It goes
 * through its guide's on/off gain and volume.
 */
// @spec-link [[req_guide_playback]]
// @spec-link [[rule_guide_notes_placed_exactly]]
export interface ScheduledGuideNote {
  readonly role: GuideRole
  readonly pitch: number
  readonly at: AudioTime
  readonly until: AudioTime
}
