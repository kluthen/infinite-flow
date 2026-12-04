<script setup lang="ts">
/**
 * The one volume popover of the audio mix: the `Backing volume`, `Click volume`, `Melody guide
 * volume` and `Rhythm guide volume` sliders, then the four parts' (`Thirds volume`,
 * `Counter-melody volume`, `Fills volume`, `Drums volume`), which set the audio transport's mix
 * live as they move and save the level once released. Its eight field groups are its own
 * children, in that order: the stylesheet's `mix-volume-panel` lays them in two columns of four
 * from the tablet-landscape layout up, one column below. Rendered by the
 * `Volume` button that holds it (see `MixVolumeButton`), hidden while closed. It opens and closes
 * instantly, with no animation; opening focuses the first slider, and Escape, a pointer press
 * outside, and Tab out of it close it through the shared `popover` controller.
 */
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import {
  readAudioMixDesign,
  readMixVolumeStep,
  type AudioMix,
  type DesignTokenSource,
} from '@/audio/audio-mix'
import type { GuideRole } from '@/audio/sound-roles'
import type { AudioTransport } from '@/audio/audio-transport'
import type { PartVoice } from '@/domain/backing/accompaniment-part'
import type { SettingChanges } from '@/storage/settings-saver'
import type { MixVolumePopover } from '../../workspace/mix-volume-popover'
import { injectSaveSettings } from '../../workspace/save-settings-injection'

const props = withDefaults(
  defineProps<{
    audio: AudioTransport
    popover: MixVolumePopover
    /** Whether the popover is open (shown) here. */
    open: boolean
    /** Where the `--mix-*` design tokens are read; the root element's computed style by default. */
    designTokens?: (() => DesignTokenSource) | undefined
  }>(),
  // Default: the loaded stylesheet's tokens, read from the document root when first needed.
  { designTokens: () => getComputedStyle(document.documentElement) },
)

/** One slider's range and step. */
interface SliderRange {
  readonly min: number
  readonly max: number
  readonly step: number
}

const mix = ref<AudioMix>(props.audio.mix())
const saveSettings = injectSaveSettings()
const panel = ref<HTMLElement | null>(null)
const firstSlider = ref<HTMLInputElement | null>(null)
/** Each slider's range, by the channel it sets. */
interface SliderRanges {
  readonly backing: SliderRange
  readonly click: SliderRange
  readonly 'melody-guide': SliderRange
  readonly 'rhythm-guide': SliderRange
  readonly thirds: SliderRange
  readonly 'counter-melody': SliderRange
  readonly fills: SliderRange
  readonly drums: SliderRange
}

/** The guides' sliders, after the backing's and the click's: each guide, its label, its level. */
const GUIDE_SLIDERS = [
  { guide: 'melody-guide', label: 'Melody guide volume', volume: 'melodyGuideVolume' },
  { guide: 'rhythm-guide', label: 'Rhythm guide volume', volume: 'rhythmGuideVolume' },
] as const satisfies readonly { guide: GuideRole; label: string; volume: keyof AudioMix }[]

/**
 * The parts' sliders, after the guides', in the part switches' order: each part, its label, its
 * level in the mix.
 */
const PART_SLIDERS = [
  { part: 'thirds', label: 'Thirds volume', volume: 'thirdsVolume' },
  { part: 'counter-melody', label: 'Counter-melody volume', volume: 'counterMelodyVolume' },
  { part: 'fills', label: 'Fills volume', volume: 'fillsVolume' },
  { part: 'drums', label: 'Drums volume', volume: 'drumsVolume' },
] as const satisfies readonly { part: PartVoice; label: string; volume: keyof AudioMix }[]

/** The sliders' ranges, read from the tokens the first time the popover opens. */
const sliders = shallowRef<SliderRanges | null>(null)

