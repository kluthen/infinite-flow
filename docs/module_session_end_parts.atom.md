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
version: 0.2
tags: [v4, release-v4.0, session, storage, export, accompaniment]
dependents: []
---

# The Parts a Session Ends With

## INTENT
Keep, with each session, which accompaniment parts the player heard at its end, so its review and its exports can render them again.

## THE RULE / LOGIC
At every session's end, before the end closes the session's history, the history records the parts on at that moment, read from the mix's four part switches in the arranger's part order (thirds, counter-melody, fills, drums), beside the version of the rules its accompaniment is rendered by, the arranger's version (1). The history takes it once, refusing another version or a list that is not distinct parts in that order. A part that could not sound counts as off: while the sound library has failed, and from a failure of its sounds during the session (module_accompaniment_part_playback), a part is recorded as off whatever its switch says, so a review never names, and an export never writes, a part the player did not hear. This never rewrites the player's saved switch.

The session's save reads the parts from the history, so its own shape does not change; the kept body holds them (entity_kept_session_record, module_kept_session_codec), and the review and the exports read them from the history or the decoded kept session alike. Nothing rendered is kept: an export renders the parts again from each phrase's timeline, harmony, register window, scale and seed. A session kept before the parts existed holds no such record and is read as every part off, its accompaniment the backing only.

## TECHNICAL INTERFACE
accompanimentAtEnd(mix, failed) in src/components/workspace/session-end-parts.ts gives the SessionAccompaniment { arrangerVersion, partsOn } from the mix's switches less the failed parts; src/components/workspace/workspace-session-ends.ts records it at the session's end with session.history.recordAccompaniment(accompanimentAtEnd(audio.mix(), audio.failedParts())), before the engine gets end. The shape, isPartsOnList and arrangerPhraseOf are in src/session/session-accompaniment.ts; the history (src/session/session-history.ts) holds it through recordAccompaniment, which throws a SessionHistoryError on a second call or an invalid value, and accompaniment(), null until recorded; each history record keeps its request's register and registerWindow, which place the parts. The save, saveEndedSession(...) in src/components/workspace/workspace-session-save.ts, is unchanged: encodeKeptSession reads history.accompaniment() into the body's accompaniment (src/storage/records/kept-session-body.ts, kept-session-body-read.ts, kept-session-record.ts). The export reads it through ExportableHistory.accompaniment() (src/export/export-file.ts) and accompanimentForExport (src/export/generated-notes-file.ts).

## EXPECTATION
- A session that ends with parts on is kept with exactly those parts on, in part order, and the arranger's version.
- A part unavailable at the session's end, or whose sounds failed during it, is kept off, and the player's saved switch is unchanged.
- A session kept before the parts existed loads unchanged and is read as every part off.
- A kept session holds no rendered note of the backing or the parts.
