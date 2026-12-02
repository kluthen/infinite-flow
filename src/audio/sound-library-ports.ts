/**
 * The seam between the app and the sound library, types only: the audio context the library is
 * set up on, the library's lazy chunk as the loader receives it, the library once set up on a
 * context, and one session's view of it. Nothing here is code, so importing these types from the
 * first load brings none of the library into it; the library itself is ./sound-library.ts,
 * reached only through a dynamic `import()`.
 */

import type { WebAudioContextPort } from './web-audio-output'

/** An audio buffer as the library fills it: one channel's samples, written in place. */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryBufferPort {
  readonly length: number
  readonly numberOfChannels: number
  getChannelData(channel: number): Float32Array
}

/**
 * The part of the app's one audio context the library's setup uses, on top of what the output
 * uses: its sample rate, its worklet registry (to add the library's worklet module once) and the
 * creation of a buffer the library fills itself. The browser's real context fits it without a
 * cast; the library never creates a context of its own.
 */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryContextPort extends WebAudioContextPort {
  readonly sampleRate: number
  readonly audioWorklet: { addModule(moduleUrl: string): Promise<void> }
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): SoundLibraryBufferPort
}

/**
 * The library set up on one audio context. In this form it only names the context it was set up
 * on; the library's voices are added to it as they are built.
 */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryInstance {
  readonly context: SoundLibraryContextPort
}

/**
 * The library's lazy chunk, as its dynamic import gives it: `setUp` sets the library up on
 * `context` (its worklet module added, its generated buffers made) and resolves the instance, or
 * rejects when the setup fails.
 */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibraryModule {
  setUp(context: SoundLibraryContextPort): Promise<SoundLibraryInstance>
}

/**
 * One session's view of the library, taken at session start. `atPhraseOne()` is called when the
 * session schedules its first backing note; its first call latches the answer for the whole
 * session: the instance when the library was ready at session start and its setup on the
 * session's context had ended by then, `undefined` otherwise (the session then plays as one
 * started while the library was loading). Every later call returns the latched answer.
 */
// @spec-link [[module_sound_library_loading]]
// @spec-link [[rule_session_start_never_waits_for_sound_library]]
export interface SessionSoundLibrary {
  atPhraseOne(): SoundLibraryInstance | undefined
}

/** What opens a session's view of the library on the app's one audio context, at session start. */
// @spec-link [[module_sound_library_loading]]
export interface SoundLibrarySessions {
  openSession(context: SoundLibraryContextPort): SessionSoundLibrary
}