/**
 * The sliders' ranges from each channel's `--mix-*` tokens, the maximum and step shared:
 * the click slider starts at its audible minimum, never at silence; the backing's, the guides' and
 * the parts' sliders may reach silence.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[rule_click_volume_never_silent]]
function readSliders(): SliderRanges {
  const tokens = props.designTokens()
  const { range } = readAudioMixDesign(tokens)
  const step = readMixVolumeStep(tokens)
  return {
    backing: { min: range.backingVolumeMin, max: range.volumeMax, step },
    click: { min: range.clickVolumeMin, max: range.volumeMax, step },
    'melody-guide': { min: range.melodyGuideVolumeMin, max: range.volumeMax, step },
    'rhythm-guide': { min: range.rhythmGuideVolumeMin, max: range.volumeMax, step },
    thirds: { min: range.thirdsVolumeMin, max: range.volumeMax, step },
    'counter-melody': { min: range.counterMelodyVolumeMin, max: range.volumeMax, step },
    fills: { min: range.fillsVolumeMin, max: range.volumeMax, step },
    drums: { min: range.drumsVolumeMin, max: range.volumeMax, step },
  }
}

/** The level a slider's input event carries; throws when it did not come from a slider. */
function sliderLevel(event: Event): number {
  const target = event.currentTarget
  if (!(target instanceof HTMLInputElement)) throw new Error('mix volume: input from a non-slider')
  return Number(target.value)
}

/** Set the backing volume from its slider; the level applies even while the backing is off. */
// @spec-link [[req_session_audio_mix]]
function setBackingVolume(event: Event): void {
  props.audio.setBackingVolume(sliderLevel(event))
  mix.value = props.audio.mix()
}

/** Set the click volume from its slider, whose minimum keeps it audible. */
// @spec-link [[rule_click_volume_never_silent]]
function setClickVolume(event: Event): void {
  props.audio.setClickVolume(sliderLevel(event))
  mix.value = props.audio.mix()
}

/**
 * Save the backing volume the transport holds once its slider is released; the moves
 * before it set the level only, so one drag saves once.
 */
// @spec-link [[rule_settings_saved_on_change]]
function saveBackingVolume(): void {
  saveSettings({ 'mix.backingVolume': props.audio.mix().backingVolume })
}

/** Save the click volume the transport holds once its slider is released. */
// @spec-link [[rule_settings_saved_on_change]]
function saveClickVolume(): void {
  saveSettings({ 'mix.clickVolume': props.audio.mix().clickVolume })
}

/**
 * Set one guide's volume from its slider; the level applies even while the guide is off,
 * and is heard once it is turned on.
 */
// @spec-link [[req_session_audio_mix]]
function setGuideVolume(guide: GuideRole, event: Event): void {
  props.audio.setGuideVolume(guide, sliderLevel(event))
  mix.value = props.audio.mix()
}

/** Save one guide's volume the transport holds once its slider is released. */
// @spec-link [[rule_settings_saved_on_change]]
function saveGuideVolume(guide: GuideRole): void {
  const mixNow = props.audio.mix()
  saveSettings(
    guide === 'melody-guide'
      ? { 'mix.melodyGuideVolume': mixNow.melodyGuideVolume }
      : { 'mix.rhythmGuideVolume': mixNow.rhythmGuideVolume },
  )
}

/**
 * Set one part's volume from its slider; the level applies even while the part is off or its
 * sounds are unavailable, and is heard once it plays.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[req_accompaniment_parts]]
function setPartVolume(part: PartVoice, event: Event): void {
  props.audio.setPartVolume(part, sliderLevel(event))
  mix.value = props.audio.mix()
}

/** The saved setting of `part`'s volume, at the level the transport holds. */
// @spec-link [[rule_settings_saved_on_change]]
function partVolumeSetting(part: PartVoice, mixNow: AudioMix): SettingChanges {
  switch (part) {
    case 'thirds':
      return { 'mix.thirdsVolume': mixNow.thirdsVolume }
    case 'counter-melody':
      return { 'mix.counterMelodyVolume': mixNow.counterMelodyVolume }
    case 'fills':
      return { 'mix.fillsVolume': mixNow.fillsVolume }
    case 'drums':
      return { 'mix.drumsVolume': mixNow.drumsVolume }
  }
}

/** Save one part's volume the transport holds once its slider is released. */
// @spec-link [[rule_settings_saved_on_change]]
function savePartVolume(part: PartVoice): void {
  saveSettings(partVolumeSetting(part, props.audio.mix()))
}

