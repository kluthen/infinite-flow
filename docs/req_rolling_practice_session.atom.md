---
id: req_rolling_practice_session
status: REVIEW
layer: BUSINESS
version: 0.7
tags: [v2, release-v2.0, session]
parents:
  - [[req_four_measure_phrase]]
type: REQUIREMENT
priority: 1
human_name: Rolling Practice Session
dependents:
  - [[module_application_layer]]
  - [[module_library_code_boundary]]
  - [[module_notation_note_identity_overlays]]
  - [[module_session_code_boundary]]
  - [[module_session_phrase_steps]]
  - [[module_session_rolling_display]]
  - [[module_session_staff_refill]]
  - [[req_accompaniment_parts]]
  - [[req_adaptive_tempo]]
  - [[req_guide_playback]]
  - [[req_idle_pregeneration]]
  - [[req_jam]]
  - [[req_kept_sessions]]
  - [[req_last_session_review]]
  - [[req_midi_controller_input]]
  - [[req_multi_phrase_tension_arc]]
  - [[req_rhythm_lock]]
  - [[req_session_audio_mix]]
  - [[req_session_backing_track]]
  - [[req_settings_mutation_flag]]
  - [[rule_audio_unlocked_by_player_click]]
  - [[rule_controllerless_session_never_gains_controller]]
  - [[rule_count_in_always_clicks]]
  - [[rule_join_carry_in_limited]]
  - [[rule_landscape_lock_during_session]]
  - [[rule_look_ahead_deadline]]
  - [[rule_no_recorded_sound]]
  - [[rule_phrase_one_is_idle_phrase]]
  - [[rule_playhead_follows_audio_clock]]
  - [[rule_screen_wake_lock_during_session]]
  - [[rule_session_density_only_steps_down]]
  - [[rule_session_end_generates_next_phrase_one]]
  - [[rule_session_history_keeps_timeline_and_inputs]]
  - [[rule_session_layout_fixed_at_start]]
  - [[rule_session_never_pauses]]
  - [[rule_session_settings_locked]]
  - [[rule_session_start_conditions]]
  - [[rule_stale_phrase_prompt_at_start]]
  - [[rule_stop_ends_session]]
  - [[service_session_controller]]
  - [[service_session_engine]]
  - [[specification_behavioral_quality_gates]]
---

# Rolling Practice Session

## INTENT
Let the player practise through a continuous session in which the app keeps generating and showing one phrase after another without being asked again.

## THE RULE / LOGIC
- A session is an ordered sequence of four-measure 4/4 phrases. The four-measure phrase stays the unit of generation, and the generated timeline is never widened to span several phrases. Every phrase of a session is a complete phrase that obeys every rule a single phrase obeys, with one exception: a phrase generated with carry-in (the small handoff from the phrase before it) may end owing a leap recovery or a tense note's resolution, for the next phrase to settle.
- A session starts from Idle (the phrase workspace outside any session and outside the review), then runs at the chosen tempo, the app looking one phrase ahead so the next phrase is ready before it is needed, until the session ends.
- A session may be a Jam, started in Jam mode (req_jam): begun with a doodle the player plays after the count-in, from which its phrase 1 is written, or on the doodle Jam mode keeps, from the phrase 1 written from it at Idle. From phrase 1 on, a Jam runs as any session does.
- During a session the app plays a simple backing track under the phrases, can read one MIDI controller to quietly acknowledge the notes the player gets right, and never asks the player to request the next phrase.
- When a session that sounded at least one phrase ends, the review of that session opens, and a fresh phrase is generated for the next session to start on. From the review the player can export the session; to start again, the player leaves the review and starts from Idle.
- A session exists only in the browser, for one local player. A session still running when the page closes or reloads, or when the player leaves it for another address, which counts as closing it, is not saved: it is lost on a close or reload, and when the browser later brings the page back alive from its back-forward cache, its review stays in memory only and says it is not saved. A page brought back alive saves the sessions played after its return. From v3.0, a session that ended with its review is kept on the device, as the most recent session or a pinned one, and its review can be opened again after a reload; one whose save failed, or that ended while saving was off, stays in memory only and is lost on reload.

## TECHNICAL INTERFACE
Idle offers a way to start a session (a Start click, or the starting note on a connected MIDI controller); the review does not. While a session runs, the player sees the rolling staff, the transport (Stop) and the audio mix. When it ends, the review of that session opens.

## EXPECTATION
- Once started, a session shows phrase after phrase with no request from the player until it ends.
- Every phrase a session shows is a complete four-measure 4/4 phrase that obeys every single-phrase rule, except that a phrase generated with carry-in may end owing a leap recovery or a tense note's resolution.
- When a session that sounded at least one phrase ends, its review opens; the next session starts from Idle once the player has left the review.
- A session cut short by closing, reloading or leaving the page is never saved, even when the page is brought back; a session played after the page is brought back is saved; a saved session opens again in its review after a reload.
- A Jam, begun with a doodle or on the kept doodle, runs from its phrase 1 on as any session does.
