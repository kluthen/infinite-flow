/**
 * The sound library's native voices against a recording fake context: each pitched voice's nodes
 * and envelope, every note starting at its exact time and silent and stopped by its end, every
 * node unhooked once the note has ended, the polyphony limit, the reverb routing and the drum-kit
 * node's messages.
 */

import { describe, expect, it, vi } from 'vitest'

import { createNativeVoices, envelopeEvents, type CreateDrumNode } from '@/audio/native-voices'
import type { SoundLibraryDrumNodePort } from '@/audio/sound-library-ports'
import { LIBRARY_DRUMS, LIBRARY_VOICES, SOUND_ROLE_VOICES } from '@/audio/sound-roles'
import type { DrumKitMessage } from '@/audio/worklets/drum-kit-protocol'
import { makeConcertPitch } from '@/domain/events/concert-pitch'
import { createFakeWebAudioContext, type FakeNode } from './fake-web-audio-context'

/** Middle C's frequency in equal temperament. */
const MIDDLE_C_HZ = 440 * 2 ** ((60 - 69) / 12)

/**
 * A fake drum-kit node: the messages posted to it, a way to post one back, and a way to fire its
 * `processorerror` event.
 */
function fakeDrumNodes() {
  const made: {
    readonly options: Parameters<CreateDrumNode>[1]
    readonly posted: DrumKitMessage[]
    readonly node: SoundLibraryDrumNodePort & FakeNode
    readonly reply: (data: unknown) => void
    readonly fail: () => void
    readonly started: () => boolean
  }[] = []
  /** Make a fake drum-kit node on `options`, recorded in `made`. */
  const create: CreateDrumNode = (_context, options) => {
    const posted: DrumKitMessage[] = []
    const listeners: ((event: { readonly data: unknown }) => void)[] = []
    const errorListeners: (() => void)[] = []
    let started = false
    const outputs: FakeNode[] = []
    let disconnected = false
    const node: SoundLibraryDrumNodePort & FakeNode = {
      label: 'drum kit',
      outputs,
      paramOutputs: [],
      disconnected: () => disconnected,
      connect: (destination: FakeNode) => outputs.push(destination),
      disconnect: () => {
        disconnected = true
      },
      addEventListener: (_type, listener) => errorListeners.push(listener),
      port: {
        postMessage: (message) => posted.push(message),
        addEventListener: (_type, listener) => listeners.push(listener),
        start: () => {
          started = true
        },
      },
    }
    made.push({
      options,
      posted,
      node,
      reply: (data) => listeners.forEach((listener) => listener({ data })),
      fail: () => errorListeners.forEach((listener) => listener()),
      started: () => started,
    })
    return node
  }
  return { made, create }
}

/** The library's voices on a fresh fake context, with the dry and wet destinations. */
function setUp() {
  const fake = createFakeWebAudioContext()
  const convolver = fake.port.createConvolver()
  const drums = fakeDrumNodes()
  const voices = createNativeVoices(fake.port, convolver, drums.create)
  const dry = fake.port.createGain()
  const wet = fake.port.createGain()
  const before = fake.gains.length
  return { fake, voices, drums, dry, wet, before }
}

