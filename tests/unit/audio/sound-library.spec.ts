/**
 * The sound library's lazy chunk: its setup resolves an instance on the context it is given.
 */

import { describe, expect, it } from 'vitest'

import { soundLibrary } from '@/audio/sound-library'
import { createFakeWebAudioContext } from './fake-web-audio-context'

// @test-link [[module_sound_library_loading]]
describe('the sound library chunk', () => {
  // @test-link [[module_sound_library_loading]]
  it('sets itself up on the context it is given', async () => {
    const fake = createFakeWebAudioContext()
    const instance = await soundLibrary.setUp(fake.port)
    expect(instance.context).toBe(fake.port)
  })
})
