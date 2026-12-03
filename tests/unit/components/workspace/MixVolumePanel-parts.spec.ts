/**
 * The Volume panel's eight sliders (v4.0 chunk 9): the four of the backing, the click and the
 * guides, then the four parts', each a field group of the panel itself so the stylesheet's
 * `mix-volume-panel` lays them in two columns of four, column by column; the parts' sliders set the
 * transport live and save on release, and the click's minimum stays audible. The rest of the
 * panel is in MixControls.spec.ts.
 */
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import MixControls from '@/components/workspace/MixControls.vue'
import { createMixVolumePopover } from '@/components/workspace/mix-volume-popover'
import { themeDesign, themeMixTokens, transportRig } from '../../audio/transport-rig'
import { provideSaveSettings, recordingSaveSettings } from './recording-save-settings'

afterEach(() => {
  document.body.replaceChildren()
})

/** The panel's eight labels, in the page's order: the first column, then the second. */
const SLIDER_LABELS = [
  'Backing volume',
  'Click volume',
  'Melody guide volume',
  'Rhythm guide volume',
  'Thirds volume',
  'Counter-melody volume',
  'Fills volume',
  'Drums volume',
] as const

/** Each part's slider: its label, its id's ending, its level and its saved setting's key. */
const PART_SLIDERS = [
  { label: 'Thirds volume', id: 'thirds', volume: 'thirdsVolume', key: 'mix.thirdsVolume' },
  {
    label: 'Counter-melody volume',
    id: 'counter-melody',
    volume: 'counterMelodyVolume',
    key: 'mix.counterMelodyVolume',
  },
  { label: 'Fills volume', id: 'fills', volume: 'fillsVolume', key: 'mix.fillsVolume' },
  { label: 'Drums volume', id: 'drums', volume: 'drumsVolume', key: 'mix.drumsVolume' },
] as const

/** Each part's slider's minimum in the mix range. */
const PART_MINIMUMS = {
  thirdsVolume: 'thirdsVolumeMin',
  counterMelodyVolume: 'counterMelodyVolumeMin',
  fillsVolume: 'fillsVolumeMin',
  drumsVolume: 'drumsVolumeMin',
} as const

/** Mount the mix on a fresh transport, with a saver that records what it saves, and open Volume. */
async function mountOpenPanel() {
  const { transport } = transportRig()
  const { saveSettings, saves } = recordingSaveSettings()
  const wrapper = mount(MixControls, {
    props: {
      audio: transport,
      popover: createMixVolumePopover('mix-volume-popover'),
      designTokens: themeMixTokens,
    },
    attachTo: document.body,
    global: { provide: provideSaveSettings(saveSettings) },
  })
  await wrapper.get('.mix-volume > .btn').trigger('click')
  await flushPromises()
  return { wrapper, transport, saves }
}

/** The slider labelled `label`. */
function slider(wrapper: VueWrapper, label: (typeof SLIDER_LABELS)[number]) {
  const labelElement = wrapper.findAll('label.field-label').find((found) => found.text() === label)
  if (labelElement === undefined) throw new Error(`no ${label} label`)
  return wrapper.get<HTMLInputElement>(`#${labelElement.attributes('for')}`)
}

/** Move a slider to `value` as a drag does: an input event, no change event. */
async function moveSlider(input: ReturnType<typeof slider>, value: string): Promise<void> {
  input.element.value = value
  await input.trigger('input')
}

// @test-link [[req_session_audio_mix]]
// @test-link [[req_accompaniment_parts]]
describe('the Volume panel', () => {
  it('is a mix-volume-panel popover whose own children are the eight field groups, column by column', async () => {
    const { wrapper } = await mountOpenPanel()

    const panel = wrapper.get('#mix-volume-popover')
    expect(panel.classes()).toEqual(expect.arrayContaining(['popover', 'mix-volume-panel']))
    const children = [...panel.element.children]
    expect(children).toHaveLength(8)
    for (const child of children) {
      expect(child.classList.contains('field-group')).toBe(true)
      expect(child.querySelectorAll('label.field-label')).toHaveLength(1)
      expect(child.querySelectorAll('input.range-input[type="range"]')).toHaveLength(1)
    }
    expect(children.map((child) => child.querySelector('label')?.textContent)).toEqual([
      ...SLIDER_LABELS,
    ])
  })

  it("shows each part's slider with its token range, down to silence, and the transport's level", async () => {
    const { wrapper, transport } = await mountOpenPanel()
    const { range, defaults } = themeDesign()
    const step = Number(themeMixTokens().getPropertyValue('--mix-volume-step'))

    for (const part of PART_SLIDERS) {
      const input = slider(wrapper, part.label)
      expect(input.attributes('id')).toBe(`mix-volume-popover-${part.id}`)
      const min = range[PART_MINIMUMS[part.volume]]
      expect(Number(input.attributes('min'))).toBe(min)
      expect(min).toBe(0)
      expect(Number(input.attributes('max'))).toBe(range.volumeMax)
      expect(Number(input.attributes('step'))).toBe(step)
      expect(Number(input.element.value)).toBe(defaults[part.volume])
      expect(Number(input.element.value)).toBe(transport.mix()[part.volume])
    }
  })

  it("each part's slider sets that part's level live, each part apart, while the part is off", async () => {
    const { wrapper, transport } = await mountOpenPanel()
    const { defaults } = themeDesign()

    for (const [index, part] of PART_SLIDERS.entries()) {
      const level = (index + 1) / 10
      const input = slider(wrapper, part.label)
      await moveSlider(input, String(level))
      expect(input.attributes('disabled')).toBeUndefined()
      expect(transport.mix()[part.volume]).toBe(level)
    }
    await moveSlider(slider(wrapper, 'Drums volume'), '0')
    expect(transport.mix().drumsVolume).toBe(0)
    expect(transport.mix().thirdsVolume).toBe(0.1)
    expect(transport.mix().backingVolume).toBe(defaults.backingVolume)
    expect(transport.mix().thirdsOn).toBe(false)
    expect(transport.mix().drumsOn).toBe(false)
  })

  // @test-link [[rule_settings_saved_on_change]]
  it("saves a part's volume once its slider is released, never while it moves", async () => {
    const { wrapper, saves } = await mountOpenPanel()

    for (const part of PART_SLIDERS) {
      const input = slider(wrapper, part.label)
      await moveSlider(input, '0.4')
      await moveSlider(input, '0.2')
    }
    expect(saves).toEqual([])
    for (const part of PART_SLIDERS) await slider(wrapper, part.label).trigger('change')
    expect(saves).toEqual(PART_SLIDERS.map((part) => ({ [part.key]: 0.2 })))
  })

  // @test-link [[rule_click_volume_never_silent]]
  it("keeps the click slider's minimum at its audible token beside the parts' silent ones", async () => {
    const { wrapper, transport } = await mountOpenPanel()
    const { range } = themeDesign()

    const click = slider(wrapper, 'Click volume')
    expect(range.clickVolumeMin).toBeGreaterThan(0)
    expect(Number(click.attributes('min'))).toBe(range.clickVolumeMin)
    await moveSlider(click, '0')
    expect(transport.mix().clickVolume).toBe(range.clickVolumeMin)
    expect(transport.mix().clickVolume).toBeGreaterThan(0)
  })
})
