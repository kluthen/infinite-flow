<script setup lang="ts">
/**
 * The audio mix in the score toolbar, in two rows: the `Backing`, `Click`, `Melody guide` and
 * `Rhythm guide` toggle buttons; then the four accompaniment parts' switches (`Thirds`,
 * `Counter-melody`, `Fills`, `Drums`), each with its playing light, and the toolbar's `Volume`
 * button, which holds the one volume popover. Never locked: it drives the audio transport's mix
 * at idle and during a session alike. The levels live in the transport, which starts from the
 * player's saved mix; each toggle the player turns is saved with the value the transport then
 * holds (during a session, written when it ends). While a session runs, the lights are read from
 * the transport's heard part notes once a frame; with none, the frame loop stops and they are dark.
 * Once the sound library has failed, the part switches show the parts unavailable, from Idle on
 * (a failure during a session shows as it ends): disabled, off, dark and described by a note.
 */
import { onBeforeUnmount, ref, useId, watch } from 'vue'

import { channelOn, type AudioMix, type DesignTokenSource } from '@/audio/audio-mix'
import type { GuideRole } from '@/audio/sound-roles'
import type { AudioTransport } from '@/audio/audio-transport'
import type { SoundLibraryStatus } from '@/audio/sound-library-loader'
import type { PartVoice } from '@/domain/backing/accompaniment-part'
import type { SettingChanges } from '@/storage/settings-saver'
import MixPartSwitch from './MixPartSwitch.vue'
import MixVolumeButton from './MixVolumeButton.vue'
import type { MixVolumePopover } from '../../workspace/mix-volume-popover'
import {
  createPartLightTracker,
  DARK_PART_LIGHTS,
  type PartLights,
} from '../../workspace/part-lights'
import { injectSaveSettings } from '../../workspace/save-settings-injection'
import type { FramePort } from '../../workspace/session/workspace-session-controller-seams'

const props = withDefaults(
  defineProps<{
    audio: AudioTransport
    popover: MixVolumePopover
    /** Where the popover reads the `--mix-*` design tokens; its own default when absent. */
    designTokens?: (() => DesignTokenSource) | undefined
    /**
     * The running session's tempo now, in BPM (the phrase sounding's); null (the default) with
     * no session, when the lights are dark and no frame is read.
     */
    sessionTempo?: number | null
    /** The frame loop the lights are read in; the browser's animation frames by default. */
    frames?: FramePort
    /**
     * The state of the page's one sound-library loader; none (the default) in a test, where the
     * parts are never shown unavailable.
     */
    soundLibrary?: SoundLibraryStatus | null
  }>(),
  {
    // The volume panel's own default (the page's computed style) when none is given.
    designTokens: undefined,
    sessionTempo: null,
    soundLibrary: null,
    frames: () => ({
      request: (callback: () => void) => requestAnimationFrame(() => callback()),
      cancel: (handle: number) => cancelAnimationFrame(handle),
    }),
  },
)

const mix = ref<AudioMix>(props.audio.mix())
const saveSettings = injectSaveSettings()

/**
 * Turn the backing on or off in the transport's mix, show the mix it now holds, and save
 * the value it holds.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[rule_settings_saved_on_change]]
function toggleBacking(): void {
  props.audio.setBackingOn(!mix.value.backingOn)
  mix.value = props.audio.mix()
  saveSettings({ 'mix.backingOn': mix.value.backingOn })
}

/**
 * Turn the click on or off in the transport's mix, show the mix it now holds, and save
 * the value it holds.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[rule_settings_saved_on_change]]
function toggleClick(): void {
  props.audio.setClickOn(!mix.value.clickOn)
  mix.value = props.audio.mix()
  saveSettings({ 'mix.clickOn': mix.value.clickOn })
}

/** The guide toggles, in the toolbar's order, each guide with its label. */
const GUIDE_TOGGLES = [
  { guide: 'melody-guide', label: 'Melody guide' },
  { guide: 'rhythm-guide', label: 'Rhythm guide' },
] as const satisfies readonly { guide: GuideRole; label: string }[]

/**
 * Turn one guide on or off in the transport's mix, show the mix it now holds, and save the
 * value it holds. During a session, a guide turned off is silent at once and one turned on sounds
 * from its next planned note.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[rule_guide_switch_takes_effect]]
// @spec-link [[rule_settings_saved_on_change]]
function toggleGuide(guide: GuideRole): void {
  props.audio.setGuideOn(guide, !channelOn(mix.value, guide))
  mix.value = props.audio.mix()
  const on = channelOn(mix.value, guide)
  saveSettings(guide === 'melody-guide' ? { 'mix.melodyGuideOn': on } : { 'mix.rhythmGuideOn': on })
}

/** The part switches, in the toolbar's order, each part with its label. */
const PART_SWITCHES = [
  { part: 'thirds', label: 'Thirds' },
  { part: 'counter-melody', label: 'Counter-melody' },
  { part: 'fills', label: 'Fills' },
  { part: 'drums', label: 'Drums' },
] as const satisfies readonly { part: PartVoice; label: string }[]

/** The saved setting of `part`'s switch, at `on`. */
// @spec-link [[rule_settings_saved_on_change]]
function partSetting(part: PartVoice, on: boolean): SettingChanges {
  switch (part) {
    case 'thirds':
      return { 'mix.thirdsOn': on }
    case 'counter-melody':
      return { 'mix.counterMelodyOn': on }
    case 'fills':
      return { 'mix.fillsOn': on }
    case 'drums':
      return { 'mix.drumsOn': on }
  }
}

