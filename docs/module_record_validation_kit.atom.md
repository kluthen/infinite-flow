---
id: module_record_validation_kit
status: DRAFT
type: MODULE
layer: ARCHITECTURE
version: 0.1
dependents: []
priority: 1
human_name: Record Validation Kit
parents:
  - [[module_library_code_boundary]]
  - [[req_on_device_storage]]
  - [[rule_presets_load_tolerantly]]
tags: [v4.1, storage, structure]
---

# Record Validation Kit

## INTENT
Give every parser of a stored or received record one shared kit for checking its shape, so the "plain object, exact keys, typed fields" check is written once, in one vocabulary, while each parser keeps exactly the result it gives today.

## THE RULE / LOGIC
One validation kit checks the shape of a value read from the device's database or received from another part of the app (the generation worker's messages, the exports' inputs, the generation request's rhythm lock and steering block, Jam's settings): that it is a plain object, that it holds exactly the keys its shape names, and that each field has its type and range. It grows from the kit the kept sessions' records already use (exact keys, non-empty arrays, an array with a hole refused, integers in a range, members of a catalogue, non-empty strings, finite numbers, booleans) and replaces the private copies of that check in the storage records, Jam's settings, the generation request's parsers, the exports' inputs and the worker's protocol.

The kit lives in the library set (src/domain/, src/generation-worker/, src/export/midi/, src/export/musicxml/), so every caller, the library's own files included, may import it: it imports only files of the library set and no package, and, if it sits under src/domain/, names no browser API.

It has two modes, because both behaviours are specified and both stay. The throwing mode refuses a value that breaks its shape with an error naming the field, for the parsers that refuse a whole record or message today. The per-field fallback mode reads each field on its own and gives the caller its fallback for a field that is missing, unknown or invalid, for the parsers that load tolerantly today, such as the saved settings and the player presets, where a damaged field takes its first-load value and the rest of the record is kept. Moving a parser onto the kit changes neither which parsers throw and which fall back, nor any parser's result, its errors' wording included where a caller or a test reads it; the record specs are the check.

Open points, for the chunk owner to settle and capture before code: the kit's folder and module name inside the library set; its vocabulary (which of kept-record-shape.ts's names, such as exactRecord, integerIn, member, nonEmptyString and KeptRecordError, carry over, and the error type each mode uses, with what each parser's callers read from it); how the fallback mode is shaped (a reader per field with its fallback, or a checker returning a field or nothing); whether one error type serves every caller or each parser keeps its own error class and message; which of the further private plain-object guards (record-envelope.ts, phrase-replay-key-decode.ts, carry-in.ts, quantized-doodle.ts, figure-levels.ts, generation-request.ts, chord-families.ts, key-and-mode-restriction.ts, preset-selection.ts) move onto the kit in this version; whether type-only exports of the kit change what the library-boundary check sees.

## TECHNICAL INTERFACE
Not built yet. One module of the library set, grown from src/storage/records/kept-record-shape.ts's checks, imported by src/storage/records/ (settings-record.ts, preset-record.ts, kept-record-shape.ts's callers, my-instrument-record-read.ts), src/jam/jam-settings.ts, src/domain/generation/request-rhythm-lock.ts and steering-block.ts, src/export/midi/midi-export-input.ts, src/export/musicxml/musicxml-export-input.ts and src/generation-worker/generation-worker-protocol.ts. Names are the chunk owner's to settle at capture.

## EXPECTATION
- No private plain-object or exact-keys guard is left in the migrated parsers.
- Every record and protocol spec passes unchanged: each parser gives the same result, throws where it threw and falls back per field where it fell back.
- The kit passes the library-boundary check: it imports only the library set and no package.
