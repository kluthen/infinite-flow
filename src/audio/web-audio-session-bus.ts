/**
 * One session's sound on Web Audio: nine fade gains, one per click route, one for the backing, one
 * per guide and one per accompaniment part, and a wet fade per reverb-sending route, that every
 * sound of the session goes through, each sound made in ./web-audio-voices.ts (the synthesized
 * click, and each note an oscillator shaped by its role's voice entry) or, for the backing in a
 * session the sound library was set up for and for every part, on the library's voices. Fading the
 * fades and the reverb's return out on stop silences everything the session scheduled, sound
 * planned past the fade, guide notes still ringing and the reverb's tail included, while the next
 * session opens its own fresh set. With ./web-audio-voices.ts, it is the only part of the session's
 * sound that knows Web Audio and the library.
 */
import { PART_VOICES, type PartVoice } from '../domain/backing/accompaniment-part'
import type { AudioTime, ClickRoute, ScheduledClick, SessionBus } from './audio-ports'
import type { SessionSoundLibrary, SoundLibraryInstance } from './sound-library-ports'
import {
  SOUND_ROLE_VOICES,
  type GuideRole,
  type ScheduledBackingNote,
  type ScheduledGuideNote,
} from './sound-roles'
import { createSessionPartSound } from './web-audio-part-sound'
import {
  assertFinite,
  assertPlayableNote,
  fadeRingingNote,
  soundBackingNote,
  soundClick,
  soundNote,
  type SoundingNote,
  type WebAudioGainNodePort,
  type WebAudioNodeFactory,
  type WebAudioNodePort,
} from './web-audio-voices'

/**
 * The paths a session's sound takes into the mix: the two click routes, the backing, one per
 * guide and one per accompaniment part.
 */
// @spec-link [[rule_count_in_always_clicks]]
// @spec-link [[req_session_audio_mix]]
// @spec-link [[req_guide_playback]]
export type SessionBusRoute = ClickRoute | 'backing' | GuideRole | PartVoice

/** Every route, in the order a bus opens and fades them. */
export const SESSION_BUS_ROUTES: readonly SessionBusRoute[] = [
  'count-in',
  'click',
  'backing',
  'melody-guide',
  'rhythm-guide',
  ...PART_VOICES,
]

/** Where each route's fade gain feeds into the mix. */
// @spec-link [[rule_count_in_always_clicks]]
// @spec-link [[req_session_audio_mix]]
export type SessionBusTargets = Readonly<Record<SessionBusRoute, WebAudioNodePort>>

/** The bus's routes whose library voices send to the reverb. */
// @spec-link [[req_session_audio_mix]]
export type ReverbRoute = Extract<SessionBusRoute, 'backing' | 'counter-melody' | 'fills'>

/** Every reverb-sending route, in the order a bus opens and fades their wet fades. */
export const REVERB_ROUTES: readonly ReverbRoute[] = ['backing', 'counter-melody', 'fills']

/**
 * The mix's reverb as a bus sees it: where each reverb-fed route's wet fade feeds (its channel's
 * wet on/off gain), the reverb input those feed, and the reverb's return into the speakers.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[module_sound_library_voices]]
export interface SessionBusReverb {
  readonly sends: Readonly<Record<ReverbRoute, WebAudioNodePort>>
  readonly input: WebAudioNodePort
  readonly returnGain: WebAudioGainNodePort
}

/** A new gain node at gain 1, connected on to `destination`. */
function openFadeGain(
  factory: WebAudioNodeFactory,
  destination: WebAudioNodePort,
): WebAudioGainNodePort {
  const fade = factory.createGain()
  fade.gain.value = 1
  fade.connect(destination)
  return fade
}

/**
 * Fade `fade` from full level at `at` to silence at `at + durationSeconds`, cancelling
 * whatever was planned on it from `at` on.
 */
// @spec-link [[rule_stop_ends_session]]
function fadeToSilence(fade: WebAudioGainNodePort, at: AudioTime, durationSeconds: number): void {
  fade.gain.cancelScheduledValues(at)
  fade.gain.setValueAtTime(1, at)
  fade.gain.linearRampToValueAtTime(0, at + durationSeconds)
}

/**
 * The route a click takes: a click-track click before the forced end goes the count-in's
 * way, around the click on/off gate; every other click its own route.
 */
// @spec-link [[rule_jam_click_runs_until_phrase_one]]
function routeOf(click: ScheduledClick, forcedUntil: AudioTime): ClickRoute {
  return click.route === 'click' && click.at < forcedUntil ? 'count-in' : click.route
}

