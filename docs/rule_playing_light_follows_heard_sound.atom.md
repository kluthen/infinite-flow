---
id: rule_playing_light_follows_heard_sound
status: REVIEW
type: RULE
human_name: A Playing Light Follows the Sound as Heard
tags: [v4, release-v4.0, session, audio, accompaniment, playing-lights]
parents:
  - [[req_part_playing_lights]]
dependents:
  - [[module_accompaniment_part_playback]]
layer: BUSINESS
version: 0.2
priority: 1
---

# A Playing Light Follows the Sound as Heard

## INTENT
Light the part at the moment the player hears it.

## THE RULE / LOGIC
A part's light is lit while the part has a note sounding as heard: timed on the audio clock and corrected for the output latency, the way the playhead is.

## TECHNICAL INTERFACE
Once each animation frame while a session runs, the light reads the part's notes as heard: on the audio clock, less the output latency, as the playhead reads them.

## EXPECTATION
- A part's light turns on and off within the playhead's tolerance of the part's sound.
