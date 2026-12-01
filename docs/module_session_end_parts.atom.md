---
id: module_session_end_parts
status: DRAFT
human_name: The Parts a Session Ends With
layer: ARCHITECTURE
priority: 1
parents:
  - [[rule_accompaniment_export_parts]]
  - [[rule_earlier_kept_sessions_export_backing_only]]
  - [[rule_kept_session_content]]
  - [[rule_parts_unavailable_without_sound_library]]
type: MODULE
version: 0.1
tags: [v4, release-v4.0, session, storage, export, accompaniment]
dependents: []
---

# The Parts a Session Ends With

## INTENT
Keep, with each session, which accompaniment parts the player heard at its end, so its review and its exports can render them again.

## THE RULE / LOGIC
At a session's end that opens a review, the session's save is handed the parts on at that moment, read from the mix's four part switches as the session ends, beside the version of the rules its accompaniment is rendered by, the arranger's version (1). A part that could not sound counts as off: while the sound library has failed, and from a failure of its sounds during the session (module_accompaniment_part_playback), a part is handed to the save as off whatever its switch says, so a review never names, and an export never writes, a part the player did not hear. This never rewrites the player's saved switch.

Nothing rendered is kept: an export renders the parts again from each phrase's timeline, harmony and seed. A session kept before the parts existed holds no such record and is read as every part off, its accompaniment the backing only.

## TECHNICAL INTERFACE
The parts on are read as the session ends in src/components/workspace/workspace-session-ends.ts and handed to the save through src/components/workspace/workspace-session-save.ts and src/session/session-history.ts. The kept record's and codec's new fields (src/storage/records/kept-session-record.ts, kept-session-body.ts, kept-session-body-read.ts) are worded from the built code at the wave sync, in entity_kept_session_record and module_kept_session_codec. The generated-notes MIDI export reads them through src/export/generated-notes-file.ts.

## EXPECTATION
- A session that ends with parts on is kept with exactly those parts on, and the arranger's version.
- A part unavailable at the session's end, or whose sounds failed during it, is kept off, and the player's saved switch is unchanged.
- A session kept before the parts existed loads unchanged and is read as every part off.
- A kept session holds no rendered note of the backing or the parts.
