---
id: rule_stop_ends_session
status: REVIEW
version: 0.4
priority: 1
tags: [v2, release-v2.0, session, session-end, changes-in-v4.0]
type: RULE
layer: BUSINESS
human_name: Stop Ends the Session
parents:
  - [[req_rolling_practice_session]]
dependents:
  - [[module_sound_library_voices]]
  - [[rule_count_in_ending_returns_to_idle]]
  - [[rule_hidden_tab_ends_session]]
  - [[rule_session_ends_on_portrait_view]]
  - [[rule_session_ends_when_staff_too_small]]
  - [[rule_silence_timeout_ends_session]]
  - [[service_session_end]]
  - [[service_session_engine]]
  - [[service_workspace_session_flow]]
---

# Stop Ends the Session

## INTENT
Define how a session ends, so that every other ending can behave exactly like it.

## THE RULE / LOGIC
Stop ends the session: the backing, the click, the guides and the accompaniment parts, notes still ringing included, and the reverb's tail fade out over about 100 ms, and the review of that session opens; if the session ends during the count-in, or a Jam ends before its phrase 1 sounds, the app goes back to Idle instead, with no review. Stop stays reachable throughout a session, count-in included, and in a Jam from its count-in until phrase 1 sounds (the capture, the generation measure, an extended wait and the read-in measure). A hidden browser tab, and a staff that can no longer be shown, end a session exactly like Stop.

## TECHNICAL INTERFACE
The session view always offers Stop.

## EXPECTATION
- Stop, at any point after phrase 1 has started sounding, fades the backing, the click, the guides and the accompaniment parts, notes still ringing included, and the reverb's tail out over about 100 ms and opens the review of that session.
- Stop during the count-in, or in a Jam before its phrase 1 sounds, returns to Idle with no review.
