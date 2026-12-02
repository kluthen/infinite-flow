/**
 * The accompaniment parts' sound on one session's Web Audio bus (./web-audio-session-bus.ts): each
 * part's note sounded on the sound library alone, through the fades the bus opened for it, and the
 * parts whose sound failed in the session.
 */
import { PART_VOICES, type PartVoice } from '../domain/backing/accompaniment-part'
import type { AudioTime, SessionBus } from './audio-ports'
import type { SessionSoundLibrary, SoundLibraryInstance } from './sound-library-ports'
import type { WebAudioNodePort } from './web-audio-voices'

/** The parts' side of a session bus: its two port methods, and the end of the parts' drum kit. */
// @spec-link [[module_accompaniment_part_playback]]
export interface SessionPartSound extends Pick<SessionBus, 'schedulePartNote' | 'failedParts'> {
  /** End the drum kit the parts opened, if any, at audio time `at`. */
  readonly endDrums: (at: AudioTime) => void
}

/**
 * The parts' sound of one session, over `soundLibrary`, the session's view of the library: a
 * part's note sounds on the instance `forParts()` gives, into the part's `dry` fade (and its `wet`
 * fade when it has one), only when that instance's setup ended at or before the note's phrase
 * start; it is dropped otherwise, and while the library loads or has failed. `routed` hands the
 * instance back once the reverb input is routed through it. A part whose note throws is reported
 * through the view's `reportFailure` and sent nothing more in the session. `schedulePartNote`
 * returns whether the note sounded: true only once the library took it without throwing.
 * `failedParts()` gives the parts whose note threw, or all four once the library failed.
 */
// @spec-link [[module_accompaniment_part_playback]]
// @spec-link [[rule_parts_play_from_phrase_one]]
// @spec-link [[rule_parts_unavailable_without_sound_library]]
// @spec-link [[rule_stop_ends_session]]
// @spec-link [[rule_playing_light_follows_heard_sound]]
export function createSessionPartSound(
  soundLibrary: SessionSoundLibrary,
  dry: Readonly<Record<PartVoice, WebAudioNodePort>>,
  wet: Partial<Record<PartVoice, WebAudioNodePort>>,
  routed: (instance: SoundLibraryInstance) => SoundLibraryInstance,
): SessionPartSound {
  /** The instance the parts sounded on, once one did. */
  let used: SoundLibraryInstance | undefined
  /** The parts whose sound failed in this session. */
  const failed = new Set<PartVoice>()
  return {
    schedulePartNote: (note) => {
      const { voice } = note
      const found = !failed.has(voice) && soundLibrary.forParts()
      if (found && found !== 'failed' && found.since <= note.phraseAt) {
        try {
          used = routed(found.instance)
          used.playPart(note, dry[voice], wet[voice])
          return true
        } catch (error) {
          failed.add(voice)
          soundLibrary.reportFailure(error)
        }
      }
      return false
    },
    failedParts: () =>
      soundLibrary.forParts() === 'failed' ? PART_VOICES : PART_VOICES.filter((p) => failed.has(p)),
    endDrums: (at) => used?.endDrums(dry.drums, at),
  }
}
