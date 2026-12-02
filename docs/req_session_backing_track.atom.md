---
id: req_session_backing_track
status: STABLE
layer: BUSINESS
human_name: Session Backing Track
parents:
  - [[req_rolling_practice_session]]
type: REQUIREMENT
version: 0.4
priority: 1
tags: [v2, release-v2.0, session, audio]
dependents:
  - [[entity_accompaniment_part]]
  - [[module_guide_playback_layers]]
  - [[module_session_phrase_steps]]
  - [[module_session_transport_tempo_map]]
  - [[module_sound_library_voices]]
---

# Session Backing Track

## INTENT
Give the player a simple harmonic bed that follows each session phrase's own harmony.

## THE RULE / LOGIC
- During a session the app plays a backing of a bass line and block chords that follow the phrase's own generated harmony, in pitch and on the beat.
- The backing is a pure, deterministic rendering of that harmony, not a generated voice with its own seed: the bass plays the chord's root, in MIDI 36 to 47 (C2 to B2), at each harmony event and on every beat 1, with the fifth, kept in the same band, on beats 3 and 4 of a measure held under one chord; the chords play every note of the chord the phrase uses, three for a triad and four for a seventh chord, in the highest close position (the chord's notes packed inside one octave) whose top note is at or below E4, attacked at each chord change and on each downbeat, never on beat 3.
- It is synthesized in the app itself, with no recorded sound: the bass and the chords play on the software-synthesized voices of the app's sound library, which is part of the app and kept for offline use, and on the app's own oscillator voices for a session started before the library was ready, or after it failed to load. It stays usable offline and carries no licensing entanglement.
- It plays only while a session is running, and keeps playing through the player's silences.

## TECHNICAL INTERFACE
The backing sounds during a session under the backing on/off and backing volume controls.

## EXPECTATION
- The backing stays in pitch with, and on the beat of, each phrase's harmony.
- The block chords hold every note of the phrase's chord, three for a triad and four for a seventh chord, in the highest close position whose top note is at or below E4.
- The same harmony always renders the same backing.
- Nothing of the backing plays outside a session, and it requires no additional audio assets.
