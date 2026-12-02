/**
 * The Web Audio output against a recording fake context: the sixteen dry mix gains and their wiring
 * (the reverb's gains are in ./web-audio-output-reverb.spec.ts), how
 * a gain change is scheduled, the audio clock readings, the interruption notice, that nothing
 * ever suspends or closes the context, and how the one real context is opened.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { GUIDE_ROLES, MIX_CHANNELS } from '@/audio/sound-roles'
import type {
  SessionSoundLibrary,
  SoundLibraryContextPort,
  SoundLibrarySessions,
} from '@/audio/sound-library-ports'
import { createWebAudioOutput, openWebAudioOutput } from '@/audio/web-audio-output'
import { unloadedSoundLibrary } from './fake-sound-library'
import {
  createFakeWebAudioContext,
  mixNode,
  pathToDestination,
  type FakeWebAudioContext,
} from './fake-web-audio-context'

/**
 * How many mix gains the output builds: two per channel, a wet twin of both for each of the three
 * reverb-fed channels, the reverb input and the reverb return.
 */
const MIX_GAIN_COUNT = 24

// @test-link [[req_session_audio_mix]]
describe('the mix gains', () => {
  // @test-link [[req_session_audio_mix]]
  it('wires each enable gain into its volume gain, and each volume gain into the speakers', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const clickEnable = mixNode(output, fake, 'click-enable')
    const clickVolume = mixNode(output, fake, 'click-volume')
    const backingEnable = mixNode(output, fake, 'backing-enable')
    const backingVolume = mixNode(output, fake, 'backing-volume')

    expect(fake.gains).toHaveLength(MIX_GAIN_COUNT)
    expect(pathToDestination(clickEnable, fake.destination)).toEqual([
      clickEnable,
      clickVolume,
      fake.destination,
    ])
    expect(pathToDestination(backingEnable, fake.destination)).toEqual([
      backingEnable,
      backingVolume,
      fake.destination,
    ])
  })

  // @test-link [[req_session_audio_mix]]
  // @test-link [[req_guide_playback]]
  it.each(GUIDE_ROLES)(
    'gives the %s its own enable gain, feeding its own volume gain, feeding the speakers',
    (guide) => {
      const fake = createFakeWebAudioContext()
      const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
      const gains = MIX_CHANNELS.flatMap((channel) => [
        mixNode(output, fake, `${channel}-enable`),
        mixNode(output, fake, `${channel}-volume`),
      ])
      const enable = mixNode(output, fake, `${guide}-enable`)
      const volume = mixNode(output, fake, `${guide}-volume`)

      expect(new Set(gains).size).toBe(16)
      expect(fake.gains).toHaveLength(MIX_GAIN_COUNT)
      expect(pathToDestination(enable, fake.destination)).toEqual([
        enable,
        volume,
        fake.destination,
      ])
    },
  )

  // @test-link [[req_session_audio_mix]]
  // @test-link [[req_session_backing_track]]
  it("feeds each session bus's fade gains into the click volume, the click gate and the backing gate", () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const clickEnable = mixNode(output, fake, 'click-enable')
    const clickVolume = mixNode(output, fake, 'click-volume')
    const backingEnable = mixNode(output, fake, 'backing-enable')

    output.openSessionBus()
    const fades = fake.gains.slice(MIX_GAIN_COUNT, MIX_GAIN_COUNT + 3)
    expect(fades.map((fade) => fade.outputs)).toEqual([
      [clickVolume],
      [clickEnable],
      [backingEnable],
    ])
  })

  // @test-link [[req_session_audio_mix]]
  // @test-link [[req_guide_playback]]
  it("feeds each session bus's guide fade gains into each guide's own enable gain", () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const melodyEnable = mixNode(output, fake, 'melody-guide-enable')
    const rhythmEnable = mixNode(output, fake, 'rhythm-guide-enable')

    const bus = output.openSessionBus()
    const fades = fake.gains.slice(MIX_GAIN_COUNT, MIX_GAIN_COUNT + 5)
    expect(fades).toHaveLength(5)
    expect(fades.slice(3).map((fade) => fade.outputs)).toEqual([[melodyEnable], [rhythmEnable]])

    bus.scheduleGuideNote({ role: 'melody-guide', pitch: 60, at: 2, until: 2.5 })
    bus.scheduleGuideNote({ role: 'rhythm-guide', pitch: 60, at: 2, until: 2.5 })
    const [melody, rhythm] = fake.oscillators
    expect(pathToDestination(melody!, fake.destination).slice(2, 4)).toEqual([
      fades[3],
      melodyEnable,
    ])
    expect(pathToDestination(rhythm!, fake.destination).slice(2, 4)).toEqual([
      fades[4],
      rhythmEnable,
    ])
  })

  // @test-link [[req_session_audio_mix]]
  it('starts all four gains at 1', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const gains = (
      ['click-enable', 'click-volume', 'backing-enable', 'backing-volume'] as const
    ).map((gain) => mixNode(output, fake, gain))
    expect(gains.map((node) => node.gain.value)).toEqual([1, 1, 1, 1])
  })

  // @test-link [[req_session_audio_mix]]
  // @test-link [[req_guide_playback]]
  it('starts all sixteen dry gains at 1, both guides and the four parts included', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const gains = MIX_CHANNELS.flatMap((channel) => [
      mixNode(output, fake, `${channel}-enable`),
      mixNode(output, fake, `${channel}-volume`),
    ])
    expect(gains.map((node) => node.gain.value)).toEqual([
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
    ])
  })

  // @test-link [[req_session_audio_mix]]
  it('sets a gain by cancelling what was planned from that time, then setting the value', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const clickVolume = mixNode(output, fake, 'click-volume')

    output.setGain('click-volume', 0.4, 3.5)

    expect(clickVolume.gain.calls).toEqual([
      ['cancelScheduledValues', 3.5],
      ['setValueAtTime', 0.4, 3.5],
    ])
    const others = fake.gains.filter((node) => node !== clickVolume)
    expect(others.flatMap((node) => node.gain.calls)).toEqual([])
  })

  // @test-link [[req_session_audio_mix]]
  // @test-link [[rule_guide_switch_takes_effect]]
  it.each(GUIDE_ROLES)("sets the %s's gains as it sets the others", (guide) => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const enable = mixNode(output, fake, `${guide}-enable`)
    const volume = mixNode(output, fake, `${guide}-volume`)

    output.setGain(`${guide}-enable`, 0, 4.25)
    output.setGain(`${guide}-volume`, 0.45, 4.5)

    expect(enable.gain.calls).toEqual([
      ['cancelScheduledValues', 4.25],
      ['setValueAtTime', 0, 4.25],
    ])
    expect(volume.gain.calls).toEqual([
      ['cancelScheduledValues', 4.5],
      ['setValueAtTime', 0.45, 4.5],
    ])
    const others = fake.gains.filter((node) => node !== enable && node !== volume)
    expect(others.flatMap((node) => node.gain.calls)).toEqual([])
    expect(() => output.setGain(`${guide}-volume`, Number.NaN, 1)).toThrow(/finite/)
  })

  // @test-link [[req_session_audio_mix]]
  it('throws on a gain value or time that is not a finite number', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    expect(() => output.setGain('backing-enable', Number.NaN, 1)).toThrow(/finite/)
    expect(() => output.setGain('backing-enable', 1, Number.POSITIVE_INFINITY)).toThrow(/finite/)
  })
})

