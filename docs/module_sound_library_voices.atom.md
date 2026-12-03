---
id: module_sound_library_voices
status: DRAFT
human_name: The Sound Library's Voices
type: MODULE
layer: ARCHITECTURE
priority: 1
version: 0.3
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
The sound library is the app's own code: no third-party sound package and no dependency. Its pitched voices, the backing's bass and chords and the highlighting, contrasting and responding parts, are built per note from the browser's native audio nodes (oscillators, gains and biquad filters, as a filtered, an FM or an AM voice); the drum part's kick, snare and hi-hat are synthesized in one AudioWorklet, each drum one voice that a new hit restarts. One shared, short convolution reverb, whose impulse the app generates from seeded noise, takes the sends of the voices that have one: the backing, the contrasting part and the responding part. Nothing is recorded, decoded or streamed. Every node a note creates is started at the note's start, stopped by its end and unhooked once it has ended, and a voice sounds at most its own number of notes at once, a further note taking the oldest's place after a short fade. A drum-kit node whose processor fails is unhooked and its failure reported to the code that sounded its first hit, so the drum part counts as failed (module_accompaniment_part_playback).

Each voice's sound is one data entry behind the sound-roles seam: the library voice and its options, its peak, its envelope, its polyphony, its reverb send and its mix channel; each drum's kind, peak, decay and mix channel likewise. No setting reads or changes them.

The library has no clock and no transport of its own: the app's look-ahead scheduler stays the only clock, and every note reaches the library with its exact audio start and end time. The session bus's sounding layer is the only code that knows the library: it sounds library voices beside the oscillator voices, which the click and the two guides keep. The backing sounds on library voices in a session the library was ready and set up for (module_sound_library_loading), and on its oscillator voices otherwise. A pitched part's note sounds at its voice's peak; only the drums use the note's velocity. Each reverb-fed channel's send carries its own on/off and volume gains, set with the channel's main ones. At Stop the fade cuts every library voice and the reverb's return, its tail with it; the next session restores the return. The reverb reaches the return through a gate of the library's own: at the fade's end of a session that used the library, whether the backing or a part used it, the session ends on the library, its drum kit ends and the gate shuts, reopening one impulse length (1.5 s) later, a later session's end replacing that reopening; so the tail of what a session sent is never heard in the next one, and Start is not delayed.

## TECHNICAL INTERFACE
The voices as data are in src/audio/sound-roles.ts, beside the oscillator voices' entries: LIBRARY_VOICES, a LibraryVoice (kind 'filtered', 'fm' or 'am', with peak, envelope, a LibraryEnvelope, polyphony, send and channel) for each LibraryVoiceName (bass, chords, thirds, counter-melody, fills), and LIBRARY_DRUMS, a LibraryDrum (kind 'membrane', 'noise' or 'metal', peak, decay, channel, sweep) for each LibraryDrumName (kick, snare, hi-hat). Inside the library's lazy chunk: src/audio/sound-library.ts, whose setup (createSoundLibrary) adds the worklet module, generates the reverb's impulse (generateReverbImpulse, REVERB_SECONDS 1.5) into the one convolver and resolves the voices; src/audio/native-voices.ts, createNativeVoices(context, convolver, createDrumNode), the set-up library's SoundLibraryInstance (src/audio/sound-library-ports.ts: playNote(voice, note, dry, wet), openDrumKit(destination, onFailure), playPart(note, dry, wet, onFailure), endSession(drums, at) and connectReverb(input, into), which routes the input through the convolver and the reverb gate into the return), its drum node a SoundLibraryDrumNodePort whose processorerror event unhooks it and calls onFailure; and src/audio/worklets/: drum-kit.worklet.ts, the processor, built as its own JavaScript file, over drum-kit-dsp.ts (createDrumKit), drum-kit-protocol.ts (DRUM_KIT_PROCESSOR, its options and messages) and white-noise.ts (createWhiteNoise, seeded). The sounding is src/audio/web-audio-session-bus.ts (createWebAudioSessionBus: one fade per route, SESSION_BUS_ROUTES, and a wet fade per REVERB_ROUTES route, backing, counter-melody and fills; its fade-out calls endSession(drums fade, fade end) on the instance the session used, if any), src/audio/web-audio-part-sound.ts (createSessionPartSound, the parts' notes) and src/audio/web-audio-voices.ts (the oscillator voices), over src/audio/web-audio-output.ts (createWebAudioOutput, openWebAudioOutput(soundLibrary): each channel's on/off and volume gains, their wet twins into the reverb input, the reverb's return to the speakers).

## EXPECTATION
- Every note a library voice plays starts at the audio time it was given, within one render quantum.
- The click and the two guides sound as before.
- In a session the library was not ready or not set up for, the backing sounds as before.
- Stop's fade silences every library voice and the reverb's tail, and a session started within the impulse's length of that fade's end hears none of the previous session's tail.
- A drum-kit node whose processor fails is unhooked and its failure reported once.
- No package is imported to make sound, and a session's node count does not grow with its length.
