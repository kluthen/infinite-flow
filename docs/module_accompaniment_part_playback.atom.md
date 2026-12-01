---
id: module_accompaniment_part_playback
status: DRAFT
tags: [v4, release-v4.0, session, audio, accompaniment]
dependents: []
human_name: A Phrase's Parts Queued and Sounded by Part
type: MODULE
layer: ARCHITECTURE
version: 0.1
priority: 1
parents:
  - [[req_accompaniment_parts]]
  - [[rule_part_switch_takes_effect]]
  - [[rule_parts_play_from_phrase_one]]
  - [[rule_playing_light_follows_heard_sound]]
---

# A Phrase's Parts Queued and Sounded by Part

## INTENT
Queue every part of a phrase at once, sound each note through its own part's channel, and tell the interface when each part is heard.

## THE RULE / LOGIC
Each time a phrase is queued, at each place a phrase is queued (phrase 1 of a session started with it, a fresh Jam's phrase 1 at the hand-over, and every later phrase in both modes), the transport has the phrase's parts rendered once by the arranger (module_accompaniment_arranger), on the main thread at queue time, and queues them all: the backing's two voices, the two guides and the four accompaniment parts, every part whether it is switched on or off, so switching one on mid-session needs no new render. The backing and the guides are queued from their parts, no longer from their renderers' output. No part is queued before phrase 1.

Each look-ahead window sends the session bus only the notes of the parts switched on. The bus sounds a note by its part, through that part's mix channel, an on/off gain into a volume gain. A part switched off has its on/off gain at 0 at once, a ringing note included, and is sent no further note; a part switched on is sent from its next note planned, never a note already started. The four accompaniment parts sound on the sound library's voices only: until the library is ready and set up for the session (module_sound_library_loading), none of their notes is sent, and they join at the first phrase start after it is. A part whose sounds fail during the session is sent nothing more and counts as off from then (module_session_end_parts).

The transport makes each part's notes as heard available to the interface: each note's start and end on the audio clock, corrected for the output latency as the playhead is. This is the source of the parts' playing lights.

## TECHNICAL INTERFACE
The queueing and each window's plan are in src/audio/transport-session.ts; the queueing call and the parts' switches and volumes on the transport in src/audio/audio-transport.ts; the session bus's port, which sounds a note by part, in src/audio/audio-ports.ts; the placement on the audio clock in src/audio/backing-track.ts and src/audio/guide-track.ts. The three places a phrase is queued are src/components/workspace/workspace-session-start.ts, workspace-session-phrase-one-entry.ts and workspace-session-phrases.ts. Exact names, the heard-note signal's included, are worded from the built code at the wave sync.

## EXPECTATION
- Every queued note of every part sounds at the audio time of its position through its phrase's tempo map.
- A part switched off mid-session is silent at once; switched on, it sounds from its next note.
- No part's note sounds before phrase 1, in either mode.
- The backing's and the guides' notes are the same as before the parts.
- Each part's heard-note signal turns on and off within the playhead's tolerance of the part's sound.