// @test-link [[module_sound_library_voices]]
describe('a library envelope fitted inside a note', () => {
  // @test-link [[module_sound_library_voices]]
  it('rises from silence at the start, decays, holds, and is silent at the end', () => {
    expect(envelopeEvents([0.01, 0.1, 0.5, 0.05], 0.2, 1, 2)).toEqual([
      ['setValueAtTime', 0, 1],
      ['linearRampToValueAtTime', 0.2, 1.01],
      ['exponentialRampToValueAtTime', 0.1, 1.11],
      ['setValueAtTime', 0.1, 1.95],
      ['linearRampToValueAtTime', 0, 2],
    ])
  })

  // @test-link [[module_sound_library_voices]]
  it('gives a short note at most half its length to the release, and the rest to the attack', () => {
    const events = envelopeEvents([0.06, 0.2, 0.7, 0.1], 1, 0, 0.1)
    expect(events[0]).toEqual(['setValueAtTime', 0, 0])
    expect(events[1]).toEqual(['linearRampToValueAtTime', 1, 0.05])
    expect(events.at(-2)).toEqual(['setValueAtTime', 1, 0.05])
    expect(events.at(-1)).toEqual(['linearRampToValueAtTime', 0, 0.1])
  })

  // @test-link [[module_sound_library_voices]]
  it('holds the level the decay reached when the release starts before the decay ends', () => {
    const [, , decay, hold] = envelopeEvents([0, 1, 0.01, 0.1], 1, 0, 0.6)
    const level = 0.01 ** 0.5
    expect(decay![0]).toBe('exponentialRampToValueAtTime')
    expect(decay![1]).toBeCloseTo(level, 12)
    expect(decay![2]).toBeCloseTo(0.5, 12)
    expect(hold![1]).toBeCloseTo(level, 12)
  })
})

