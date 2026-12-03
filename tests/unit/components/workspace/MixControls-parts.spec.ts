/**
 * The audio mix's accompaniment part switches and playing lights (v4.0 chunk 9): the mix's two
 * rows, the four switches in the group "Accompaniment parts", each setting the transport's mix and
 * saving its setting; and the lights read once a frame, on a frame loop run by hand, from a
 * transport whose running state and heard part notes each test sets. The rest of the mix is in
 * MixControls.spec.ts.
 */
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import MixControls from '@/components/workspace/MixControls.vue'
import { createMixVolumePopover } from '@/components/workspace/mix-volume-popover'
import type { FramePort } from '@/components/workspace/workspace-session-controller-seams'
import type { AudioTransport, HeardPartNotes } from '@/audio/audio-transport'
import type { PartVoice } from '@/domain/backing/accompaniment-part'
import { themeMixTokens, transportRig } from '../../audio/transport-rig'
import { provideSaveSettings, recordingSaveSettings } from './recording-save-settings'

/**
 * A button's accessible name as assistive technology reads it here: its text without the
 * parts hidden from it (the buttons carry no `aria-label`).
 */
function accessibleName(button: Element): string {
  const copy = button.cloneNode(true)
  if (!(copy instanceof Element)) throw new Error('accessible name: not an element')
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return (copy.textContent ?? '').trim()
}

afterEach(() => {
  document.body.replaceChildren()
})

/** The part switches' names, in their order. */
const PART_NAMES = ['Thirds', 'Counter-melody', 'Fills', 'Drums'] as const

/** Each part's name and its saved setting's key. */
const PART_SWITCHES = [
  { part: 'thirds', name: 'Thirds', key: 'mix.thirdsOn' },
  { part: 'counter-melody', name: 'Counter-melody', key: 'mix.counterMelodyOn' },
  { part: 'fills', name: 'Fills', key: 'mix.fillsOn' },
  { part: 'drums', name: 'Drums', key: 'mix.drumsOn' },
] as const

/** A frame loop run by hand: `step()` runs the frame requested last, if any. */
function manualFrames() {
  let pending: { handle: number; callback: () => void } | null = null
  let next = 1
  const frames: FramePort = {
    request: (callback) => {
      pending = { handle: next++, callback }
      return pending.handle
    },
    cancel: (handle) => {
      if (pending?.handle === handle) pending = null
    },
  }
  return {
    frames,
    pending: () => pending !== null,
    step: async () => {
      const frame = pending
      pending = null
      frame?.callback()
      await nextTick()
    },
  }
}

/**
 * Mount the mix alone on a fresh transport whose running state and heard notes the test sets,
 * at `sessionTempo`, on a frame loop run by hand.
 */
function mountPartMix(sessionTempo: number | null = null) {
  const { transport } = transportRig()
  const sound = { running: false, heard: { heardAt: 0, notes: [] } as HeardPartNotes }
  const audio: AudioTransport = {
    ...transport,
    isRunning: () => sound.running,
    heardPartNotes: () => sound.heard,
  }
  const loop = manualFrames()
  const { saveSettings, saves } = recordingSaveSettings()
  const wrapper = mount(MixControls, {
    props: {
      audio,
      popover: createMixVolumePopover('mix-volume-popover'),
      designTokens: themeMixTokens,
      sessionTempo,
      frames: loop.frames,
    },
    attachTo: document.body,
    global: { provide: provideSaveSettings(saveSettings) },
  })
  return { wrapper, transport, sound, loop, saves }
}

/** The part switch named `name`. */
function partSwitch(wrapper: VueWrapper, name: (typeof PART_NAMES)[number]) {
  const found = wrapper
    .findAll('.mix-parts .toggle-button')
    .find((button) => accessibleName(button.element) === name)
  if (found === undefined) throw new Error(`no ${name} switch`)
  return found
}

/** Which part lights are lit, in the switches' order. */
function litLights(wrapper: VueWrapper): boolean[] {
  return wrapper.findAll('.mix-parts .part-light').map((light) => light.classes('is-lit'))
}

/** A heard note of `voice` from `at` to `until`. */
function heardNote(voice: PartVoice, at: number, until: number) {
  return { voice, at, until }
}

