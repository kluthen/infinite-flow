---
id: rule_voice_sounds_not_chosen
status: DRAFT
human_name: No Setting Chooses a Voice's Sound
tags: [v4, release-v4.0, session, audio, sound]
dependents:
  - [[module_sound_library_voices]]
type: RULE
layer: BUSINESS
version: 0.1
priority: 1
parents:
  - [[req_accompaniment_parts]]
---

# No Setting Chooses a Voice's Sound

## INTENT
Keep the choice of instrument and sound out of the app for now, while keeping the door open.

## THE RULE / LOGIC
Every system voice, the backing's bass and chords, the click, the two guides and each part, has one sound the app chooses. No setting shows or chooses an instrument or a sound for any of them.

## TECHNICAL INTERFACE
No control lists or chooses an instrument or a sound.

## EXPECTATION
- No setting shows or changes the sound of any system voice.