/**
 * Open one session's bus: a fresh fade gain per route, feeding that route's target, so a
 * count-in click reaches the click volume around the click on/off gate, a click-track click goes
 * through the gate, the backing goes through the backing on/off gate, and each guide through its
 * own on/off gate. Once the click is forced on, a click-track click before the forced end takes
 * the count-in's way around the gate, the count-in's bypass extended. The bus remembers, per guide
 * and pitch, the last note it sounded, across phrases, so a guide note starting on the pitch of
 * that guide's note still ringing fades the ringing one out quickly from the new start. The
 * session's first backing note reads `soundLibrary`, the session's view of the sound library
 * opened as the session started, once: with the library's instance, every backing note of the
 * session sounds on its bass and chords voices, the chords' reverb send into the backing's wet
 * fade, and the reverb input is routed through the library's reverb into its return; without it,
 * every backing note of the session sounds on its oscillators. Each accompaniment part's note goes
 * to ./web-audio-part-sound.ts with its route's fade and its wet fade, if any; the reverb input is
 * routed once, by whichever of the backing and the parts first uses the instance.
 * Fading the bus out fades every route, every wet fade and the reverb's return, guide notes still
 * ringing included, ends the session on the library it used, if any, at the fade's end (the parts'
 * drum kit, and the reverb's tail kept from the next session), and leaves every other bus's fades
 * alone.
 */
// @spec-link [[rule_count_in_always_clicks]]
// @spec-link [[rule_jam_click_runs_until_phrase_one]]
// @spec-link [[rule_stop_ends_session]]
// @spec-link [[req_session_audio_mix]]
// @spec-link [[rule_guide_same_pitch_reattack]]
// @spec-link [[module_guide_playback_layers]]
// @spec-link [[module_sound_library_voices]]
// @spec-link [[rule_session_start_never_waits_for_sound_library]]
export function createWebAudioSessionBus(
  factory: WebAudioNodeFactory,
  targets: SessionBusTargets,
  soundLibrary: SessionSoundLibrary,
  reverb: SessionBusReverb,
): SessionBus {
  const fades = Object.fromEntries(
    SESSION_BUS_ROUTES.map((route) => [route, openFadeGain(factory, targets[route])]),
  ) as Readonly<Record<SessionBusRoute, WebAudioGainNodePort>>
  const wetFades = Object.fromEntries(
    REVERB_ROUTES.map((route) => [route, openFadeGain(factory, reverb.sends[route])]),
  ) as Partial<Record<SessionBusRoute, WebAudioGainNodePort>>
  /** The session's library, read at its first backing note; unread until then. */
  let library: { readonly instance: SoundLibraryInstance | undefined } | undefined
  /** The library instance the session used, once the backing or a part did. */
  let used: SoundLibraryInstance | undefined
  const parts = createSessionPartSound(soundLibrary, fades, wetFades, routed)
  /** Click-track clicks before this time go around the gate; none before a force. */
  let forcedUntil: AudioTime = Number.NEGATIVE_INFINITY
  /** Each guide's last sounded note per pitch. */
  const lastGuideNotes: Readonly<Record<GuideRole, Map<number, SoundingNote>>> = {
    'melody-guide': new Map(),
    'rhythm-guide': new Map(),
  }

  /**
   * Sound one guide note on its guide's route, first fading out that guide's note still
   * ringing on its pitch, then remember it as that pitch's last note.
   */
  // @spec-link [[req_guide_playback]]
  // @spec-link [[rule_guide_same_pitch_reattack]]
  function scheduleGuideNote(note: ScheduledGuideNote): void {
    const voice = SOUND_ROLE_VOICES[note.role]
    assertPlayableNote(note, voice, note.role)
    const sounded = lastGuideNotes[note.role]
    const ringing = sounded.get(note.pitch)
    if (ringing !== undefined) fadeRingingNote(ringing, note.at)
    sounded.set(note.pitch, soundNote(factory, voice, note, fades[note.role]))
  }

  /** `instance`, the reverb input routed through its reverb the first time. */
  function routed(instance: SoundLibraryInstance): SoundLibraryInstance {
    if (!used) instance.connectReverb(reverb.input, reverb.returnGain)
    return (used = instance)
  }

  /**
   * Sound one backing note: on the session's library voices when its first backing note found
   * the library set up, on its oscillators otherwise.
   */
  // @spec-link [[req_session_backing_track]]
  // @spec-link [[module_sound_library_voices]]
  function scheduleBackingNote(note: ScheduledBackingNote): void {
    if (!library) {
      const instance = soundLibrary.atPhraseOne()
      library = { instance: instance && routed(instance) }
    }
    const { instance } = library
    if (!instance) return soundBackingNote(factory, note, fades.backing)
    instance.playNote(
      note.voice === 'chord' ? 'chords' : 'bass',
      note,
      fades.backing,
      wetFades.backing,
    )
  }

  return {
    scheduleClick: (click) => soundClick(factory, click, fades[routeOf(click, forcedUntil)]),
    forceClickUntil: (until) => {
      if (Number.isNaN(until)) throw new Error('A forced click end must be a time, got NaN')
      forcedUntil = until
    },
    scheduleBackingNote,
    scheduleGuideNote,
    schedulePartNote: parts.schedulePartNote,
    failedParts: parts.failedParts,
    fadeOut: (at, durationSeconds) => {
      assertFinite(at, 'A fade-out time')
      assertFinite(durationSeconds, 'A fade-out duration')
      if (durationSeconds < 0) {
        throw new Error(`A fade-out duration can't be negative, got ${durationSeconds}`)
      }
      for (const fade of [...Object.values(fades), ...Object.values(wetFades), reverb.returnGain]) {
        fadeToSilence(fade, at, durationSeconds)
      }
      used?.endSession(fades.drums, at + durationSeconds)
    },
  }
}