// @test-link [[module_sound_library_voices]]
// @test-link [[rule_voices_keep_lead_clear]]
describe('the pitched voices', () => {
  // @test-link [[module_sound_library_voices]]
  it('builds the bass from a square through a falling low-pass, dry, from start to end', () => {
    const { fake, voices, dry } = setUp()
    voices.playNote('bass', { pitch: 60, at: 2, until: 2.5 }, dry)

    const [square] = fake.oscillators
    expect(fake.oscillators).toHaveLength(1)
    expect(square!.type).toBe('square')
    expect(square!.frequency.calls).toEqual([['setValueAtTime', MIDDLE_C_HZ, 2]])
    expect(square!.startedAt()).toBe(2)
    expect(square!.stoppedAt()).toBe(2.5)
    const [filter] = fake.filters
    expect(square!.outputs).toEqual([filter])
    expect(filter!.type).toBe('lowpass')
    expect(filter!.frequency.calls).toEqual([
      ['setValueAtTime', 700, 2],
      ['exponentialRampToValueAtTime', 350, 2.15],
    ])
    const amp = filter!.outputs[0] as (typeof fake.gains)[number]
    expect(amp.outputs).toEqual([dry])
    expect(amp.gain.calls).toEqual(
      envelopeEvents(LIBRARY_VOICES.bass.envelope, LIBRARY_VOICES.bass.peak, 2, 2.5),
    )
  })

  // @test-link [[module_sound_library_voices]]
  it('builds a chord note as FM at harmonicity 3, with its reverb send into the wet destination', () => {
    const { fake, voices, dry, wet, before } = setUp()
    voices.playNote('chords', { pitch: 60, at: 2, until: 3 }, dry, wet)

    const [carrier, modulator] = fake.oscillators
    expect(carrier!.type).toBe('sine')
    expect(modulator!.frequency.calls).toEqual([['setValueAtTime', 3 * MIDDLE_C_HZ, 2]])
    const [depth, amp, send] = fake.gains.slice(before)
    expect(modulator!.outputs).toEqual([depth])
    expect(depth!.paramOutputs).toEqual([carrier!.frequency])
    const { chords } = LIBRARY_VOICES
    if (chords.kind !== 'fm') throw new Error('the chords voice is FM')
    expect(depth!.gain.calls).toEqual(
      envelopeEvents(chords.modulation, chords.index * MIDDLE_C_HZ, 2, 3),
    )
    expect(carrier!.outputs).toEqual([amp])
    expect(amp!.outputs).toEqual([dry, send])
    expect(send!.gain.value).toBe(LIBRARY_VOICES.chords.send)
    expect(send!.outputs).toEqual([wet])
    expect(
      [carrier, modulator].map((source) => [source!.startedAt(), source!.stoppedAt()]),
    ).toEqual([
      [2, 3],
      [2, 3],
    ])
  })

  // @test-link [[module_sound_library_voices]]
  it('refuses a reverb-sent note with no wet destination', () => {
    const { voices, dry } = setUp()
    expect(() => voices.playNote('fills', { pitch: 72, at: 2, until: 2.2 }, dry)).toThrow(
      /wet destination/,
    )
  })

  // @test-link [[module_sound_library_voices]]
  it('builds a thirds note as AM: a sine whose level a sine at 3 times its pitch moves', () => {
    const { fake, voices, dry, before } = setUp()
    voices.playNote('thirds', { pitch: 64, at: 1, until: 1.5 }, dry)

    const [carrier, modulator] = fake.oscillators
    const [level, depth, amp] = fake.gains.slice(before)
    expect(modulator!.outputs).toEqual([depth])
    expect(depth!.paramOutputs).toEqual([level!.gain])
    expect(carrier!.outputs).toEqual([level])
    expect(level!.gain.value).toBeCloseTo(0.7, 12)
    expect(level!.outputs).toEqual([amp])
    expect(amp!.outputs).toEqual([dry])
  })

  // @test-link [[module_sound_library_voices]]
  it('builds a counter-melody note from a sawtooth through a fixed 1.2 kHz low-pass', () => {
    const { fake, voices, dry, wet } = setUp()
    voices.playNote('counter-melody', { pitch: 67, at: 1, until: 2 }, dry, wet)
    expect(fake.oscillators[0]!.type).toBe('sawtooth')
    expect(fake.filters[0]!.frequency.calls).toEqual([['setValueAtTime', 1200, 1]])
  })

  // @test-link [[rule_voices_keep_lead_clear]]
  it("starts the thirds softer and slower than the melody guide's sine", () => {
    const guide = SOUND_ROLE_VOICES['melody-guide']
    const { thirds } = LIBRARY_VOICES
    expect(thirds.peak).toBeLessThan(guide.peak)
    expect(thirds.envelope[0]).toBeGreaterThan(guide.attackSeconds)
    expect(thirds.envelope[0]).toBe(0.025)
    expect(LIBRARY_VOICES['counter-melody'].envelope[0]).toBe(0.06)
  })

  // @test-link [[module_sound_library_voices]]
  it.each(['bass', 'chords', 'thirds', 'counter-melody', 'fills'] as const)(
    'unhooks every node of a %s note once it has ended',
    (voice) => {
      const { fake, voices, dry, wet, before } = setUp()
      voices.playNote(voice, { pitch: 60, at: 1, until: 2 }, dry, wet)
      const nodes: FakeNode[] = [...fake.oscillators, ...fake.filters, ...fake.gains.slice(before)]
      expect(nodes.some((node) => node.disconnected())).toBe(false)

      fake.oscillators[0]!.end()

      expect(nodes.every((node) => node.disconnected())).toBe(true)
      expect(fake.oscillators.every((source) => source.stoppedAt() === 2)).toBe(true)
    },
  )

  // @test-link [[module_sound_library_voices]]
  it('throws on a note that cannot sound', () => {
    const { voices, dry } = setUp()
    expect(() => voices.playNote('bass', { pitch: 40, at: 2, until: 2 }, dry)).toThrow(/end/)
    expect(() => voices.playNote('bass', { pitch: 40.5, at: 2, until: 3 }, dry)).toThrow(/MIDI/)
    expect(() => voices.playNote('bass', { pitch: 40, at: Number.NaN, until: 3 }, dry)).toThrow(
      /finite/,
    )
  })
})

