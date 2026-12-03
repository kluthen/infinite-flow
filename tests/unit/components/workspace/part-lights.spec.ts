import { describe, expect, it } from 'vitest'

import {
  DARK_PART_LIGHTS,
  createPartLightTracker,
  type PartLights,
} from '@/components/workspace/part-lights'
import type { HeardPartNotes } from '@/audio/audio-transport'
import type { PartVoice } from '@/domain/backing/accompaniment-part'

/** 120 BPM: a beat of half a second. */
const TEMPO = 120

/** 240 BPM: a beat of a quarter of a second. */
const FAST_TEMPO = 240

/** A frame's period at 60 frames a second, in seconds. */
const FRAME_SECONDS = 1 / 60

/** The playhead's tolerance on what is heard, in seconds. */
const TOLERANCE_SECONDS = 0.02

/** Every part switched on. */
const allOn = () => true

/** The heard notes at `heardAt`. */
function heard(heardAt: number, notes: HeardPartNotes['notes'] = []): HeardPartNotes {
  return { heardAt, notes }
}

/** A heard note of `voice` from `at` to `until`. */
function note(voice: PartVoice, at: number, until: number) {
  return { voice, at, until }
}

/** The lights with only `lit` lit. */
function litOnly(...lit: PartVoice[]): PartLights {
  return {
    thirds: lit.includes('thirds'),
    'counter-melody': lit.includes('counter-melody'),
    fills: lit.includes('fills'),
    drums: lit.includes('drums'),
  }
}

// @test-link [[req_part_playing_lights]]
describe('the part lights tracker', () => {
  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('lights a part while it has a note sounding as heard, and only that part', () => {
    const tracker = createPartLightTracker()

    const lights = tracker.read(heard(2, [note('drums', 1.9, 2.1)]), allOn, TEMPO)

    expect(lights).toEqual(litOnly('drums'))
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('leaves a part dark for a note not started yet as heard', () => {
    const tracker = createPartLightTracker()

    expect(tracker.read(heard(2, [note('fills', 2.01, 2.3)]), allOn, TEMPO)).toEqual(
      DARK_PART_LIGHTS,
    )
    expect(tracker.read(heard(2.01, [note('fills', 2.01, 2.3)]), allOn, TEMPO)).toEqual(
      litOnly('fills'),
    )
  })

  // @test-link [[rule_playing_light_steady]]
  it('holds a part lit across a silence shorter than one beat', () => {
    const tracker = createPartLightTracker()
    tracker.read(heard(1, [note('thirds', 0.9, 1)]), allOn, TEMPO)

    expect(tracker.read(heard(1.2, []), allOn, TEMPO)).toEqual(litOnly('thirds'))
    expect(tracker.read(heard(1.49, []), allOn, TEMPO)).toEqual(litOnly('thirds'))
  })

  // @test-link [[rule_playing_light_steady]]
  it('turns a part dark once its silence reaches one beat', () => {
    const tracker = createPartLightTracker()
    tracker.read(heard(1, [note('thirds', 0.9, 1)]), allOn, TEMPO)

    expect(tracker.read(heard(1.5, []), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
    expect(tracker.read(heard(1.6, []), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
  })

  // @test-link [[rule_playing_light_steady]]
  it('holds for one beat at the tempo of the reading, a tempo change changing the beat', () => {
    const tracker = createPartLightTracker()
    tracker.read(heard(1, [note('counter-melody', 0.5, 1)]), allOn, TEMPO)

    // At 60 BPM the beat is one second: 0.8 s of silence still holds.
    expect(tracker.read(heard(1.8, []), allOn, 60)).toEqual(litOnly('counter-melody'))
    // Back at 120 BPM the same silence is over a beat.
    expect(tracker.read(heard(1.8, []), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
  })

  // @test-link [[rule_playing_light_only_while_part_can_sound]]
  it('turns a part switched off dark at once, and forgets its hold', () => {
    const tracker = createPartLightTracker()
    tracker.read(heard(1, [note('drums', 0.9, 1.1), note('fills', 0.9, 1.1)]), allOn, TEMPO)

    /** Every part on but Drums. */
    const drumsOff = (part: PartVoice) => part !== 'drums'
    expect(tracker.read(heard(1.05, [note('fills', 0.9, 1.1)]), drumsOff, TEMPO)).toEqual(
      litOnly('fills'),
    )
    // Switched on again within the beat, with no note sounding: its hold was forgotten.
    expect(tracker.read(heard(1.1, [note('fills', 0.9, 1.1)]), allOn, TEMPO)).toEqual(
      litOnly('fills'),
    )
  })

  // @test-link [[rule_playing_light_only_while_part_can_sound]]
  it('is dark with no session running, and forgets every hold', () => {
    const tracker = createPartLightTracker()
    tracker.read(heard(1, [note('drums', 0.9, 1.1), note('thirds', 0.9, 1)]), allOn, TEMPO)

    expect(tracker.idle()).toEqual(DARK_PART_LIGHTS)
    // A next session's first reading, within a beat of the last one: nothing held over.
    expect(tracker.read(heard(1.1, []), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  // @test-link [[rule_playing_light_steady]]
  it('goes dark one beat after the end of the last heard note, never a frame early', () => {
    const tracker = createPartLightTracker()
    const drums = note('drums', 1, 1.1)
    const beatSeconds = 60 / FAST_TEMPO

    let firstDarkAt: number | undefined
    for (let frame = 0; firstDarkAt === undefined && frame < 100; frame += 1) {
      const heardAt = 1.005 + frame * FRAME_SECONDS
      // The transport hands a note while it is not over.
      const notes = drums.until >= heardAt ? [drums] : []
      if (!tracker.read(heard(heardAt, notes), allOn, FAST_TEMPO).drums) firstDarkAt = heardAt
    }

    expect(firstDarkAt).toBeDefined()
    expect(firstDarkAt).toBeGreaterThanOrEqual(drums.until + beatSeconds)
    expect(firstDarkAt).toBeLessThan(drums.until + beatSeconds + TOLERANCE_SECONDS)
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  // @test-link [[rule_playing_light_steady]]
  it('counts a note shorter than a frame, seen only ahead, from its end', () => {
    const tracker = createPartLightTracker()
    const fills = note('fills', 1.01, 1.02)

    expect(tracker.read(heard(1, [fills]), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
    // The next reading is after its end: the transport no longer hands it.
    expect(tracker.read(heard(1.03, []), allOn, TEMPO)).toEqual(litOnly('fills'))
    expect(tracker.read(heard(1.51, []), allOn, TEMPO)).toEqual(litOnly('fills'))
    expect(tracker.read(heard(1.52, []), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  // @test-link [[rule_playing_light_steady]]
  it('forgets the notes heard ahead of a part switched off', () => {
    const tracker = createPartLightTracker()
    const thirds = note('thirds', 1.01, 1.02)

    expect(tracker.read(heard(1, [thirds]), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
    /** Every part on but Thirds. */
    const thirdsOff = (part: PartVoice) => part !== 'thirds'
    expect(tracker.read(heard(1.005, []), thirdsOff, TEMPO)).toEqual(DARK_PART_LIGHTS)
    // Switched on again after the note's whole span, the note no longer handed: nothing counts.
    expect(tracker.read(heard(1.03, []), allOn, TEMPO)).toEqual(DARK_PART_LIGHTS)
  })
})
