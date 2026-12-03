/**
 * The accompaniment part tracks of the generated-notes MIDI file, as timed events: one track per
 * part the input carries, in its order, after the Backing track. Each track is named after its
 * part; its notes are read phrase by phrase and shifted to their phrase's start in the file, as the
 * backing's are, so the parts line up with the generated line and the backing, a Jam's doodle
 * included.
 */
import type { DrumSound, PartVoice } from '@/domain/backing/accompaniment-part'
import type { MidiPartNote, MidiPartTrack } from './midi-export-input'
import { midiTicksOfWholeNotes } from './midi-time'
import { phraseStartTick, voicedNoteTrackEvents, type VoicedNote } from './midi-tracks'
import type { TimedMidiEvent } from './smf-writer'

/** Each part's track name. */
// @spec-link [[rule_accompaniment_export_tracks]]
export const PART_TRACK_NAMES: Readonly<Record<PartVoice, string>> = {
  thirds: 'Thirds',
  'counter-melody': 'Counter-melody',
  fills: 'Fills',
  drums: 'Drums',
}

/** The General MIDI percussion note of each drum sound. */
// @spec-link [[rule_accompaniment_export_tracks]]
export const GENERAL_MIDI_DRUM_NOTES: Readonly<Record<DrumSound, number>> = {
  kick: 36,
  snare: 38,
  'closed-hi-hat': 42,
}

/**
 * Zero-based MIDI channels: the pitched parts take the channels from 3 on (index 2), one each in
 * order among the parts present; the drums always take channel 10 (index 9), the General MIDI
 * percussion channel.
 */
const FIRST_PITCHED_PART_CHANNEL = 2
const DRUM_CHANNEL = 9

/** The note-on velocity of every note of a pitched part; the drums keep their own. */
const PITCHED_PART_VELOCITY = 64

/** A part note's MIDI key: its pitch, or its drum sound's General MIDI note. */
function midiKeyOf(note: MidiPartNote): number {
  return note.sound.kind === 'drum' ? GENERAL_MIDI_DRUM_NOTES[note.sound.drum] : note.sound.pitch
}

/** One part's notes over the file, on `channel`, shifted to each phrase's start from `origin`. */
function partNotes(part: MidiPartTrack, channel: number, origin: number): VoicedNote[] {
  const drums = part.voice === 'drums'
  return part.phrases.flatMap((phrase, position) => {
    const offset = phraseStartTick(position, origin)
    return phrase.notes.map((note) => {
      const startTick = offset + midiTicksOfWholeNotes(note.start)
      return {
        pitch: midiKeyOf(note),
        startTick,
        endTick: startTick + midiTicksOfWholeNotes(note.duration),
        channel,
        velocity: drums ? note.velocity : PITCHED_PART_VELOCITY,
      }
    })
  })
}

/**
 * The events of every part's track, one list per part in the input's order: the pitched parts
 * on channel indexes 2, 3, 4 in order among those present at velocity 64, the drums on index 9 at
 * their notes' own velocities with each drum sound's General MIDI note, every note shifted to its
 * phrase's start, the phrases starting at `origin`. No part gives no track.
 */
// @spec-link [[rule_accompaniment_export_tracks]]
export function partTracksEvents(
  parts: readonly MidiPartTrack[],
  origin: number,
): TimedMidiEvent[][] {
  let nextChannel = FIRST_PITCHED_PART_CHANNEL
  return parts.map((part) => {
    const channel = part.voice === 'drums' ? DRUM_CHANNEL : nextChannel++
    return voicedNoteTrackEvents(PART_TRACK_NAMES[part.voice], partNotes(part, channel, origin))
  })
}
