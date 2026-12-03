/**
 * The audio mix's part switches while the sound library is unavailable (v4.0 chunk 9): once the
 * page's loader has failed, read at Idle only, the four part switches are disabled, read off,
 * their lights dark, and are described by `mix-parts-note`; a failure during a session shows as
 * it ends. A display state only: the transport's mix and the saved switches keep the player's
 * choice. The loader's state is a status the test moves by hand.
 */
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import MixControls from '@/components/workspace/MixControls.vue'
import { createMixVolumePopover } from '@/components/workspace/mix-volume-popover'
import type { FramePort } from '@/components/workspace/workspace-session-controller-seams'
import type { SoundLibraryState } from '@/audio/sound-library-loader'
import { settableSoundLibraryStatus } from '../../audio/fake-sound-library'
import { themeMixTokens, transportRig } from '../../audio/transport-rig'
import { provideSaveSettings, recordingSaveSettings } from './recording-save-settings'

afterEach(() => {
  document.body.replaceChildren()
})

/** The note's words. */
const NOTE_TEXT = "Their sounds didn't load. Check that you're online, then reload the page."

/** A frame loop that never runs a frame: the lights are not under test here. */
const stillFrames: FramePort = { request: () => 1, cancel: () => undefined }

/**
 * Mount the mix on a fresh transport, the library's status at `initial`, at `sessionTempo`, with
 * a saver recording what it saves.
 */
function mountMix(initial: SoundLibraryState, sessionTempo: number | null = null) {
  const { transport } = transportRig()
  const library = settableSoundLibraryStatus(initial)
  const { saveSettings, saves } = recordingSaveSettings()
  const wrapper = mount(MixControls, {
    props: {
      audio: transport,
      popover: createMixVolumePopover('mix-volume-popover'),
      designTokens: themeMixTokens,
      sessionTempo,
      frames: stillFrames,
      soundLibrary: library.status,
    },
    attachTo: document.body,
    global: { provide: provideSaveSettings(saveSettings) },
  })
  return { wrapper, transport, library, saves }
}

/** The four part switches, in their order. */
function partSwitches(wrapper: VueWrapper) {
  const switches = wrapper.findAll<HTMLButtonElement>('.mix-parts .toggle-button')
  expect(switches).toHaveLength(4)
  return switches
}

/** The four parts' switches as the transport's mix holds them. */
function mixParts(transport: ReturnType<typeof transportRig>['transport']) {
  const { thirdsOn, counterMelodyOn, fillsOn, drumsOn } = transport.mix()
  return [thirdsOn, counterMelodyOn, fillsOn, drumsOn]
}

/** Expect the parts shown unavailable: disabled, off, dark, described by the shown note. */
function expectUnavailable(wrapper: VueWrapper): void {
  const note = wrapper.get('.mix-controls > .mix-parts-note')
  expect(note.element.tagName).toBe('P')
  expect(note.classes()).toContain('field-note')
  expect(note.text()).toBe(NOTE_TEXT)
  const noteId = note.attributes('id')
  expect(noteId).toBeTruthy()
  expect(note.element.previousElementSibling).toBe(wrapper.findAll('.mix-row')[1]!.element)
  for (const button of partSwitches(wrapper)) {
    expect(button.element.disabled).toBe(true)
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.get('.toggle-button-state').text()).toBe('off')
    expect(button.get('.part-light').classes()).not.toContain('is-lit')
    expect(button.attributes('aria-describedby')).toBe(noteId)
  }
}

/** Expect the parts shown usable: no note, no switch disabled nor described. */
function expectUsable(wrapper: VueWrapper): void {
  expect(wrapper.find('.mix-parts-note').exists()).toBe(false)
  for (const button of partSwitches(wrapper)) {
    expect(button.element.disabled).toBe(false)
    expect(button.attributes('aria-describedby')).toBeUndefined()
  }
}

// @test-link [[rule_parts_unavailable_without_sound_library]]
describe('MixControls with the sound library unavailable', () => {
  it('shows the four part switches unavailable when the library has failed at Idle', () => {
    const { wrapper } = mountMix('failed')

    expectUnavailable(wrapper)
    for (const toggle of wrapper.findAll('.mix-row:first-child .toggle-button')) {
      expect(toggle.element.hasAttribute('disabled')).toBe(false)
    }
  })

  it('shows them unavailable as the library fails at Idle', async () => {
    const { wrapper, library } = mountMix('loading')
    expectUsable(wrapper)

    library.enter('failed')
    await flushPromises()

    expectUnavailable(wrapper)
  })

  // @test-link [[rule_session_start_never_waits_for_sound_library]]
  it('shows nothing while the library loads, the switches usable', async () => {
    const { wrapper, transport } = mountMix('loading')

    expectUsable(wrapper)
    await partSwitches(wrapper)[0]!.trigger('click')
    expect(transport.mix().thirdsOn).toBe(true)
    expect(partSwitches(wrapper)[0]!.attributes('aria-pressed')).toBe('true')
  })

  it('changes nothing on screen for a failure during a session, then shows it as the session ends', async () => {
    const { wrapper, library } = mountMix('ready', 120)

    library.enter('failed')
    await flushPromises()
    expectUsable(wrapper)

    await wrapper.setProps({ sessionTempo: 132 })
    expectUsable(wrapper)

    await wrapper.setProps({ sessionTempo: null })
    expectUnavailable(wrapper)
  })

  it('keeps showing them unavailable through a later session', async () => {
    const { wrapper } = mountMix('failed')

    await wrapper.setProps({ sessionTempo: 120 })
    expectUnavailable(wrapper)
  })

  it('stops listening to the library as it leaves the page', () => {
    const { wrapper, library } = mountMix('loading')
    expect(library.listenerCount()).toBe(1)

    wrapper.unmount()

    expect(library.listenerCount()).toBe(0)
  })

  // @test-link [[rule_saved_setting_is_players_choice]]
  it("never rewrites the transport's mix nor saves anything because of it", async () => {
    const { wrapper, transport, library, saves } = mountMix('loading')
    await partSwitches(wrapper)[0]!.trigger('click')
    await partSwitches(wrapper)[3]!.trigger('click')
    expect(saves).toEqual([{ 'mix.thirdsOn': true }, { 'mix.drumsOn': true }])

    library.enter('failed')
    await flushPromises()
    expectUnavailable(wrapper)
    await partSwitches(wrapper)[0]!.trigger('click')

    expect(mixParts(transport)).toEqual([true, false, false, true])
    expect(saves).toEqual([{ 'mix.thirdsOn': true }, { 'mix.drumsOn': true }])
  })

  it("keeps the parts' sliders live while unavailable", async () => {
    const { wrapper, transport } = mountMix('failed')
    await wrapper.get('.mix-volume > .btn').trigger('click')
    await flushPromises()

    const thirds = wrapper.get<HTMLInputElement>('#mix-volume-popover-thirds')
    expect(thirds.element.disabled).toBe(false)
    thirds.element.value = '0.3'
    await thirds.trigger('input')
    expect(transport.mix().thirdsVolume).toBe(0.3)
  })
})
