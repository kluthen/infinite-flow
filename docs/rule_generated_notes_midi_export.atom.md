---
id: rule_generated_notes_midi_export
status: REVIEW
human_name: Generated Notes MIDI Export
parents:
  - [[req_session_export]]
dependents:
  - [[module_review_export_pipeline]]
layer: BUSINESS
priority: 1
tags: [v2, release-v2.0, v2.4-check, export, changes-in-v4.0]
type: RULE
version: 0.7
---

# Generated Notes MIDI Export

## INTENT
Export the session's generated notes as MIDI that lines up with the tempo actually played.

## THE RULE / LOGIC
The generated-notes MIDI export (Standard MIDI File, type 1) holds the generated line at concert pitch on its own track, a full tempo map, one marker per phrase, and an optional accompaniment, off by default: the backing track and, beside it, one track for each accompaniment part that was on at the session's end (rule_accompaniment_export_parts). The backing track holds the backing's own notes, so each block chord holds every note of the phrase's chord, four for a seventh chord. From v3.2, a Jam's file opens with the quantized doodle, at concert pitch on the generated line's track, as its own section marked by a marker Doodle at time zero, at the doodle's capture tempo and as many measures as the doodle, with no backing or part under it; the first exported phrase starts at the next barline. It never holds played notes, a raw doodle note included.

## TECHNICAL INTERFACE
The generated-notes export in MIDI format produces one type 1 Standard MIDI File, with an option to include the accompaniment: the backing track and the tracks of the parts on at the session's end.

## EXPECTATION
- The MIDI file carries the correct tempo map and one marker per phrase, as automated tests check.
- Opening the file in a real MIDI tool, and finding the correct tempo map there, is a hand check that follows the v2.0 tag, validated later as a v2.0.x hand check; it does not block the tag.
- A Jam's file opens with the Doodle marker and the quantized doodle at time zero, at its capture tempo, with no backing or part under it, and the first exported phrase's marker at the next barline.
- The accompaniment, the backing track and the part tracks, is present only when the player opts in; played notes, raw doodle notes included, are never present.
- When included, the backing track holds the backing's block chords as the session plays them, four notes for a seventh chord.
