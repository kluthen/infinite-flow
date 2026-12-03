/**
 * A session's Web Audio bus with the sound library, against a recording fake context and a
 * recording library instance: the session's view of the library read once, at its first backing
 * note; the backing then sounded on the library's voices (the chords' reverb send into the
 * backing's wet fade) or on its oscillators for the whole session; the click and the guides on
 * their oscillators either way; and the fade-out that silences the dry fades, the wet fade and the
 * reverb's return.
 */

import { describe, expect, it, vi } from 'vitest'

import type {
  SessionSoundLibrary,
  SoundLibraryInstance,
  SoundLibrarySessions,
} from '@/audio/sound-library-ports'
import type { ScheduledBackingNote } from '@/audio/sound-roles'
import { createWebAudioOutput } from '@/audio/web-audio-output'
import { createFakeSoundLibraryInstance } from './fake-sound-library'
import { createFakeWebAudioContext, mixNode } from './fake-web-audio-context'

/** How many mix gains the output builds before any bus opens. */
const MIX_GAIN_COUNT = 24

/** A bass note and a chord note of phrase 1. */
const BASS: ScheduledBackingNote = { voice: 'bass', pitch: 36, at: 2, until: 2.5 }
const CHORD: ScheduledBackingNote = { voice: 'chord', pitch: 60, at: 2, until: 2.5 }

/**
 * An output on a fake context whose sessions' views answer `answers` in turn, one per bus, each
 * view's `atPhraseOne` a spy; with the fake context, the recording instance, and the views.
 */
function setUp(answers: readonly ('instance' | 'none')[]) {
  const fake = createFakeWebAudioContext()
  const instance = createFakeSoundLibraryInstance(fake.port)
  const views: { atPhraseOne: ReturnType<typeof vi.fn<() => SoundLibraryInstance | undefined>> }[] =
    []
  const sessions: SoundLibrarySessions = {
    openSession: (): SessionSoundLibrary => {
      const answer = answers[views.length]
      const view = { atPhraseOne: vi.fn(() => (answer === 'instance' ? instance : undefined)) }
      views.push(view)
      return {
        ...view,
        forParts: () => undefined,
        reportFailure: (error) => {
          throw error
        },
      }
    },
  }
  const output = createWebAudioOutput(fake.port, fake.performanceNow, sessions)
  const backingEnable = mixNode(output, fake, 'backing-enable')
  const backingWetEnable = mixNode(output, fake, 'backing-enable', 'wet')
  return { fake, instance, views, output, backingEnable, backingWetEnable }
}

// @test-link [[module_sound_library_voices]]
// @test-link [[module_sound_library_loading]]
describe("the backing's sound in a session the library was set up for", () => {
  // @test-link [[module_sound_library_loading]]
  it("reads the session's view of the library once, at the first backing note", () => {
    const { views, output } = setUp(['instance'])
    const bus = output.openSessionBus()
    bus.scheduleClick({ at: 1, accent: true, route: 'count-in' })
    bus.scheduleGuideNote({ role: 'melody-guide', pitch: 72, at: 2, until: 2.5 })
    expect(views[0]!.atPhraseOne).not.toHaveBeenCalled()

    bus.scheduleBackingNote(BASS)
    bus.scheduleBackingNote(CHORD)
    bus.scheduleBackingNote({ ...BASS, at: 2.5, until: 3 })

    expect(views[0]!.atPhraseOne).toHaveBeenCalledTimes(1)
  })

  // @test-link [[module_sound_library_voices]]
  // @test-link [[req_session_backing_track]]
  it('sounds every bass and chord note on the library voices at its own pitch and times', () => {
    const { fake, instance, output, backingEnable, backingWetEnable } = setUp(['instance'])
    const gainsBefore = fake.gains.length
    const bus = output.openSessionBus()
    const busFades = fake.gains.slice(gainsBefore)
    const dry = busFades.find((fade) => fade.outputs.includes(backingEnable))
    const wet = busFades.find((fade) => fade.outputs.includes(backingWetEnable))

    bus.scheduleBackingNote(BASS)
    bus.scheduleBackingNote(CHORD)

    expect(instance.notes).toEqual([
      { voice: 'bass', note: { voice: 'bass', pitch: 36, at: 2, until: 2.5 }, dry, wet },
      { voice: 'chords', note: { voice: 'chord', pitch: 60, at: 2, until: 2.5 }, dry, wet },
    ])
    expect(dry).toBeDefined()
    expect(wet).toBeDefined()
    expect(fake.oscillators).toHaveLength(0)
  })

  // @test-link [[module_sound_library_voices]]
  it("routes the output's reverb input through the library's reverb into its return", () => {
    const { fake, instance, output } = setUp(['instance'])
    const reverbInput = mixNode(output, fake, 'backing-volume', 'wet').outputs[0]
    const bus = output.openSessionBus()
    bus.scheduleBackingNote(BASS)
    bus.scheduleBackingNote(CHORD)

    expect(instance.reverbConnections).toHaveLength(1)
    const [input, into] = instance.reverbConnections[0]!
    expect(input).toBe(reverbInput)
    expect(fake.gains).toContain(into)
    expect((into as (typeof fake.gains)[number]).outputs).toEqual([fake.destination])
  })

  // @test-link [[rule_guide_sound_from_oscillators]]
  it('keeps the click and the guides on their oscillators', () => {
    const { fake, instance, output } = setUp(['instance'])
    const bus = output.openSessionBus()
    bus.scheduleBackingNote(BASS)
    bus.scheduleClick({ at: 2, accent: true, route: 'click' })
    bus.scheduleGuideNote({ role: 'melody-guide', pitch: 72, at: 2, until: 2.5 })
    bus.scheduleGuideNote({ role: 'rhythm-guide', pitch: 72, at: 2, until: 2.5 })

    expect(fake.oscillators).toHaveLength(3)
    expect(instance.notes).toHaveLength(1)
  })
})

