/**
 * The accompaniment parts on a session's Web Audio bus, against a recording fake context and a
 * recording library instance: each part's note sounds on the library only, through its own fade
 * into its channel's on/off gain (Counter-melody's and Fills' reverb sends through their own wet
 * fades), once the library is set up for the session at or before the note's phrase start, and is
 * dropped otherwise; a part whose sound fails is reported and sent nothing more; the failed parts
 * are told; and the fade-out covers the parts' fades, every wet fade and ends the drum kit.
 */

import { describe, expect, it, vi } from 'vitest'

import type {
  SessionSoundLibrary,
  SoundLibraryForParts,
  SoundLibrarySessions,
} from '@/audio/sound-library-ports'
import type { ScheduledPartNote } from '@/audio/audio-ports'
import { createWebAudioOutput } from '@/audio/web-audio-output'
import type { PartVoice } from '@/domain/backing/accompaniment-part'
import { makeConcertPitch } from '@/domain/events/concert-pitch'
import { createFakeSoundLibraryInstance, type FakeSoundLibraryInstance } from './fake-sound-library'
import { createFakeWebAudioContext, mixNode, type FakeGainNode } from './fake-web-audio-context'

/** How many gain nodes the output builds before any bus opens. */
const MIX_GAIN_COUNT = 24

/** One note of `voice` in the phrase starting at `phraseAt`, from 2 to 2.5. */
function partNote(voice: PartVoice, phraseAt = 2): ScheduledPartNote<PartVoice> {
  const sound =
    voice === 'drums'
      ? ({ kind: 'drum', drum: 'kick' } as const)
      : ({ kind: 'pitch', pitch: makeConcertPitch(64) } as const)
  return { voice, sound, velocity: 64, at: 2, until: 2.5, phraseAt }
}

/**
 * An output on a fake context whose one session's view answers the parts with `answer()`, with
 * the recording instance, the view, and the part's mix gains.
 */
function setUp(answer: (instance: FakeSoundLibraryInstance) => SoundLibraryForParts) {
  const fake = createFakeWebAudioContext()
  const instance = createFakeSoundLibraryInstance(fake.port)
  const view = {
    atPhraseOne: vi.fn(() => instance),
    forParts: vi.fn(() => answer(instance)),
    reportFailure: vi.fn<(error: unknown) => void>(),
  } satisfies SessionSoundLibrary
  const sessions: SoundLibrarySessions = { openSession: () => view }
  const output = createWebAudioOutput(fake.port, fake.performanceNow, sessions)
  return { fake, instance, view, output }
}

/** The bus fade feeding `target`, among the gains made after the mix. */
function fadeInto(fake: ReturnType<typeof createFakeWebAudioContext>, target: FakeGainNode) {
  const fades = fake.gains.slice(MIX_GAIN_COUNT).filter((gain) => gain.outputs.includes(target))
  expect(fades).toHaveLength(1)
  return fades[0]!
}

// @test-link [[module_accompaniment_part_playback]]
// @test-link [[module_sound_library_voices]]
describe("an accompaniment part's note on the bus", () => {
  // @test-link [[module_accompaniment_part_playback]]
  it("sounds on the library through the part's own fade into its channel, sends included", () => {
    const { fake, instance, output } = setUp((library) => ({ instance: library, since: 1 }))
    const bus = output.openSessionBus()
    for (const voice of ['thirds', 'counter-melody', 'fills', 'drums'] as const) {
      bus.schedulePartNote(partNote(voice))
    }

    const dry = (voice: PartVoice) => fadeInto(fake, mixNode(output, fake, `${voice}-enable`))
    const wet = (voice: PartVoice) =>
      fadeInto(fake, mixNode(output, fake, `${voice}-enable`, 'wet'))
    expect(instance.partNotes).toEqual([
      { note: partNote('thirds'), dry: dry('thirds'), wet: undefined },
      { note: partNote('counter-melody'), dry: dry('counter-melody'), wet: wet('counter-melody') },
      { note: partNote('fills'), dry: dry('fills'), wet: wet('fills') },
      { note: partNote('drums'), dry: dry('drums'), wet: undefined },
    ])
    expect(fake.oscillators).toHaveLength(0)
    expect(instance.reverbConnections).toHaveLength(1)
  })

  // @test-link [[module_sound_library_voices]]
  it('routes the reverb once, whichever of the backing and the parts uses the library first', () => {
    const { instance, output } = setUp((library) => ({ instance: library, since: 1 }))
    const bus = output.openSessionBus()
    bus.scheduleBackingNote({ voice: 'chord', pitch: 60, at: 2, until: 2.5 })
    bus.schedulePartNote(partNote('fills'))
    bus.schedulePartNote(partNote('counter-melody'))
    expect(instance.reverbConnections).toHaveLength(1)
    expect(instance.notes).toHaveLength(1)
    expect(instance.partNotes).toHaveLength(2)
  })

  // @test-link [[module_sound_library_loading]]
  it('drops every note while the library is not set up for the session', () => {
    const { instance, output } = setUp(() => undefined)
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('thirds'))
    bus.schedulePartNote(partNote('drums'))
    expect(instance.partNotes).toEqual([])
    expect(bus.failedParts()).toEqual([])
  })

  // @test-link [[module_accompaniment_part_playback]]
  it("drops a note of a phrase that started before the setup ended, and plays the next phrase's", () => {
    const { instance, output } = setUp((library) => ({ instance: library, since: 6 }))
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('fills', 5.9))
    expect(instance.partNotes).toEqual([])
    bus.schedulePartNote(partNote('fills', 6))
    expect(instance.partNotes.map(({ note }) => note.phraseAt)).toEqual([6])
  })

  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('sends nothing when the library failed, and tells all four parts failed', () => {
    const { instance, output } = setUp(() => 'failed')
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('counter-melody'))
    expect(instance.partNotes).toEqual([])
    expect(bus.failedParts()).toEqual(['thirds', 'counter-melody', 'fills', 'drums'])
  })

  // @test-link [[module_accompaniment_part_playback]]
  it('reports a part whose sound fails, sends it nothing more, and keeps the others', () => {
    const { instance, view, output } = setUp((library) => ({ instance: library, since: 1 }))
    instance.failingParts.add('drums')
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('drums'))
    expect(view.reportFailure).toHaveBeenCalledTimes(1)
    expect(bus.failedParts()).toEqual(['drums'])

    instance.failingParts.clear()
    bus.schedulePartNote(partNote('drums'))
    bus.schedulePartNote(partNote('thirds'))
    expect(instance.partNotes.map(({ note }) => note.voice)).toEqual(['thirds'])
    expect(view.reportFailure).toHaveBeenCalledTimes(1)
  })

  // @test-link [[module_accompaniment_part_playback]]
  // @test-link [[module_session_end_parts]]
  it('reports a part whose sound fails after its note was taken, and sends it nothing more', () => {
    const { instance, view, output } = setUp((library) => ({ instance: library, since: 1 }))
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('drums'))
    const error = new Error('the drum kit processor failed')

    instance.partFailures.get('drums')!(error)

    expect(view.reportFailure).toHaveBeenCalledWith(error)
    expect(bus.failedParts()).toEqual(['drums'])
    expect(bus.schedulePartNote(partNote('drums'))).toBe(false)
    bus.schedulePartNote(partNote('thirds'))
    expect(instance.partNotes.map(({ note }) => note.voice)).toEqual(['drums', 'thirds'])
  })
})