// @test-link [[module_sound_library_voices]]
describe('the polyphony limit', () => {
  // @test-link [[module_sound_library_voices]]
  it('fades the oldest chord note out at the start of a ninth one sounding with eight', () => {
    const { fake, voices, dry, wet, before } = setUp()
    for (let k = 0; k < 8; k += 1)
      voices.playNote('chords', { pitch: 60 + k, at: 1, until: 3 }, dry, wet)
    const firstAmp = fake.gains[before + 1]!
    firstAmp.gain.calls.length = 0

    voices.playNote('chords', { pitch: 70, at: 2, until: 3 }, dry, wet)

    expect(firstAmp.gain.calls).toEqual([
      ['cancelAndHoldAtTime', 2],
      ['linearRampToValueAtTime', 0, 2.005],
    ])
    expect(fake.oscillators[0]!.stoppedAt()).toBe(2.005)
    expect(fake.oscillators[1]!.stoppedAt()).toBe(2.005)
    expect(fake.oscillators[2]!.stoppedAt()).toBe(3)
  })

  // @test-link [[module_sound_library_voices]]
  it('lets a mono voice play back to back, and cuts a note still sounding when the next starts', () => {
    const { fake, voices, dry } = setUp()
    voices.playNote('bass', { pitch: 36, at: 1, until: 2 }, dry)
    voices.playNote('bass', { pitch: 38, at: 2, until: 3 }, dry)
    expect(fake.oscillators[0]!.stops()).toEqual([2])

    voices.playNote('bass', { pitch: 40, at: 2.5, until: 3.5 }, dry)
    expect(fake.oscillators[1]!.stops()).toEqual([3, 2.505])
  })
})

// @test-link [[module_sound_library_voices]]
describe("the library's reverb and drums", () => {
  // @test-link [[module_sound_library_voices]]
  it('routes a reverb input through the convolver into its return, once', () => {
    const { fake, voices, dry: input, wet: into } = setUp()
    const [convolver] = fake.convolvers
    const [inputNode, intoNode] = fake.gains.slice(-2)
    voices.connectReverb(input, into)
    voices.connectReverb(input, into)

    expect(inputNode!.outputs).toEqual([convolver])
    expect(convolver!.outputs).toHaveLength(1)
    expect(convolver!.outputs[0]!.outputs).toEqual([intoNode])
  })

  // @test-link [[rule_stop_ends_session]]
  // @test-link [[module_sound_library_voices]]
  it("keeps the reverb's return shut from a session's end until the impulse's length has passed", () => {
    const { fake, voices, dry: input, wet: into } = setUp()
    const [convolver] = fake.convolvers
    convolver!.buffer = fake.port.createBuffer(2, 72_000, 48_000)
    voices.connectReverb(input, into)
    const gate = fake.gains.find((gain) => convolver!.outputs.includes(gain))!

    voices.endSession(fake.port.createGain(), 5.1)
    expect(gate.gain.calls).toEqual([
      ['cancelScheduledValues', 5.1],
      ['setValueAtTime', 0, 5.1],
      ['setValueAtTime', 1, 6.6],
    ])

    voices.endSession(fake.port.createGain(), 6)
    expect(gate.gain.calls.slice(3)).toEqual([
      ['cancelScheduledValues', 6],
      ['setValueAtTime', 0, 6],
      ['setValueAtTime', 1, 7.5],
    ])
  })

  // @test-link [[module_sound_library_voices]]
  it('opens a drum-kit node on the drums data, posts each hit and the end, and unhooks it once ended', () => {
    const { voices, drums } = setUp()
    const destination = createFakeWebAudioContext().destination
    const kit = voices.openDrumKit(destination)
    const [made] = drums.made

    expect(made!.options.processorOptions).toBe(LIBRARY_DRUMS)
    expect(made!.node.outputs).toEqual([destination])
    expect(made!.started()).toBe(true)
    kit.hit('snare', 2.5, 0.8)
    kit.end(4)
    expect(made!.posted).toEqual([
      { type: 'hit', drum: 'snare', at: 2.5, velocity: 0.8 },
      { type: 'end', at: 4 },
    ])
    expect(made!.node.disconnected()).toBe(false)
    made!.reply('ended')
    expect(made!.node.disconnected()).toBe(true)
  })

  // @test-link [[module_sound_library_voices]]
  it('throws on a drum hit with no finite time or a velocity out of range', () => {
    const { voices } = setUp()
    const kit = voices.openDrumKit(createFakeWebAudioContext().destination)
    expect(() => kit.hit('kick', Number.NaN, 1)).toThrow(/finite/)
    expect(() => kit.hit('kick', 1, 0)).toThrow(/velocity/)
    expect(() => kit.hit('kick', 1, 1.5)).toThrow(/velocity/)
  })

  // @test-link [[module_accompaniment_part_playback]]
  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('reports a drum kit whose processor fails, once, and unhooks it', () => {
    const { voices, drums, dry } = setUp()
    const onFailure = vi.fn<(error: unknown) => void>()
    voices.playPart(
      {
        voice: 'drums',
        sound: { kind: 'drum', drum: 'kick' },
        velocity: 64,
        at: 2,
        until: 2.5,
        phraseAt: 1,
      },
      dry,
      undefined,
      onFailure,
    )
    const [made] = drums.made
    expect(onFailure).not.toHaveBeenCalled()

    made!.fail()

    expect(onFailure).toHaveBeenCalledTimes(1)
    expect(onFailure.mock.calls[0]![0]).toBeInstanceOf(Error)
    expect(made!.node.disconnected()).toBe(true)
  })
})

