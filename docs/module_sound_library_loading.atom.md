---
id: module_sound_library_loading
status: DRAFT
human_name: The Sound Library Loaded Lazily and Set Up at Start
type: MODULE
layer: ARCHITECTURE
version: 0.1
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
The sound library is a lazy chunk, never part of the first load. It is fetched once the page is idle after its first paint, and the service worker keeps it, with the library's worklet file, for offline use. The loader holds the library's state: loading until its chunk has loaded, then ready; failed when the fetch or the setup fails, and failed stays failed until the page is reloaded.

Start stays synchronous and never waits on the loader. The app's one audio context is created in the Start (or Connect controller) click, as before; the library is built on that context and creates none of its own. The library is ready at Start when its chunk has loaded. Its setup on the session's audio context, the worklet module added and the shared reverb's impulse generated, can only run once the click has made the context, so it runs as the session starts, without delaying the count-in, and must end before phrase 1. A setup that has not ended when phrase 1 starts leaves the session as one started while the library was loading. A setup that fails counts as a failed load.

A session started while the library is loading, or left so by its setup, plays the backing on its oscillator voices for the whole session; the parts switched on join at the first phrase start after the library is ready and set up on the session's context. Once the library has failed, the parts are unavailable until a reload, and the backing keeps its oscillator voices.

## TECHNICAL INTERFACE
The loader is src/audio/sound-library-loader.ts: the idle fetch of the library's chunk through a dynamic import, the library's state (ready, loading, failed) and its setup on a given audio context. The library's worklet is a JavaScript file served from the app's own origin, from src/audio/worklets/, precached by the service worker with the app's other JavaScript files (vite.config.ts changes only if the precache needs it). The security policy is unchanged: the worklet loads from 'self'. The library's chunk and its worklet file are held to verify:boundaries' default budget for a JavaScript chunk (100 KiB minified), with no named budget of their own; the start-up budget is unchanged, since no library code is in the first load. Exact names are worded from the built code at the wave sync.

## EXPECTATION
- The library's code is absent from the first load.
- Exactly one audio context exists in a session, the app's.
- A Start while the library is loading starts at once, with the backing on its oscillator voices.
- A failed load, or a failed setup, leaves the library failed and the parts unavailable until a reload.
- A setup not ended when phrase 1 starts leaves the session as one started while the library was loading.
- The library's chunk and its worklet file each stay within the default chunk budget, and the security policy is unchanged.
