---
id: module_sound_library_loading
status: DRAFT
human_name: The Sound Library Loaded Lazily and Set Up at Start
type: MODULE
layer: ARCHITECTURE
version: 0.3
priority: 1
tags: [v4, release-v4.0, session, audio, sound]
dependents: []
parents:
  - [[rule_audio_unlocked_by_player_click]]
  - [[rule_parts_unavailable_without_sound_library]]
  - [[rule_session_start_never_waits_for_sound_library]]
---

# The Sound Library Loaded Lazily and Set Up at Start

## INTENT
Load the sound library without touching the first load or the synchronous Start, and know at every moment whether it can sound.

## THE RULE / LOGIC
The sound library is a lazy chunk, never part of the first load. It is fetched once the page is idle after its first paint, and the service worker keeps it, with the library's worklet file, for offline use. The loader holds the library's state: loading until its chunk has loaded, then ready; failed when the fetch or the setup fails, and failed stays failed until the page is reloaded. Every failure is reported, never silent.

Start stays synchronous and never waits on the loader. The app's one audio context is created in the Start (or Connect controller) click, as before; the library is built on that context and creates none of its own. The library is ready at Start when its chunk has loaded. Its setup on the session's audio context, the worklet module added and the shared reverb's impulse generated, can only run once the click has made the context, so it starts as the session starts, at most once per context, is never awaited, and must end before phrase 1. A setup that has not ended when phrase 1 starts leaves the session as one started while the library was loading. A setup that fails counts as a failed load.

Each session opens its own view of the library at its start. The backing's answer is fixed once, at the session's first scheduled backing note, phrase 1's: the library when it was ready at Start and its setup had ended by then, the oscillator voices otherwise, for the whole session. The parts ask anew at each note: a ready library's first ask starts its setup on the context if none was started, and the parts switched on join at the first phrase start after the library is ready and set up on the session's context. Once the library has failed, the parts are unavailable until a reload, and the backing keeps its oscillator voices.

## TECHNICAL INTERFACE
src/audio/sound-library-loader.ts: createSoundLibraryLoader({ importLibrary, reportFailure }) builds the page's one SoundLibraryLoader, with state() (a SoundLibraryState: 'loading', 'ready' or 'failed'), onStateChange(listener), load(), which starts the chunk's import once, and openSession(context); loadWhenIdle(loader, whenIdle) starts the load once the page is idle. SoundLibraryStatus, the loader's state() and onStateChange(listener) alone, is the read-only port the screen reads: nothing that holds it loads the library or opens a session on it. createWorkspaceSession (src/components/workspace/create-workspace-session.ts) builds the page's one loader once, gives it to the audio transport, and passes it as that port through WorkspaceSessionDependencies.soundLibrary and WorkspaceSession.soundLibrary to the audio mix (src/components/workspace/MixControls.vue), which shows the parts unavailable from it. createBrowserSoundLibraryLoader() in src/audio/browser-audio-transport.ts builds it on the browser's seams: the dynamic import of src/audio/sound-library.ts from the browser's first idle callback (requestIdleCallback), a failure reported through reportError; the audio output opens on it (openWebAudioOutput(soundLibrary), src/audio/web-audio-output.ts). The ports are in src/audio/sound-library-ports.ts: SoundLibraryModule, whose setUp(context) adds the worklet module, generates the reverb's impulse and resolves a SoundLibraryInstance, or rejects; SoundLibrarySessions.openSession(context) gives a session's SessionSoundLibrary, with atPhraseOne(), whose first call, at the session's first scheduled backing note, latches the instance for the whole session or undefined, forParts(), a SoundLibraryForParts answered anew at each call ('failed', undefined while the library loads or its setup on the context has not ended, or the instance with since, the audio time its setup ended), and reportFailure(error). The lazy chunk's entry is src/audio/sound-library.ts (soundLibrary, built by createSoundLibrary(workletUrl, createDrumNode)), never imported statically. Its worklet, src/audio/worklets/drum-kit.worklet.ts, is emitted as its own JavaScript file, loaded from the app's own origin and precached by the service worker with the app's other JavaScript files; vite.config.ts is unchanged. The security policy is unchanged: the worklet loads from 'self'. The library's chunk and its worklet file are held to verify:boundaries' default budget for a JavaScript chunk (100 KiB minified), with no named budget of their own; the start-up budget is unchanged, since no library code is in the first load.

## EXPECTATION
- The library's code is absent from the first load.
- Exactly one audio context exists in a session, the app's, and the worklet module is added to it once.
- A Start while the library is loading starts at once, with the backing on its oscillator voices.
- A failed load, or a failed setup, leaves the library failed and the parts unavailable until a reload, and is reported.
- A setup not ended when phrase 1 starts leaves the session as one started while the library was loading.
- The library's chunk and its worklet file each stay within the default chunk budget, and the security policy is unchanged.