// @test-link [[rule_stop_ends_session]]
// @test-link [[module_accompaniment_part_playback]]
describe('fading a session out with its parts', () => {
  // @test-link [[rule_stop_ends_session]]
  it("ramps every route's fade and every wet fade to silence, and ends the drum kit", () => {
    const { fake, instance, output } = setUp((library) => ({ instance: library, since: 1 }))
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('drums'))

    bus.fadeOut(5, 0.1)

    const fades = fake.gains.slice(MIX_GAIN_COUNT)
    expect(fades).toHaveLength(12)
    for (const fade of fades) {
      expect(fade.gain.calls).toEqual([
        ['cancelScheduledValues', 5],
        ['setValueAtTime', 1, 5],
        ['linearRampToValueAtTime', 0, 5.1],
      ])
    }
    const drums = fadeInto(fake, mixNode(output, fake, 'drums-enable'))
    expect(instance.sessionEnds).toEqual([[drums, 5.1]])
  })

  // @test-link [[rule_stop_ends_session]]
  // @test-link [[module_sound_library_voices]]
  it("ends the session on the library at the fade's end when only the backing used it", () => {
    const { fake, instance, output } = setUp(() => undefined)
    const bus = output.openSessionBus()
    bus.scheduleBackingNote({ voice: 'chord', pitch: 60, at: 2, until: 2.5 })

    bus.fadeOut(5, 0.1)

    const drums = fadeInto(fake, mixNode(output, fake, 'drums-enable'))
    expect(instance.sessionEnds).toEqual([[drums, 5.1]])
  })

  // @test-link [[rule_stop_ends_session]]
  it('ends nothing on the library when the session never used it', () => {
    const { instance, output } = setUp(() => undefined)
    const bus = output.openSessionBus()
    bus.schedulePartNote(partNote('fills'))
    bus.fadeOut(5, 0.1)
    expect(instance.sessionEnds).toEqual([])
  })
})

// @test-link [[rule_playing_light_follows_heard_sound]]
// @test-link [[module_accompaniment_part_playback]]
describe('whether a part note sounded', () => {
  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('says a note sounded only when the library played it', () => {
    const ready = setUp((library) => ({ instance: library, since: 6 }))
    const bus = ready.output.openSessionBus()
    expect(bus.schedulePartNote(partNote('thirds', 6))).toBe(true)
    expect(bus.schedulePartNote(partNote('thirds', 5.9))).toBe(false)
    ready.instance.failingParts.add('drums')
    expect(bus.schedulePartNote(partNote('drums', 6))).toBe(false)
    ready.instance.failingParts.clear()
    expect(bus.schedulePartNote(partNote('drums', 6))).toBe(false)

    const loading = setUp(() => undefined).output.openSessionBus()
    expect(loading.schedulePartNote(partNote('fills'))).toBe(false)
    const failed = setUp(() => 'failed').output.openSessionBus()
    expect(failed.schedulePartNote(partNote('fills'))).toBe(false)
  })
})
