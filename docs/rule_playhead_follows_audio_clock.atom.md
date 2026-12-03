---
id: rule_playhead_follows_audio_clock
status: REVIEW
tags: [v2, release-v2.0, v2.4-check, session, audio, changes-in-v4.0]
dependents:
  - [[module_session_rolling_display]]
  - [[module_session_staff_overlays]]
  - [[module_sound_library_voices]]
  - [[service_session_controller]]
  - [[service_workspace_session_flow]]
layer: BUSINESS
version: 0.4
priority: 1
human_name: Playhead Follows the Audio Clock
parents:
  - [[req_rolling_practice_session]]
type: RULE
---

# Playhead Follows the Audio Clock

## INTENT
Keep what the player sees in step with what they hear.

## THE RULE / LOGIC
The audio clock is the one master clock for the backing, the accompaniment parts, the click, the on-screen playhead, the parts' playing lights and the matching of played notes: everything is scheduled and read against it, not against wall-clock time, so the playhead and the lights never visibly drift apart from the audio they represent. A muted backing or part does not stop this clock: muting silences the sound and never suspends the clock.

## TECHNICAL INTERFACE
Backing, parts, click, playhead, playing lights and acknowledgement timing all read one shared audio clock.

## EXPECTATION
- The on-screen playhead stays within 20 ms of the actual audio output position over a five-minute session in Chromium. This is measured in real Chromium on the reference machine, one of the real-hardware checks of the v2.0 release gate.
- Muting the backing or a part never affects timing.