// @test-link [[module_sound_library_loading]]
// @test-link [[rule_session_start_never_waits_for_sound_library]]
describe("the backing's sound in a session the library was not set up for", () => {
  // @test-link [[rule_session_start_never_waits_for_sound_library]]
  // @test-link [[req_session_backing_track]]
  it('sounds every backing note on its v3.4 oscillators for the whole session', () => {
    const { fake, instance, views, output } = setUp(['none'])
    const bus = output.openSessionBus()
    bus.scheduleBackingNote(BASS)
    bus.scheduleBackingNote(CHORD)

    expect(views[0]!.atPhraseOne).toHaveBeenCalledTimes(1)
    expect(instance.notes).toEqual([])
    expect(instance.reverbConnections).toEqual([])
    expect(fake.oscillators.map((oscillator) => oscillator.type)).toEqual(['triangle', 'sine'])
  })

  // @test-link [[module_sound_library_loading]]
  it('keeps a later session on the library once its own view answers with it', () => {
    const { fake, instance, output } = setUp(['none', 'instance'])
    output.openSessionBus().scheduleBackingNote(BASS)
    output.openSessionBus().scheduleBackingNote(BASS)

    expect(fake.oscillators).toHaveLength(1)
    expect(instance.notes).toHaveLength(1)
  })
})

// @test-link [[rule_stop_ends_session]]
// @test-link [[module_sound_library_voices]]
describe('fading a session out with the library', () => {
  // @test-link [[rule_stop_ends_session]]
  it("ramps the bus's nine dry fades, its three wet fades and the reverb return to silence", () => {
    const { fake, output } = setUp(['instance'])
    const bus = output.openSessionBus()
    bus.scheduleBackingNote(CHORD)
    const [, into] = createdReverbReturn(fake, output)
    into.gain.calls.length = 0

    bus.fadeOut(5, 0.1)

    const fades = fake.gains.slice(MIX_GAIN_COUNT)
    expect(fades).toHaveLength(12)
    const ramp = [
      ['cancelScheduledValues', 5],
      ['setValueAtTime', 1, 5],
      ['linearRampToValueAtTime', 0, 5 + 0.1],
    ]
    for (const fade of [...fades, into]) expect(fade.gain.calls).toEqual(ramp)
  })
})

/** The reverb input and the reverb return of `output`, found through its mix gains. */
function createdReverbReturn(
  fake: ReturnType<typeof createFakeWebAudioContext>,
  output: ReturnType<typeof createWebAudioOutput>,
) {
  const reverbInput = mixNode(output, fake, 'backing-volume', 'wet').outputs[0]!
  const volumes = new Set(
    (['click', 'backing', 'melody-guide', 'rhythm-guide'] as const).map((channel) =>
      mixNode(output, fake, `${channel}-volume`),
    ),
  )
  const parts = (['thirds', 'counter-melody', 'fills', 'drums'] as const).map((channel) =>
    mixNode(output, fake, `${channel}-volume`),
  )
  parts.forEach((node) => volumes.add(node))
  const into = fake.gains.find(
    (gain, index) =>
      index < MIX_GAIN_COUNT && gain.outputs.includes(fake.destination) && !volumes.has(gain),
  )
  if (into === undefined) throw new Error('the output has no reverb return')
  return [reverbInput, into] as const
}
