---
id: module_sound_library_voices
status: DRAFT
human_name: The Sound Library's Voices
type: MODULE
layer: ARCHITECTURE
priority: 1
version: 0.1
tags: [v4, release-v4.0, session, audio, sound]
parents:
  - [[req_accompaniment_parts]]
  - [[req_session_backing_track]]
  - [[rule_no_recorded_sound]]
  - [[rule_playhead_follows_audio_clock]]
  - [[rule_stop_ends_session]]
  - [[rule_voice_sounds_not_chosen]]
  - [[rule_voices_keep_lead_clear]]
dependents: []
---

# The Sound Library's Voices

## INTENT
Sound every voice of the sound library from the browser's own audio nodes and one small worklet, on the app's one clock, each voice's sound kept as data.

## THE RULE / LOGIC
The sound library is the app's own code: no third-party sound package and no dependency. Its pitched voices, the backing's bass and chords and the highlighting, contrasting and responding parts, are built from the browser's native audio nodes; the drum part's kick, snare and hi-hat, and any noise a voice needs, are synthesized in one AudioWorklet; one shared, short convolution reverb, whose impulse the app generates, takes the sends of the voices that have one. Nothing is recorded, decoded or streamed.

Each voice's sound is one data entry behind the sound-roles seam: the library voice and its options, its effect sends and its mix channel. No setting reads or changes it.

The library has no clock and no transport of its own: the app's look-ahead scheduler stays the only clock, and every note reaches the library with its exact audio start and end time. The session bus's sounding layer is the only code that knows the library: it sounds library voices beside the oscillator voices, which the click and the two guides keep. The backing sounds on library voices in a session the library was ready and set up for (module_sound_library_loading), and on its oscillator voices otherwise. At Stop the fade cuts every library voice, and the reverb's tail, with the rest.

## TECHNICAL INTERFACE
The library voices' data entries are in src/audio/sound-roles.ts, beside the oscillator voices' entries. The native voices' module and the worklet (src/audio/worklets/) sit under src/audio/, inside the library's lazy chunk, the worklet as its own JavaScript file. The sounding is src/audio/web-audio-session-bus.ts and src/audio/web-audio-voices.ts, over src/audio/web-audio-output.ts. Exact names are worded from the built code at the wave sync.

## EXPECTATION
- Every note a library voice plays starts at the audio time it was given, within one render quantum.
- The click and the two guides sound as before.
- In a session the library was not ready or not set up for, the backing sounds as before.
- Stop's fade silences every library voice and the reverb's tail.
- No package is imported to make sound.
