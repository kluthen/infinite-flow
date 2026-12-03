/**
 * The sound library's drum synthesis as the worklet runs it, without the worklet scope: each hit
 * starting at the exact sample frame of its audio time, inside or across render blocks; each drum's
 * fall; the end message; and the checks on the options and messages it is given.
 */

import { describe, expect, it } from 'vitest'

import { LIBRARY_DRUMS, type LibraryDrumName } from '@/audio/sound-roles'
import { createDrumKit, frameOf } from '@/audio/worklets/drum-kit-dsp'
import { createWhiteNoise } from '@/audio/worklets/white-noise'

/** The sample rate of every kit here, and one render quantum. */
const SAMPLE_RATE = 48_000
const QUANTUM = 128

/** Render `blocks` quanta from frame 0 of `kit`; returns every sample in order. */
function renderBlocks(kit: ReturnType<typeof createDrumKit>, blocks: number): Float32Array {
  const all = new Float32Array(blocks * QUANTUM)
  for (let block = 0; block < blocks; block += 1) {
    const output = new Float32Array(QUANTUM)
    kit.render(output, block * QUANTUM)
    all.set(output, block * QUANTUM)
  }
  return all
}

/** The index of the first sample of `samples` that is not 0, or -1. */
function firstSound(samples: Float32Array): number {
  return samples.findIndex((sample) => sample !== 0)
}

/** The largest magnitude of `samples`. */
function peakOf(samples: Float32Array): number {
  return samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)
}

// @test-link [[module_sound_library_voices]]
describe('the drum kit scheduling', () => {
  // @test-link [[module_sound_library_voices]]
  it('puts an audio time on its nearest sample frame', () => {
    expect(frameOf(1, SAMPLE_RATE)).toBe(48_000)
    expect(frameOf(300.5 / SAMPLE_RATE, SAMPLE_RATE)).toBe(301)
  })

  // @test-link [[module_sound_library_voices]]
  it.each(['kick', 'snare', 'hi-hat'] as const satisfies readonly LibraryDrumName[])(
    'starts a %s hit on the exact frame of its time, mid-block',
    (drum) => {
      const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
      kit.receive({ type: 'hit', drum, at: 300 / SAMPLE_RATE, velocity: 1 })
      expect(firstSound(renderBlocks(kit, 4))).toBe(300)
    },
  )

  // @test-link [[module_sound_library_voices]]
  it('sounds hits posted out of order, each on its own frame', () => {
    const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    kit.receive({ type: 'hit', drum: 'snare', at: 1000 / SAMPLE_RATE, velocity: 1 })
    kit.receive({ type: 'hit', drum: 'kick', at: 200 / SAMPLE_RATE, velocity: 1 })
    const samples = renderBlocks(kit, 10)
    expect(firstSound(samples)).toBe(200)
    const kickOnly = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    kickOnly.receive({ type: 'hit', drum: 'kick', at: 200 / SAMPLE_RATE, velocity: 1 })
    const kickSamples = renderBlocks(kickOnly, 10)
    expect(samples.slice(0, 1000)).toEqual(kickSamples.slice(0, 1000))
    expect(samples[1000]).not.toBe(kickSamples[1000])
  })

  // @test-link [[module_sound_library_voices]]
  it('starts a hit already late on the first frame of the next block', () => {
    const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    const early = new Float32Array(QUANTUM)
    kit.render(early, 0)
    kit.receive({ type: 'hit', drum: 'kick', at: 10 / SAMPLE_RATE, velocity: 1 })
    const block = new Float32Array(QUANTUM)
    kit.render(block, QUANTUM)
    expect(firstSound(early)).toBe(-1)
    expect(firstSound(block)).toBe(0)
  })

  // @test-link [[module_sound_library_voices]]
  it('scales a hit by its velocity', () => {
    const loud = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    const soft = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    loud.receive({ type: 'hit', drum: 'kick', at: 0, velocity: 1 })
    soft.receive({ type: 'hit', drum: 'kick', at: 0, velocity: 0.5 })
    expect(peakOf(renderBlocks(soft, 8))).toBeCloseTo(peakOf(renderBlocks(loud, 8)) / 2, 6)
  })

  // @test-link [[module_sound_library_voices]]
  it('stops rendering at its end frame, the rest of the block silent', () => {
    const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    kit.receive({ type: 'hit', drum: 'snare', at: 0, velocity: 1 })
    kit.receive({ type: 'end', at: 64 / SAMPLE_RATE })
    const block = new Float32Array(QUANTUM)
    expect(kit.render(block, 0)).toBe(false)
    expect(firstSound(block.slice(64))).toBe(-1)
    expect(firstSound(block)).toBe(0)
  })

  // @test-link [[module_sound_library_voices]]
  it('keeps rendering until an end is posted', () => {
    const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    expect(kit.render(new Float32Array(QUANTUM), 0)).toBe(true)
  })
})

