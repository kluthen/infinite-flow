---
id: rule_parts_unavailable_without_sound_library
status: REVIEW
type: RULE
priority: 1
human_name: The Parts Are Unavailable When the Sound Library Fails
parents:
  - [[req_accompaniment_parts]]
dependents:
  - [[module_session_end_parts]]
  - [[module_sound_library_loading]]
layer: BUSINESS
version: 0.3
tags: [v4, release-v4.0, session, audio, accompaniment]
---

# The Parts Are Unavailable When the Sound Library Fails

## INTENT
Tell the player plainly when the parts cannot play, without breaking anything else.

## THE RULE / LOGIC
When the sound library fails to load, or its setup fails, the parts are unavailable until the page is reloaded. Outside a session, at Idle and in the review, the four parts' switches are then disabled and read off, with a short reason, and the backing keeps its fallback sound, made from the browser's oscillators. A failure during a session changes nothing on screen until that session ends. Showing the parts unavailable is display only: it never changes the player's part choices, in the mix or saved. While the parts are unavailable, every part counts as off, whatever its switch says: sessions run as they would with every part off.

## TECHNICAL INTERFACE
The four parts' switches are disabled, read off and described by a short reason while the sound library has failed to load or to set up; what they show changes only outside a session.

## EXPECTATION
- After the library fails to load, or its setup fails, no part can be switched on and none sounds until a reload.
- A failure during a session shows on the switches only once that session ends.
- Showing the parts unavailable never changes or saves the player's part choices.
- While the parts are unavailable, a session counts every part off, the parts it is kept with included.
- The backing, the click and the guides still play.