/** Escape inside the popover closes it and returns focus to its `Volume`. */
// @spec-link [[req_session_audio_mix]]
function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') props.popover.escape()
}

/** Tab (or any focus move) out of the popover closes it; a move between its sliders does not. */
// @spec-link [[req_session_audio_mix]]
function handleFocusout(event: FocusEvent): void {
  const next = event.relatedTarget
  if (!(next instanceof Node) || panel.value?.contains(next) === true) return
  props.popover.dismiss()
}

/** A pointer press outside the popover and its `Volume` closes it, focus left alone. */
// @spec-link [[req_session_audio_mix]]
function handleDocumentPointerdown(event: Event): void {
  if (event.target instanceof Node && props.popover.isOutside(event.target)) {
    props.popover.dismiss()
  }
}

/**
 * On opening, show the transport's current levels, listen for outside presses and focus
 * the first slider once it is drawn; on closing, stop listening.
 */
// @spec-link [[req_session_audio_mix]]
watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) {
      document.removeEventListener('pointerdown', handleDocumentPointerdown, true)
      return
    }
    sliders.value ??= readSliders()
    mix.value = props.audio.mix()
    document.addEventListener('pointerdown', handleDocumentPointerdown, true)
    await nextTick()
    if (props.open) firstSlider.value?.focus()
  },
  { immediate: true },
)

/** Hand the popover element to the controller, which checks where focus is. */
onMounted(() => {
  if (panel.value === null) throw new Error('mix volume: the popover did not render')
  props.popover.attachPanel(panel.value)
})

/** Stop listening and take the element back from the controller as it leaves the page. */
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerdown, true)
  if (panel.value !== null) props.popover.detachPanel(panel.value)
})
</script>

<template>
  <div
    :id="popover.id"
    ref="panel"
    class="popover mix-volume-panel"
    :hidden="!open"
    @keydown="handleKeydown"
    @focusout="handleFocusout"
  >
    <template v-if="sliders !== null">
      <div class="field-group">
        <label class="field-label" :for="`${popover.id}-backing`">Backing volume</label>
        <input
          :id="`${popover.id}-backing`"
          ref="firstSlider"
          class="range-input"
          type="range"
          :min="sliders.backing.min"
          :max="sliders.backing.max"
          :step="sliders.backing.step"
          :value="mix.backingVolume"
          @input="setBackingVolume"
          @change="saveBackingVolume"
        />
      </div>
      <div class="field-group">
        <label class="field-label" :for="`${popover.id}-click`">Click volume</label>
        <input
          :id="`${popover.id}-click`"
          class="range-input"
          type="range"
          :min="sliders.click.min"
          :max="sliders.click.max"
          :step="sliders.click.step"
          :value="mix.clickVolume"
          @input="setClickVolume"
          @change="saveClickVolume"
        />
      </div>
      <div v-for="slider in GUIDE_SLIDERS" :key="slider.guide" class="field-group">
        <label class="field-label" :for="`${popover.id}-${slider.guide}`">{{ slider.label }}</label>
        <input
          :id="`${popover.id}-${slider.guide}`"
          class="range-input"
          type="range"
          :min="sliders[slider.guide].min"
          :max="sliders[slider.guide].max"
          :step="sliders[slider.guide].step"
          :value="mix[slider.volume]"
          @input="setGuideVolume(slider.guide, $event)"
          @change="saveGuideVolume(slider.guide)"
        />
      </div>
      <div v-for="slider in PART_SLIDERS" :key="slider.part" class="field-group">
        <label class="field-label" :for="`${popover.id}-${slider.part}`">{{ slider.label }}</label>
        <input
          :id="`${popover.id}-${slider.part}`"
          class="range-input"
          type="range"
          :min="sliders[slider.part].min"
          :max="sliders[slider.part].max"
          :step="sliders[slider.part].step"
          :value="mix[slider.volume]"
          @input="setPartVolume(slider.part, $event)"
          @change="savePartVolume(slider.part)"
        />
      </div>
    </template>
  </div>
</template>
