---
id: rule_session_start_never_waits_for_sound_library
status: REVIEW
priority: 1
human_name: Starting a Session Never Waits for the Sound Library
tags: [v4, release-v4.0, session, audio, accompaniment]
parents:
  - [[req_accompaniment_parts]]
dependents:
  - [[module_sound_library_loading]]
type: RULE
layer: BUSINESS
version: 0.3
---

# Starting a Session Never Waits for the Sound Library

## INTENT
Keep Start instant, whatever the state of the sound library.

## THE RULE / LOGIC
A session starts at once whether or not the sound library has finished loading. The library is ready at Start when it has loaded; its setup for the session runs as the session starts, without delaying the count-in, and ends before phrase 1. When the library is ready at Start and its setup has ended when phrase 1 starts, the session uses it. When it is still loading at Start, or its setup has not ended when phrase 1 starts, the backing plays its fallback sound, made from the browser's oscillators, for the whole session, and the parts switched on join at the first phrase start after the library is ready. While the library is still loading, the mix shows nothing about it, and the part switches work as usual.

## TECHNICAL INTERFACE
Start never waits on the sound library.

## EXPECTATION
- Start takes as long with the library loading as with it ready.
- A session started before the library is ready keeps the backing's fallback sound to its end.
- A session whose library setup has not ended when phrase 1 starts plays as one started while the library was loading.
- Parts switched on in such a session sound from the first phrase start after the library is ready.
