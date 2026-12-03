/**
 * The accompaniment parts' playing lights, as data: which part's light is lit, from the parts'
 * notes as heard (the audio transport's `heardPartNotes`, on the audio clock less the output
 * latency, as the playhead reads it), read once a frame while a session runs. A part is lit while
 * it has a note sounding as heard, and held lit across a silence shorter than one beat at the
 * session's tempo of the reading; switched off, or with no session running, it is dark at once
 * and its hold is forgotten.
 */
import type { HeardPartNotes } from '@/audio/audio-transport'
import { PART_VOICES, type PartVoice } from '@/domain/backing/accompaniment-part'

/** Whether each part's light is lit. */
export type PartLights = Readonly<Record<PartVoice, boolean>>

/** Every light dark. */
export const DARK_PART_LIGHTS: PartLights = Object.freeze({
  thirds: false,
  'counter-melody': false,
  fills: false,
  drums: false,
})

/** The lights' memory between readings: each part's last heard time with a note sounding. */
export interface PartLightTracker {
  /**
   * The lights at the reading `heard`, with `partOn` saying which parts are switched on now and
   * `tempo` the session's tempo now, in BPM.
   */
  readonly read: (
    heard: HeardPartNotes,
    partOn: (part: PartVoice) => boolean,
    tempo: number,
  ) => PartLights
  /** No session running: every light dark, every hold forgotten. */
  readonly idle: () => PartLights
}

/** A tracker with no memory yet. */
// @spec-link [[req_part_playing_lights]]
// @spec-link [[rule_playing_light_follows_heard_sound]]
// @spec-link [[rule_playing_light_steady]]
// @spec-link [[rule_playing_light_only_while_part_can_sound]]
export function createPartLightTracker(): PartLightTracker {
  const lastSounding = new Map<PartVoice, number>()

  /**
   * Note each part sounding at `heardAt` (a note started and not over), forget a part switched
   * off, and light each part whose last sounding time is less than one beat ago.
   */
  // @spec-link [[rule_playing_light_follows_heard_sound]]
  // @spec-link [[rule_playing_light_steady]]
  // @spec-link [[rule_playing_light_only_while_part_can_sound]]
  function read(
    heard: HeardPartNotes,
    partOn: (part: PartVoice) => boolean,
    tempo: number,
  ): PartLights {
    const { heardAt, notes } = heard
    for (const note of notes) {
      if (note.at <= heardAt && heardAt <= note.until) lastSounding.set(note.voice, heardAt)
    }
    const beatSeconds = 60 / tempo
    const lights: Record<PartVoice, boolean> = { ...DARK_PART_LIGHTS }
    for (const part of PART_VOICES) {
      if (!partOn(part)) {
        lastSounding.delete(part)
        continue
      }
      const last = lastSounding.get(part)
      lights[part] = last !== undefined && heardAt - last < beatSeconds
    }
    return lights
  }

  return {
    read,
    idle: () => {
      lastSounding.clear()
      return DARK_PART_LIGHTS
    },
  }
}
