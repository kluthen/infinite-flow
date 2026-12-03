---
id: module_recorded_sound_boundary
status: DRAFT
type: MODULE
layer: ARCHITECTURE
priority: 1
parents:
  - [[rule_no_recorded_sound]]
human_name: The Recorded-Sound Boundary Check
version: 0.2
tags: [v4, release-v4.0, audio, sound, verification]
dependents: []
---

# The Recorded-Sound Boundary Check

## INTENT
Check on every run that the app neither plays nor ships a recorded sound, while letting it generate its own.

## THE RULE / LOGIC
The boundary check bans recorded sound, not sound the app makes itself. It fails when an authored source file, in any folder, src/audio/ included, decodes or streams recorded audio (decodeAudioData, createMediaElementSource), plays a media element (new Audio()) or fetches anything (fetch()), and when the build output holds an audio, MIDI or sample file (.wav, .mp3, .ogg, .oga, .opus, .flac, .aac, .m4a, .weba, .mid, .midi, .sf2, .sfz). A sound buffer the app fills itself (createBufferSource, new AudioBuffer()), an audio worklet and an audio effect pass it. Its messages give the rule as no recorded sound.

## TECHNICAL INTERFACE
scripts/verify-boundaries.mjs, run by npm run verify:boundaries: sourceBoundaryViolations(relativePath, contents) checks each authored source file against recordedSoundApis (decodeAudioData, createMediaElementSource, new Audio()) beside the always-forbidden calls (fetch() and new Audio() among them), with the message "recorded-sound boundary: recorded audio decoded, streamed or played (no recorded sound)"; buildOutputBoundaryViolations(relativePath), over every file scanBuildOutputBoundaries(outputRoot) finds, checks the build output against audioAssetExtensions, with the message "recorded-sound boundary: audio, MIDI or sample file found in the build output (no recorded sound)".

## EXPECTATION
- A source file that calls decodeAudioData or createMediaElementSource, or constructs new Audio(), fails the check.
- A build output holding an audio, MIDI or sample file fails the check.
- A source file that calls createBufferSource or constructs new AudioBuffer() passes it.
- The check's messages say no recorded sound.
