/**
 * The production audio transport: the transport wired to the one Web Audio output, the Web Worker
 * wake-up timer, the stylesheet's `--mix-*` design tokens and the page's sound-library loader,
 * whose chunk is fetched through a dynamic import once the page is idle.
 */

import { readAudioMixDesign, type AudioMix } from './audio-mix'
import { createAudioTransport, type AudioTransport } from './audio-transport'
import {
  createSoundLibraryLoader,
  loadWhenIdle,
  type SoundLibraryLoader,
} from './sound-library-loader'
import { openWebAudioOutput } from './web-audio-output'
import { createBrowserWakeTimerWorker, createWorkerWakeTimer } from './worker-wake-timer'

/**
 * What the app's audio transport starts from: the saved mix loaded before the first draw, and the
 * page's one sound-library loader, whose session views each session bus opens on the one context.
 */
// @spec-link [[rule_first_phrase_waits_for_saved_settings]]
// @spec-link [[module_sound_library_loading]]
export interface BrowserAudioTransportOptions {
  readonly loadedMix: () => AudioMix
  readonly soundLibrary: SoundLibraryLoader
}

/**
 * Build the app's audio transport on the real browser seams, its mix starting from the
 * loaded one. Building it creates nothing: no `AudioContext` exists until `unlock()` runs from a
 * player click (Start or "Connect controller"), the wake-up Worker starts with the first session,
 * and the design tokens and the loaded mix are read on first use.
 */
// @spec-link [[rule_audio_unlocked_by_player_click]]
// @spec-link [[rule_first_phrase_waits_for_saved_settings]]
export function createBrowserAudioTransport(options: BrowserAudioTransportOptions): AudioTransport {
  return createAudioTransport({
    openOutput: () => openWebAudioOutput(options.soundLibrary),
    createWakeTimer: () => createWorkerWakeTimer(createBrowserWakeTimerWorker()),
    readMixDesign: () => readAudioMixDesign(getComputedStyle(document.documentElement)),
    loadedMix: options.loadedMix,
  })
}

/**
 * Build the page's one sound-library loader on the real browser seams: its chunk comes from the
 * dynamic import of ./sound-library.ts, started from the browser's first idle callback (one is
 * asked for now, with `requestIdleCallback`, which Chrome runs once the page has painted and is
 * idle); a failed import or setup goes to the browser's `reportError`. Call it once per page.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[rule_chromium_only_support]]
export function createBrowserSoundLibraryLoader(): SoundLibraryLoader {
  const loader = createSoundLibraryLoader({
    importLibrary: () => import('./sound-library').then(({ soundLibrary }) => soundLibrary),
    reportFailure: (error) => reportError(error),
  })
  loadWhenIdle(loader, (callback) => {
    requestIdleCallback(() => callback())
  })
  return loader
}
