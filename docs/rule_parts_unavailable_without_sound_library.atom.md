---
id: rule_parts_unavailable_without_sound_library
status: DRAFT
type: RULE
priority: 1
human_name: The Parts Are Unavailable When the Sound Library Fails
parents:
  - [[req_accompaniment_parts]]
dependents:
  - [[module_session_end_parts]]
  - [[module_sound_library_loading]]
layer: BUSINESS
version: 0.2
tags: [v4, release-v4.0, session, audio, accompaniment]
---

# The Parts Are Unavailable When the Sound Library Fails

## INTENT
Tell the player plainly when the parts cannot play, without breaking anything else.

## THE RULE / LOGIC
When the sound library fails to load, or its setup fails, the parts are unavailable until the page is reloaded: at Idle the four parts' switches are disabled, with a short reason, and the backing keeps its fallback sound, made from the browser's oscillators. While the parts are unavailable, every part counts as off, whatever its switch says: sessions run as they would with every part off.

## TECHNICAL INTERFACE
The four parts' switches are disabled, with a short reason, while the sound library has failed to load or to set up.

## EXPECTATION
- After the library fails to load, or its setup fails, no part can be switched on and none sounds until a reload.
- While the parts are unavailable, a session counts every part off, the parts it is kept with included.
- The backing, the click and the guides still play.
