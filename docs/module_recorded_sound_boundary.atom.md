---
id: module_recorded_sound_boundary
status: DRAFT
type: MODULE
layer: ARCHITECTURE
priority: 1
parents:
  - [[rule_no_recorded_sound]]
human_name: The Recorded-Sound Boundary Check
version: 0.1
tags: [v4, release-v4.0, audio, sound, verification]
dependents: []
---

# The Recorded-Sound Boundary Check

## INTENT
Check on every run that the app neither plays nor ships a recorded sound, while letting it generate its own.

## THE RULE / LOGIC
The boundary check bans recorded sound, not sound the app makes itself. It fails when an authored source file, in any folder, src/audio/ included, decodes or streams recorded audio (decodeAudioData, createMediaElementSource), plays a media element (new Audio()) or fetches anything (fetch()), and when the build output holds an audio, MIDI or sample file (.wav, .mp3, .ogg, .oga, .opus, .flac, .aac, .m4a, .weba, .mid, .midi, .sf2, .sfz). A sound buffer the app fills itself (createBufferSource, new AudioBuffer()), an audio worklet and an audio effect pass it. Its messages give the rule as no recorded sound.

## TECHNICAL INTERFACE
scripts/verify-boundaries.mjs, run by npm run verify:boundaries: the source check's banned Web Audio calls beside its always-forbidden calls, and the build-output check's banned file extensions.

## EXPECTATION
- A source file that calls decodeAudioData or createMediaElementSource, or constructs new Audio(), fails the check.
- A build output holding an audio, MIDI or sample file fails the check.
- A source file that calls createBufferSource or constructs new AudioBuffer() passes it.
- The check's messages say no recorded sound.
