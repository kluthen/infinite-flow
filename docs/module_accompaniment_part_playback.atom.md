---
id: module_accompaniment_part_playback
status: DRAFT
tags: [v4, release-v4.0, session, audio, accompaniment]
dependents: []
human_name: A Phrase's Parts Queued and Sounded by Part
type: MODULE
layer: ARCHITECTURE
version: 0.4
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
Each time a phrase is queued, at each place a phrase is queued (phrase 1 of a session started with it, a fresh Jam's phrase 1 at the hand-over, and every later phrase in both modes), the session's phrase step has the phrase's parts rendered once by the arranger (module_accompaniment_arranger), on the main thread, right before it hands them to the transport, which renders nothing and queues them all: the backing's two voices, the two guides and the four accompaniment parts, every part whether it is switched on or off, so switching one on mid-session needs no new render. The backing and the guides are queued from their parts, not from their renderers' output, and one placement puts every part's notes on the audio clock. No part is queued before phrase 1.

Each look-ahead window sends the session bus only the notes of the parts switched on, in time order across the backing, the guides and the parts. The bus sounds a note by its part, through that part's mix channel, an on/off gain into a volume gain. A part switched off has its on/off gain at 0 at once, a ringing note included, and is sent no further note; a part switched on is sent from its next note planned, never a note already started. The four accompaniment parts sound on the sound library's voices only: a part's note sounds only when the library's setup for the session ended at or before the note's phrase start, and is dropped otherwise, so the parts join at the first phrase start after the library is ready and set up (module_sound_library_loading). A part whose note fails to sound, or whose sound the library says failed after taking its note (the drum kit's processor), is reported, sent nothing more and counts as failed for the rest of the session; while the library has failed, all four count as failed. A failed part counts as off at the session's end (module_session_end_parts).

The transport makes each part's notes as heard available to the interface: read at heard time, the audio clock's time less the output latency, as the playhead reads it, every note of the running session the bus sounded and not over yet, each with its part and its start and end on the audio clock; a dropped note never shows, a part switched off shows none of its notes, and nothing shows with no session running. This is the source of the parts' playing lights.

## TECHNICAL INTERFACE
The transport, src/audio/audio-transport.ts, has queuePhrase(phraseNumber, parts, tempo), parts the phrase's RenderedAccompaniment (src/domain/backing/accompaniment-part.ts) as its caller rendered it, setPartOn(part, on), setPartVolume(part, level), heardPartNotes(), a HeardPartNotes { heardAt, notes }, and failedParts(), the parts whose sound failed in the last session started, in PART_VOICES order. Its running session is in src/audio/transport-session.ts: queuePhrase(running, phraseNumber, parts, tempo) queues every part's notes, the transport importing no arranger; planWindow plans each window, sending only the channels switched on; heardPartNotes reads the notes as heard. The placement is scheduleParts(plan, phraseNumber, parts, phraseOneBeat) in src/audio/backing-track.ts, giving ScheduledPartNote values (voice, sound, velocity, at, until, phraseAt). The session bus port, src/audio/audio-ports.ts, sounds a part's note with schedulePartNote(note), which returns whether it sounded, and gives failedParts(); on Web Audio, src/audio/web-audio-part-sound.ts (createSessionPartSound, a SessionPartSound: schedulePartNote and failedParts) sounds it on the instance the session's view of the library gives (forParts(), src/audio/sound-library-ports.ts) with playPart(note, dry, wet, onFailure), and reports a failure through the view's reportFailure, a note that throws and a drum kit whose processor fails (onFailure, through openDrumKit) alike. The bus, src/audio/web-audio-session-bus.ts, ends the session on the library instance it used at Stop's fade end, the parts' drum kit with it (endSession, module_sound_library_voices). The three places a phrase is queued are src/components/workspace/workspace-session-start.ts, workspace-session-phrase-one-entry.ts and workspace-session-phrases.ts; each renders the parts inside its queuePhrase call with phrasePartsOf(phrase) (src/session/phrase-parts.ts), arrangeAccompaniment over arrangerPhraseOf(phrase) (src/session/session-accompaniment.ts) at ARRANGER_VERSION (src/domain/backing/arranger-version.ts).

## EXPECTATION
- Every queued note of every part sounds at the audio time of its position through its phrase's tempo map.
- A part switched off mid-session is silent at once; switched on, it sounds from its next note.
- No part's note sounds before phrase 1, in either mode.
- The backing's and the guides' notes are the same as before the parts.
- Each part's heard-note signal turns on and off within the playhead's tolerance of the part's sound.