/**
 * Turn one accompaniment part on or off in the transport's mix, show the mix it now holds, and
 * save the value it holds. During a session, a part turned off is silent at once and one turned
 * on joins at its next note.
 */
// @spec-link [[req_session_audio_mix]]
// @spec-link [[rule_part_switch_takes_effect]]
// @spec-link [[rule_parts_off_by_default]]
// @spec-link [[rule_settings_saved_on_change]]
function togglePart(toggle: (typeof PART_SWITCHES)[number]): void {
  props.audio.setPartOn(toggle.part, !channelOn(mix.value, toggle.part))
  mix.value = props.audio.mix()
  saveSettings(partSetting(toggle.part, channelOn(mix.value, toggle.part)))
}

const lights = ref<PartLights>(DARK_PART_LIGHTS)
const tracker = createPartLightTracker()
let frameHandle: number | null = null

/** Show `next` unless it is what the lights already show. */
function showLights(next: PartLights): void {
  const shown = lights.value
  if (PART_SWITCHES.some(({ part }) => shown[part] !== next[part])) lights.value = next
}

/**
 * One frame of the lights: read the parts' heard notes while the transport runs a session (it is
 * unlocked then), against the switches now and the session's tempo now; dark otherwise. Then ask
 * for the next frame.
 */
// @spec-link [[req_part_playing_lights]]
// @spec-link [[rule_playing_light_follows_heard_sound]]
// @spec-link [[rule_playing_light_steady]]
// @spec-link [[rule_playing_light_only_while_part_can_sound]]
function readLights(): void {
  frameHandle = null
  const tempo = props.sessionTempo
  if (tempo === null) return
  if (props.audio.isRunning()) {
    const mixNow = props.audio.mix()
    showLights(tracker.read(props.audio.heardPartNotes(), (part) => channelOn(mixNow, part), tempo))
  } else {
    showLights(tracker.idle())
  }
  frameHandle = props.frames.request(readLights)
}

/** Stop reading the lights, every light dark and its hold forgotten. */
// @spec-link [[rule_playing_light_only_while_part_can_sound]]
function stopLights(): void {
  if (frameHandle !== null) props.frames.cancel(frameHandle)
  frameHandle = null
  showLights(tracker.idle())
}

// The lights are read once a frame only while a session runs, so Idle costs nothing.
watch(
  () => props.sessionTempo !== null,
  (running) => {
    if (!running) stopLights()
    else if (frameHandle === null) frameHandle = props.frames.request(readLights)
  },
  { immediate: true },
)

onBeforeUnmount(stopLights)

/**
 * Whether the parts are shown unavailable: the sound library had failed when last read at Idle.
 * Display only: the transport's mix and the saved switches keep the player's choice.
 */
const partsUnavailable = ref(false)
const partsNoteId = useId()

/**
 * Read the library's state into what the switches show, at Idle only: a failure during a session
 * changes nothing on screen until the session ends, the toolbar keeping its size then.
 */
// @spec-link [[rule_parts_unavailable_without_sound_library]]
function showLibraryState(): void {
  if (props.sessionTempo !== null) return
  partsUnavailable.value = props.soundLibrary?.state() === 'failed'
}

// Follow the loader's state while mounted; the listener stops with the component.
watch(
  () => props.soundLibrary,
  (status, _previous, onCleanup) => {
    showLibraryState()
    if (status !== null) onCleanup(status.onStateChange(showLibraryState))
  },
  { immediate: true },
)

// A session's end shows a failure that landed during it.
watch(
  () => props.sessionTempo === null,
  (idle) => {
    if (idle) showLibraryState()
  },
)
</script>

<template>
  <div class="mix-controls">
    <div class="mix-row">
      <button
        type="button"
        class="btn toggle-button"
        :aria-pressed="mix.backingOn ? 'true' : 'false'"
        @click="toggleBacking"
      >
        Backing
        <span class="toggle-button-state" aria-hidden="true">{{
          mix.backingOn ? 'on' : 'off'
        }}</span>
      </button>
      <button
        type="button"
        class="btn toggle-button"
        :aria-pressed="mix.clickOn ? 'true' : 'false'"
        @click="toggleClick"
      >
        Click
        <span class="toggle-button-state" aria-hidden="true">{{ mix.clickOn ? 'on' : 'off' }}</span>
      </button>
      <button
        v-for="toggle in GUIDE_TOGGLES"
        :key="toggle.guide"
        type="button"
        class="btn toggle-button"
        :aria-pressed="channelOn(mix, toggle.guide) ? 'true' : 'false'"
        @click="toggleGuide(toggle.guide)"
      >
        {{ toggle.label }}
        <span class="toggle-button-state" aria-hidden="true">{{
          channelOn(mix, toggle.guide) ? 'on' : 'off'
        }}</span>
      </button>
    </div>
    <div class="mix-row">
      <div class="mix-parts" role="group" aria-label="Accompaniment parts">
        <MixPartSwitch
          v-for="toggle in PART_SWITCHES"
          :key="toggle.part"
          :label="toggle.label"
          :on="!partsUnavailable && channelOn(mix, toggle.part)"
          :lit="!partsUnavailable && lights[toggle.part]"
          :disabled="partsUnavailable"
          :described-by="partsUnavailable ? partsNoteId : null"
          @toggle="togglePart(toggle)"
        />
      </div>
      <MixVolumeButton
        :popover="popover"
        opener="toolbar"
        :audio="audio"
        :design-tokens="designTokens"
      />
    </div>
    <p v-if="partsUnavailable" :id="partsNoteId" class="field-note mix-parts-note">
      Their sounds didn't load. Check that you're online, then reload the page.
    </p>
  </div>
</template>
