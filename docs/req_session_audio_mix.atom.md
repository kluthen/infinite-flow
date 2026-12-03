---
id: req_session_audio_mix
status: STABLE
dependents:
  - [[module_guide_playback_layers]]
  - [[rule_click_track]]
  - [[rule_click_volume_never_silent]]
priority: 1
human_name: Session Audio Mix Controls
tags: [v2, release-v2.0, session, audio]
type: REQUIREMENT
layer: BUSINESS
version: 0.3
parents:
  - [[req_rolling_practice_session]]
---

# Session Audio Mix Controls

## INTENT
Let the player balance the backing, the click, each guide and each accompaniment part at any moment.

## THE RULE / LOGIC
The mix's controls are an on/off switch and a volume for each of the backing, the click, the melody guide, the rhythm guide and the four accompaniment parts: sixteen separate controls, each independent of the others, so every combination of the backing, the two guides and the four parts is valid, reachable at all times, at Idle, in the review and throughout a session, and shared by both modes, except that the four parts' switches are disabled while the sound library has failed to load. They are not generation settings and change nothing about what is generated. Turning the backing, a guide or a part off only silences its sound; it never affects timing.

## TECHNICAL INTERFACE
Sixteen independent audio-mix controls, an on/off switch and a volume for each of the backing, the click, the melody guide, the rhythm guide and the four accompaniment parts, stay operable at Idle, in the review and during a session, in both modes, the parts' switches aside while the sound library has failed to load.

## EXPECTATION
- Each of the sixteen controls acts independently at any moment, during a session or not, the parts' switches aside while the sound library has failed to load.
- Using them never alters timing or generated material.
