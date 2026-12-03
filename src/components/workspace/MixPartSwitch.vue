<script setup lang="ts">
/**
 * One accompaniment part's switch in the audio mix: a toggle button named by the part alone,
 * showing its state word and then its playing light. The light is for the eyes only: hidden from
 * assistive technology, never announced, and its change leaves the switch's name and state as
 * they are. Its two states are told apart by shape and fill (the stylesheet's `part-light`).
 */
defineProps<{
  /** The part's name, the switch's whole accessible name. */
  label: string
  /** Whether the part is switched on in the mix. */
  on: boolean
  /** Whether the part's playing light is lit. */
  lit: boolean
}>()

const emit = defineEmits<{
  /** The player turned the switch. */
  toggle: []
}>()
</script>

<template>
  <button
    type="button"
    class="btn toggle-button"
    :aria-pressed="on ? 'true' : 'false'"
    @click="emit('toggle')"
  >
    {{ label }}
    <span class="toggle-button-state" aria-hidden="true">{{ on ? 'on' : 'off' }}</span>
    <!-- @spec-link [[rule_playing_light_not_colour_alone]] -->
    <span class="part-light" :class="{ 'is-lit': lit }" aria-hidden="true"></span>
  </button>
</template>
