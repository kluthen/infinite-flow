/**
 * The sound library's lazy chunk: its setup on the context it is given (the drum-kit worklet
 * module added once, the reverb's impulse generated, one convolver built) and the impulse itself.
 */

import { describe, expect, it } from 'vitest'

import {
  REVERB_SECONDS,
  createSoundLibrary,
  generateReverbImpulse,
  soundLibrary,
} from '@/audio/sound-library'
import type { CreateDrumNode } from '@/audio/native-voices'
import { createFakeWebAudioContext } from './fake-web-audio-context'

/** A drum-node maker no setup may call: the setup opens no drum kit. */
const noDrumNode: CreateDrumNode = () => {
  throw new Error('the setup opened a drum kit')
}

/** The root mean square of `samples`. */
function rms(samples: Float32Array): number {
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length)
}

// @test-link [[module_sound_library_loading]]
// @test-link [[module_sound_library_voices]]
describe('the sound library chunk', () => {
  // @test-link [[module_sound_library_loading]]
  it('sets itself up on the context it is given', async () => {
    const fake = createFakeWebAudioContext()
    const instance = await soundLibrary.setUp(fake.port)
    expect(instance.context).toBe(fake.port)
  })

  // @test-link [[module_sound_library_loading]]
  it("adds its drum-kit worklet module once, from the build's own worklet file", async () => {
    const fake = createFakeWebAudioContext()
    await soundLibrary.setUp(fake.port)
    expect(fake.addedModules).toHaveLength(1)
    expect(fake.addedModules[0]).toMatch(/drum-kit\.worklet/)
  })

  // @test-link [[module_sound_library_voices]]
  it('builds one convolver on the generated impulse, unconnected until a reverb input is routed', async () => {
    const fake = createFakeWebAudioContext()
    await createSoundLibrary('/worklet.js', noDrumNode).setUp(fake.port)

    expect(fake.addedModules).toEqual(['/worklet.js'])
    expect(fake.convolvers).toHaveLength(1)
    const [convolver] = fake.convolvers
    expect(convolver!.buffer?.length).toBe(Math.ceil(REVERB_SECONDS * 48_000))
    expect(convolver!.outputs).toEqual([])
  })

  // @test-link [[module_sound_library_loading]]
  it('fails its setup when the worklet module cannot be added', async () => {
    const fake = createFakeWebAudioContext()
    const failing = {
      ...fake.port,
      sampleRate: 48_000,
      audioWorklet: { addModule: () => Promise.reject(new Error('no worklet')) },
    }
    await expect(createSoundLibrary('/worklet.js', noDrumNode).setUp(failing)).rejects.toThrow(
      'no worklet',
    )
  })
})

// @test-link [[module_sound_library_voices]]
// @test-link [[rule_no_recorded_sound]]
describe("the reverb's generated impulse", () => {
  // @test-link [[module_sound_library_voices]]
  it('is two channels of 1.5 s of noise at the context sample rate', () => {
    const fake = createFakeWebAudioContext()
    const impulse = generateReverbImpulse(fake.port)
    expect(REVERB_SECONDS).toBe(1.5)
    expect(impulse.numberOfChannels).toBe(2)
    expect(impulse.length).toBe(72_000)
    const left = impulse.getChannelData(0)
    const right = impulse.getChannelData(1)
    expect(left.every((sample) => Math.abs(sample) <= 1)).toBe(true)
    expect(left.slice(0, 100)).not.toEqual(right.slice(0, 100))
  })

  // @test-link [[module_sound_library_voices]]
  it('falls by about 60 dB over its length', () => {
    const fake = createFakeWebAudioContext()
    const samples = generateReverbImpulse(fake.port).getChannelData(0)
    const hundredth = samples.length / 100
    const head = rms(samples.slice(0, 2 * hundredth))
    const middle = rms(samples.slice(49 * hundredth, 51 * hundredth))
    const tail = rms(samples.slice(98 * hundredth))
    expect(20 * Math.log10(middle / head)).toBeGreaterThan(-31.5)
    expect(20 * Math.log10(middle / head)).toBeLessThan(-28.5)
    expect(20 * Math.log10(tail / head)).toBeLessThan(-57)
  })

  // @test-link [[module_sound_library_voices]]
  it('is the same on every setup', () => {
    const first = generateReverbImpulse(createFakeWebAudioContext().port).getChannelData(1)
    const second = generateReverbImpulse(createFakeWebAudioContext().port).getChannelData(1)
    expect(first).toEqual(second)
  })
})