// @test-link [[req_session_audio_mix]]
// @test-link [[req_accompaniment_parts]]
describe('MixControls part switches', () => {
  it('lays the mix out in two rows: the four toggles, then the part switches and Volume', () => {
    const { wrapper } = mountPartMix()

    const rows = wrapper.findAll('.mix-controls > .mix-row')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.findAll('.toggle-button').map((b) => accessibleName(b.element))).toEqual([
      'Backing',
      'Click',
      'Melody guide',
      'Rhythm guide',
    ])
    const second = rows[1]!.element.children
    expect([...second].map((child) => child.className)).toEqual(['mix-parts', 'mix-volume'])
  })

  // @test-link [[rule_parts_off_by_default]]
  it('shows the four switches in order in the group "Accompaniment parts", off, named by the name alone', () => {
    const { wrapper, transport } = mountPartMix()

    const group = wrapper.get('.mix-parts')
    expect(group.attributes('role')).toBe('group')
    expect(group.attributes('aria-label')).toBe('Accompaniment parts')
    const switches = group.findAll('button')
    expect(switches.map((button) => accessibleName(button.element))).toEqual([...PART_NAMES])
    expect(switches.map((button) => button.text())).toEqual(PART_NAMES.map((n) => `${n} off`))
    for (const button of switches) {
      expect(button.classes()).toEqual(expect.arrayContaining(['btn', 'toggle-button']))
      expect(button.attributes('type')).toBe('button')
      expect(button.attributes('aria-pressed')).toBe('false')
      expect(button.get('.toggle-button-state').attributes('aria-hidden')).toBe('true')
      const light = button.get('.part-light')
      expect(light.attributes('aria-hidden')).toBe('true')
      expect(light.element.previousElementSibling).toBe(button.get('.toggle-button-state').element)
      expect(light.element.nextElementSibling).toBeNull()
    }
    const mix = transport.mix()
    expect([mix.thirdsOn, mix.counterMelodyOn, mix.fillsOn, mix.drumsOn]).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  // @test-link [[rule_part_switch_takes_effect]]
  // @test-link [[rule_settings_saved_on_change]]
  it('turning each part on and off sets the transport mix, the pressed state and saves its key', async () => {
    const { wrapper, transport, saves } = mountPartMix()

    for (const { part, name, key } of PART_SWITCHES) {
      await partSwitch(wrapper, name).trigger('click')
      expect(channelOnOf(transport, part)).toBe(true)
      expect(partSwitch(wrapper, name).attributes('aria-pressed')).toBe('true')
      expect(partSwitch(wrapper, name).text()).toBe(`${name} on`)
      expect(saves.at(-1)).toEqual({ [key]: true })

      await partSwitch(wrapper, name).trigger('click')
      expect(channelOnOf(transport, part)).toBe(false)
      expect(partSwitch(wrapper, name).attributes('aria-pressed')).toBe('false')
      expect(saves.at(-1)).toEqual({ [key]: false })
    }
    expect(saves).toHaveLength(8)
    expect(transport.mix().backingOn).toBe(true)
    expect(transport.mix().melodyGuideOn).toBe(false)
  })

  it('starts from the mix the transport holds', async () => {
    const { transport } = transportRig()
    transport.setPartOn('fills', true)
    const wrapper = mount(MixControls, {
      props: {
        audio: transport,
        popover: createMixVolumePopover('p'),
        designTokens: themeMixTokens,
      },
      attachTo: document.body,
      global: { provide: provideSaveSettings() },
    })
    await flushPromises()

    expect(partSwitch(wrapper, 'Fills').attributes('aria-pressed')).toBe('true')
    expect(partSwitch(wrapper, 'Drums').attributes('aria-pressed')).toBe('false')
  })
})

/** Whether `part` is on in the transport's mix. */
function channelOnOf(transport: AudioTransport, part: PartVoice): boolean {
  const mix = transport.mix()
  return {
    thirds: mix.thirdsOn,
    'counter-melody': mix.counterMelodyOn,
    fills: mix.fillsOn,
    drums: mix.drumsOn,
  }[part]
}

// @test-link [[req_part_playing_lights]]
describe('MixControls playing lights', () => {
  it('runs no frame loop and leaves every light dark with no session', async () => {
    const { wrapper, loop } = mountPartMix(null)
    await flushPromises()

    expect(loop.pending()).toBe(false)
    expect(litLights(wrapper)).toEqual([false, false, false, false])
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  // @test-link [[rule_playing_light_not_colour_alone]]
  it('lights a switched-on part while its note sounds as heard, the switch name and state unchanged', async () => {
    const { wrapper, sound, loop } = mountPartMix(120)
    await partSwitch(wrapper, 'Drums').trigger('click')
    sound.running = true
    sound.heard = { heardAt: 2, notes: [heardNote('drums', 1.9, 2.1)] }

    await loop.step()

    expect(litLights(wrapper)).toEqual([false, false, false, true])
    const drums = partSwitch(wrapper, 'Drums')
    expect(drums.get('.part-light').attributes('aria-hidden')).toBe('true')
    expect(accessibleName(drums.element)).toBe('Drums')
    expect(drums.attributes('aria-pressed')).toBe('true')
    expect(drums.attributes('aria-live')).toBeUndefined()
    expect(wrapper.find('[aria-live]').exists()).toBe(false)
    expect(loop.pending()).toBe(true)
  })

  // @test-link [[rule_playing_light_steady]]
  it('holds a light across a silence shorter than one beat at the session tempo, dark after one', async () => {
    const { wrapper, sound, loop } = mountPartMix(120)
    await partSwitch(wrapper, 'Fills').trigger('click')
    sound.running = true
    sound.heard = { heardAt: 1, notes: [heardNote('fills', 0.8, 1)] }
    await loop.step()

    sound.heard = { heardAt: 1.4, notes: [] }
    await loop.step()
    expect(litLights(wrapper)).toEqual([false, false, true, false])

    sound.heard = { heardAt: 1.5, notes: [] }
    await loop.step()
    expect(litLights(wrapper)).toEqual([false, false, false, false])
  })

  // @test-link [[rule_playing_light_steady]]
  it('holds for a beat at the session tempo now, a new tempo changing it', async () => {
    const { wrapper, sound, loop } = mountPartMix(120)
    await partSwitch(wrapper, 'Thirds').trigger('click')
    sound.running = true
    sound.heard = { heardAt: 1, notes: [heardNote('thirds', 0.8, 1)] }
    await loop.step()

    await wrapper.setProps({ sessionTempo: 60 })
    sound.heard = { heardAt: 1.8, notes: [] }
    await loop.step()
    expect(litLights(wrapper)).toEqual([true, false, false, false])
  })

  // @test-link [[rule_playing_light_only_while_part_can_sound]]
  it('turns a light dark at once when its part is switched off mid-session', async () => {
    const { wrapper, sound, loop } = mountPartMix(120)
    await partSwitch(wrapper, 'Drums').trigger('click')
    sound.running = true
    sound.heard = { heardAt: 2, notes: [heardNote('drums', 1.9, 2.1)] }
    await loop.step()

    await partSwitch(wrapper, 'Drums').trigger('click')
    sound.heard = { heardAt: 2.01, notes: [] }
    await loop.step()

    expect(litLights(wrapper)).toEqual([false, false, false, false])
  })

  // @test-link [[rule_playing_light_only_while_part_can_sound]]
  it('turns every light dark and stops the frame loop when the session ends', async () => {
    const { wrapper, sound, loop } = mountPartMix(120)
    await partSwitch(wrapper, 'Drums').trigger('click')
    sound.running = true
    sound.heard = { heardAt: 2, notes: [heardNote('drums', 1.9, 2.1)] }
    await loop.step()
    expect(litLights(wrapper)).toEqual([false, false, false, true])

    sound.running = false
    await wrapper.setProps({ sessionTempo: null })

    expect(litLights(wrapper)).toEqual([false, false, false, false])
    expect(loop.pending()).toBe(false)
  })

  // @test-link [[rule_playing_light_only_while_part_can_sound]]
  it('reads no heard notes while the transport runs no session, all dark', async () => {
    const { wrapper, sound, loop } = mountPartMix(120)
    await partSwitch(wrapper, 'Drums').trigger('click')
    sound.heard = { heardAt: 2, notes: [heardNote('drums', 1.9, 2.1)] }

    await loop.step()

    expect(litLights(wrapper)).toEqual([false, false, false, false])
    expect(loop.pending()).toBe(true)
  })

  it('stops the frame loop when unmounted', async () => {
    const { wrapper, loop } = mountPartMix(120)
    expect(loop.pending()).toBe(true)

    wrapper.unmount()

    expect(loop.pending()).toBe(false)
  })
})