// @test-link [[module_sound_library_voices]]
// @test-link [[module_accompaniment_part_playback]]
describe("an accompaniment part's note on the library", () => {
  /** One part note of phrase 1, from 2 to 2.5. */
  const note = { velocity: 64, at: 2, until: 2.5, phraseAt: 1 } as const

  // @test-link [[module_accompaniment_part_playback]]
  it("plays a pitched part's note on its own voice, at its pitch and times", () => {
    const { fake, voices, dry, wet, before } = setUp()
    voices.playPart(
      { ...note, voice: 'counter-melody', sound: { kind: 'pitch', pitch: makeConcertPitch(60) } },
      dry,
      wet,
    )
    const [source] = fake.oscillators
    expect(source!.type).toBe('sawtooth')
    expect(source!.frequency.calls).toEqual([['setValueAtTime', MIDDLE_C_HZ, 2]])
    expect(source!.startedAt()).toBe(2)
    expect(source!.stops()).toEqual([2.5])
    const sends = fake.gains
      .slice(before)
      .filter((gain) => gain.outputs.includes(fake.gains[before - 1]!))
    expect(sends).toHaveLength(1)
  })

  // @test-link [[module_accompaniment_part_playback]]
  it('hits each drum on one kit opened into its destination, at its velocity', () => {
    const { voices, drums, dry } = setUp()
    voices.playPart({ ...note, voice: 'drums', sound: { kind: 'drum', drum: 'kick' } }, dry)
    voices.playPart(
      {
        ...note,
        at: 2.25,
        voice: 'drums',
        velocity: 127,
        sound: { kind: 'drum', drum: 'closed-hi-hat' },
      },
      dry,
    )
    expect(drums.made).toHaveLength(1)
    expect(drums.made[0]!.node.outputs).toEqual([dry])
    expect(drums.made[0]!.posted).toEqual([
      { type: 'hit', drum: 'kick', at: 2, velocity: 64 / 127 },
      { type: 'hit', drum: 'hi-hat', at: 2.25, velocity: 1 },
    ])
  })

  // @test-link [[module_accompaniment_part_playback]]
  // @test-link [[rule_stop_ends_session]]
  it("ends the kit opened into a destination, and only that one's", () => {
    const { voices, drums, dry, wet } = setUp()
    voices.endSession(dry, 3)
    expect(drums.made).toEqual([])
    voices.playPart({ ...note, voice: 'drums', sound: { kind: 'drum', drum: 'snare' } }, dry)
    voices.playPart({ ...note, voice: 'drums', sound: { kind: 'drum', drum: 'snare' } }, wet)
    voices.endSession(dry, 4)
    expect(drums.made[0]!.posted.at(-1)).toEqual({ type: 'end', at: 4 })
    expect(drums.made[1]!.posted.some((message) => message.type === 'end')).toBe(false)
  })
})
