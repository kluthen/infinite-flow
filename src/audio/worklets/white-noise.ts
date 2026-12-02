/**
 * Seeded white noise for the sound library's generated sounds (the reverb's impulse, the snare): a
 * 32-bit xorshift generator, so a given seed always gives the same samples.
 */

/**
 * A white-noise source from `seed` (any whole number but 0 mod 2^32): each call gives the next
 * sample, uniform in [-1, 1). Throws on a seed that would only give silence.
 */
// @spec-link [[module_sound_library_voices]]
// @spec-link [[rule_no_recorded_sound]]
export function createWhiteNoise(seed: number): () => number {
  let state = seed >>> 0
  if (state === 0) throw new Error('White noise needs a seed that is not 0 mod 2^32')
  return () => {
    state ^= state << 13
    state >>>= 0
    state ^= state >>> 17
    state ^= state << 5
    state >>>= 0
    return state / 2 ** 31 - 1
  }
}