// @test-link [[rule_playhead_follows_audio_clock]]
describe('the audio clock', () => {
  // @test-link [[rule_playhead_follows_audio_clock]]
  it("reads the time and the output latency from the audio context's own clock", () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    fake.setCurrentTime(12.5)
    fake.setOutputLatency(0.035)
    expect(output.now()).toBe(12.5)
    expect(output.outputLatency()).toBe(0.035)
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('throws when the browser reports no finite output latency', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    fake.setOutputLatency(Number.NaN)
    expect(() => output.outputLatency()).toThrow(/output latency/)
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('tells every listener when the browser stops a running clock, and only then', () => {
    const fake = createFakeWebAudioContext('suspended')
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const first = vi.fn()
    const second = vi.fn()
    output.onInterrupted(first)
    output.onInterrupted(second)

    fake.changeState('suspended')
    fake.changeState('running')
    expect(first).not.toHaveBeenCalled()

    fake.changeState('suspended')
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)

    fake.changeState('closed')
    expect(first).toHaveBeenCalledTimes(1)
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('counts a context that was already running when the output was made', () => {
    const fake = createFakeWebAudioContext('running')
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    const listener = vi.fn()
    output.onInterrupted(listener)
    fake.changeState('interrupted')
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

// @test-link [[rule_played_onset_latency_compensation]]
// @test-link [[rule_playhead_follows_audio_clock]]
describe('the clock anchor', () => {
  // @test-link [[rule_played_onset_latency_compensation]]
  it('reads a running clock at the audible frame, moved onto the scheduling timeline by the output latency', () => {
    const fake = createFakeWebAudioContext('running')
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    fake.setCurrentTime(12.5)
    fake.setOutputLatency(0.035)
    fake.setOutputTimestamp({ contextTime: 12.46, performanceTime: 81_234.5 })
    fake.setPerformanceNow(99_999)

    const anchor = output.anchor()
    expect(anchor.audioTime).toBeCloseTo(12.46 + 0.035, 12)
    expect(anchor.performanceTimeMs).toBe(81_234.5)
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it.each(['suspended', 'interrupted', 'closed'])(
    'reads the clock of a %s context as frozen: its current time, at the page performance.now()',
    (state) => {
      const fake = createFakeWebAudioContext(state)
      const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
      fake.setCurrentTime(3.25)
      fake.setOutputLatency(0.035)
      fake.setOutputTimestamp({ contextTime: 3.2, performanceTime: 70_000 })
      fake.setPerformanceNow(71_500)

      expect(output.anchor()).toEqual({ audioTime: 3.25, performanceTimeMs: 71_500 })
    },
  )

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('reads a running clock whose output timestamp is still zero as frozen', () => {
    const fake = createFakeWebAudioContext('running')
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    fake.setCurrentTime(0.5)
    fake.setOutputTimestamp({ contextTime: 0, performanceTime: 0 })
    fake.setPerformanceNow(4_321)

    expect(output.anchor()).toEqual({ audioTime: 0.5, performanceTimeMs: 4_321 })
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('throws when a running clock reports an output timestamp that is not a finite time', () => {
    const fake = createFakeWebAudioContext('running')
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    fake.setOutputTimestamp({ performanceTime: 81_234.5 })
    expect(() => output.anchor()).toThrow(/output timestamp/)
    fake.setOutputTimestamp({ contextTime: 1, performanceTime: Number.NaN })
    expect(() => output.anchor()).toThrow(/output timestamp/)
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('throws when a running clock reports no finite output latency', () => {
    const fake = createFakeWebAudioContext('running')
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    fake.setOutputTimestamp({ contextTime: 1, performanceTime: 2_000 })
    fake.setOutputLatency(Number.NaN)
    expect(() => output.anchor()).toThrow(/output latency/)
  })
})

// @test-link [[rule_session_never_pauses]]
describe('the clock never stops', () => {
  // @test-link [[rule_session_never_pauses]]
  it('never reaches for suspend or close on the audio context, and offers no pause', () => {
    const fake = createFakeWebAudioContext()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
    output.onInterrupted(() => undefined)
    output.setGain('click-enable', 0, 1)
    output.setGain('backing-enable', 0, 1)
    const bus = output.openSessionBus()
    bus.scheduleClick({ at: 2, accent: true, route: 'count-in' })
    bus.fadeOut(2.5, 0.1)
    fake.oscillators.forEach((oscillator) => oscillator.end())
    output.now()
    output.outputLatency()
    fake.changeState('suspended')

    expect(fake.accessedMembers).not.toContain('suspend')
    expect(fake.accessedMembers).not.toContain('close')
    expect(Object.keys(output).filter((name) => /suspend|close|pause/i.test(name))).toEqual([])
  })
})

/** A library stand-in that records every context a session view was opened on. */
function recordingSoundLibrary(): SoundLibrarySessions & {
  readonly openedOn: SoundLibraryContextPort[]
} {
  const openedOn: SoundLibraryContextPort[] = []
  const view: SessionSoundLibrary = {
    atPhraseOne: () => undefined,
    forParts: () => undefined,
    reportFailure: (error) => {
      throw error
    },
  }
  return {
    openedOn,
    openSession: (context) => {
      openedOn.push(context)
      return view
    },
  }
}

// @test-link [[module_sound_library_loading]]
describe("each session's view of the sound library", () => {
  // @test-link [[module_sound_library_loading]]
  // @test-link [[rule_session_start_never_waits_for_sound_library]]
  it("opens one view per session bus, synchronously, on the output's one context", () => {
    const fake = createFakeWebAudioContext()
    const library = recordingSoundLibrary()
    const output = createWebAudioOutput(fake.port, fake.performanceNow, library)
    expect(library.openedOn).toEqual([])
    output.openSessionBus()
    output.openSessionBus()
    expect(library.openedOn).toEqual([fake.port, fake.port])
  })
})

// @test-link [[rule_audio_unlocked_by_player_click]]
describe('opening the one audio context', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Stub the browser's audio context constructor to hand back `fake`, recording options. */
  function stubContext(fake: FakeWebAudioContext): unknown[] {
    const options: unknown[] = []
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor(contextOptions: unknown) {
          options.push(contextOptions)
          return fake.port
        }
      },
    )
    return options
  }

  // @test-link [[rule_audio_unlocked_by_player_click]]
  it('asks for an interactive-latency context and resumes it when the browser holds it suspended', () => {
    const fake = createFakeWebAudioContext('suspended')
    const options = stubContext(fake)
    const output = openWebAudioOutput(unloadedSoundLibrary())
    expect(options).toEqual([{ latencyHint: 'interactive' }])
    expect(fake.resumeCalls()).toBe(1)
    expect(output.now()).toBe(0)
  })

  // @test-link [[rule_audio_unlocked_by_player_click]]
  it('does not resume a context that is already running', () => {
    const fake = createFakeWebAudioContext('running')
    stubContext(fake)
    openWebAudioOutput(unloadedSoundLibrary())
    expect(fake.resumeCalls()).toBe(0)
  })

  // @test-link [[module_sound_library_loading]]
  it("opens the sound library's session views on the context it created", () => {
    const fake = createFakeWebAudioContext('running')
    stubContext(fake)
    const library = recordingSoundLibrary()
    openWebAudioOutput(library).openSessionBus()
    expect(library.openedOn).toEqual([fake.port])
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it("anchors a frozen clock on the page's own performance.now()", () => {
    const fake = createFakeWebAudioContext('suspended')
    stubContext(fake)
    vi.spyOn(performance, 'now').mockReturnValue(62_000.25)
    const output = openWebAudioOutput(unloadedSoundLibrary())
    fake.setCurrentTime(1.5)
    expect(output.anchor()).toEqual({ audioTime: 1.5, performanceTimeMs: 62_000.25 })
  })
})