// @test-link [[module_sound_library_voices]]
// @test-link [[rule_no_recorded_sound]]
describe('the drum sounds', () => {
  // @test-link [[module_sound_library_voices]]
  it.each(['kick', 'snare', 'hi-hat'] as const satisfies readonly LibraryDrumName[])(
    'lets the %s fall silent within its decay plus a little',
    (drum) => {
      const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
      kit.receive({ type: 'hit', drum, at: 0, velocity: 1 })
      const blocks = Math.ceil((LIBRARY_DRUMS[drum].decay * 1.4 * SAMPLE_RATE) / QUANTUM)
      const samples = renderBlocks(kit, blocks + 2)
      expect(firstSound(samples.slice(blocks * QUANTUM))).toBe(-1)
    },
  )

  // @test-link [[module_sound_library_voices]]
  it('keeps the hi-hat quieter than the snare and the snare quieter than the kick', () => {
    const peaks = (['kick', 'snare', 'hi-hat'] as const).map((drum) => {
      const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
      kit.receive({ type: 'hit', drum, at: 0, velocity: 1 })
      return peakOf(renderBlocks(kit, 40))
    })
    expect(peaks[0]).toBeGreaterThan(peaks[1]!)
    expect(peaks[1]).toBeGreaterThan(peaks[2]!)
  })

  // @test-link [[module_sound_library_voices]]
  it('makes the snare from the noise it is given', () => {
    const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE, () => 0.5)
    kit.receive({ type: 'hit', drum: 'snare', at: 0, velocity: 1 })
    const block = new Float32Array(2)
    kit.render(block, 0)
    expect(block[0]).toBeCloseTo(0.5 * LIBRARY_DRUMS.snare.peak, 6)
  })
})

// @test-link [[module_sound_library_voices]]
describe("the drum kit's checks", () => {
  // @test-link [[module_sound_library_voices]]
  it('refuses options missing a drum or with a malformed one', () => {
    expect(() => createDrumKit({ kick: LIBRARY_DRUMS.kick }, SAMPLE_RATE)).toThrow(/snare/)
    expect(() =>
      createDrumKit(
        { ...LIBRARY_DRUMS, kick: { ...LIBRARY_DRUMS.kick, sweep: undefined } },
        SAMPLE_RATE,
      ),
    ).toThrow(/sweep/)
    expect(() =>
      createDrumKit({ ...LIBRARY_DRUMS, snare: { ...LIBRARY_DRUMS.snare, decay: 0 } }, SAMPLE_RATE),
    ).toThrow(/decay/)
  })

  // @test-link [[module_sound_library_voices]]
  it('refuses a message that is not a hit of a known drum or an end', () => {
    const kit = createDrumKit(LIBRARY_DRUMS, SAMPLE_RATE)
    expect(() => kit.receive({ type: 'hit', drum: 'cowbell', at: 0, velocity: 1 })).toThrow(
      /known drum/,
    )
    expect(() => kit.receive({ type: 'hit', drum: 'kick', at: Number.NaN, velocity: 1 })).toThrow(
      /finite/,
    )
    expect(() => kit.receive({ type: 'hit', drum: 'kick', at: 0, velocity: 2 })).toThrow(/velocity/)
    expect(() => kit.receive('ended')).toThrow(/finite/)
  })
})

// @test-link [[rule_no_recorded_sound]]
describe('the seeded white noise', () => {
  // @test-link [[rule_no_recorded_sound]]
  it('gives the same samples for the same seed, each in [-1, 1)', () => {
    const first = createWhiteNoise(7)
    const second = createWhiteNoise(7)
    const samples = Array.from({ length: 1000 }, () => first())
    expect(samples).toEqual(Array.from({ length: 1000 }, () => second()))
    expect(samples.every((sample) => sample >= -1 && sample < 1)).toBe(true)
    expect(new Set(samples).size).toBe(1000)
  })

  // @test-link [[rule_no_recorded_sound]]
  it('refuses a seed that would only give silence', () => {
    expect(() => createWhiteNoise(0)).toThrow(/seed/)
    expect(() => createWhiteNoise(2 ** 32)).toThrow(/seed/)
  })
})
