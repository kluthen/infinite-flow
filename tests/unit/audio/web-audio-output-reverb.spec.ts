/**
 * The Web Audio output's reverb routing against a recording fake context: each reverb-fed
 * channel's wet pair of gains into the one reverb input, the gain changes that set the dry gain
 * and its wet twin alike, and the reverb return into the speakers, back at full level as each
 * session bus opens.
 */

import { describe, expect, it } from 'vitest'

import type { MixChannel } from '@/audio/sound-roles'
import { createWebAudioOutput } from '@/audio/web-audio-output'
import { unloadedSoundLibrary } from './fake-sound-library'
import {
  createFakeWebAudioContext,
  mixNode,
  type FakeWebAudioContext,
} from './fake-web-audio-context'

/** The channels whose library voices send to the reverb. */
const REVERB_CHANNELS = ['backing', 'counter-melody', 'fills'] as const

/** The channels with no voice sending to the reverb. */
const DRY_CHANNELS: readonly MixChannel[] = [
  'click',
  'melody-guide',
  'rhythm-guide',
  'thirds',
  'drums',
]

/** A fresh output on a fake context. */
function setUp() {
  const fake = createFakeWebAudioContext()
  const output = createWebAudioOutput(fake.port, fake.performanceNow, unloadedSoundLibrary())
  return { fake, output }
}

/** The reverb return: the one gain into the speakers that is no channel's volume. */
function reverbReturnOf(fake: FakeWebAudioContext, output: ReturnType<typeof setUp>['output']) {
  const volumes = new Set(
    (
      [
        'click',
        'backing',
        'melody-guide',
        'rhythm-guide',
        'thirds',
        'counter-melody',
        'fills',
        'drums',
      ] as const
    ).map((channel) => mixNode(output, fake, `${channel}-volume`)),
  )
  const returns = fake.gains.filter(
    (gain) => gain.outputs.includes(fake.destination) && !volumes.has(gain),
  )
  expect(returns).toHaveLength(1)
  return returns[0]!
}

// @test-link [[req_session_audio_mix]]
// @test-link [[module_sound_library_voices]]
describe('the reverb routing of the mix', () => {
  // @test-link [[req_session_audio_mix]]
  it.each(REVERB_CHANNELS)(
    'gives the %s a wet on/off gain into a wet volume gain into the one reverb input',
    (channel) => {
      const { fake, output } = setUp()
      const wetEnable = mixNode(output, fake, `${channel}-enable`, 'wet')
      const wetVolume = mixNode(output, fake, `${channel}-volume`, 'wet')
      const [reverbInput] = wetVolume.outputs

      expect(wetEnable.outputs).toEqual([wetVolume])
      expect(reverbInput).toBeDefined()
      expect(reverbInput!.outputs).toEqual([])
      const inputs = REVERB_CHANNELS.map(
        (other) => mixNode(output, fake, `${other}-volume`, 'wet').outputs[0],
      )
      expect(new Set(inputs)).toEqual(new Set([reverbInput]))
    },
  )

  // @test-link [[req_session_audio_mix]]
  it.each(DRY_CHANNELS)('gives the %s no wet twin', (channel) => {
    const { fake, output } = setUp()
    expect(() => mixNode(output, fake, `${channel}-enable`, 'wet')).toThrow(/0 wet gain nodes/)
    expect(() => mixNode(output, fake, `${channel}-volume`, 'wet')).toThrow(/0 wet gain nodes/)
  })

  // @test-link [[req_session_audio_mix]]
  it.each(['enable', 'volume'] as const)(
    "sets a reverb-fed channel's %s gain and its wet twin alike",
    (kind) => {
      const { fake, output } = setUp()
      const dry = mixNode(output, fake, `fills-${kind}`)
      const wet = mixNode(output, fake, `fills-${kind}`, 'wet')

      output.setGain(`fills-${kind}`, 0.4, 2)

      const expected = [
        ['cancelScheduledValues', 2],
        ['setValueAtTime', 0.4, 2],
      ]
      expect(dry.gain.calls).toEqual(expected)
      expect(wet.gain.calls).toEqual(expected)
    },
  )

  // @test-link [[req_session_audio_mix]]
  it('builds 24 gains, each at 1: sixteen dry, six wet, the reverb input and its return', () => {
    const { fake } = setUp()
    expect(fake.gains).toHaveLength(24)
    expect(fake.gains.every((gain) => gain.gain.value === 1)).toBe(true)
  })

  // @test-link [[rule_stop_ends_session]]
  it('sets the reverb return back to 1 at the audio time each session bus opens', () => {
    const { fake, output } = setUp()
    const reverbReturn = reverbReturnOf(fake, output)
    fake.setCurrentTime(7.25)

    output.openSessionBus()

    expect(reverbReturn.gain.calls).toEqual([
      ['cancelScheduledValues', 7.25],
      ['setValueAtTime', 1, 7.25],
    ])
  })
})
