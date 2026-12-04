---
id: module_record_validation_kit
status: STABLE
type: MODULE
layer: ARCHITECTURE
version: 0.3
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
One validation kit checks the shape of a value read from the device's database or received from another part of the app (the generation worker's messages, the exports' inputs, the generation request's parsers, Jam's settings, the presets' and figures' and chords' parsers): that it is a plain object, that it holds exactly the keys its shape names, and that each field has its type and range. It grows from the kit the kept sessions' records already use and replaces the private copies of that check in the storage records, the record envelope, Jam's settings, the generation request's parsers, the figure levels, the chord families, the presets' key-and-mode restriction and selection, the exports' inputs, the worker's protocol and the phrase replay key's decoder.

The kit is one file of the library set, under src/domain/: it imports nothing, no package, and names no browser API, so every caller, the library's own files included, may import it. A type-only import of it counts for the library-boundary check like any import and resolves inside the library set, so the boundary check sees nothing new.

Shared predicates, used by both modes, never throw: a value is an object record (non-null, not an array, any prototype); a plain record (also its prototype is the plain object's or none); a dense array (no hole); the first own enumerable key outside the allowed and optional ones, or none; the first required key the record does not own, or none; whether the record owns exactly the given keys; and the wording that describes a non-object (null, an array, or its type) in a refusal.

It has two modes, because both behaviours are specified and both stay. The throwing mode is a set of checkers bound to the caller's own failure function (exact keys, non-empty array, any array, integer in a range, one of given numbers, non-empty string, member of a catalogue, finite at least a bound, positive finite, boolean), with the wording the kept sessions' records use; each refusal is built by the caller's failure function, so the caller's own error type is thrown. The per-field fallback mode gives a plain record's fields, or none, and a reader per field that returns the field's value or nothing; the caller substitutes its fallback, for the parsers that load tolerantly, such as the saved settings and the player presets, where a damaged field takes its first-load value and the rest of the record is kept.

The kit owns no error class. Every parser keeps its own error class and its messages' wording; the kept sessions' records bind the throwing mode to their own error and keep exporting the same names. A parser whose wording differs from the throwing mode's builds its own message on the predicates.

Moving a parser onto the kit changes neither which parsers throw and which fall back, nor any parser's result, its errors' wording included; the record specs are the check. Two private guards stay where they are in this version, because the kit's missing-key predicate would change their result on some input: the carry-in's, whose missing-key test reaches the prototype chain, and the quantized doodle's, whose missing-key test reads enumerable keys only and whose plain-object refusal has two wordings.

## TECHNICAL INTERFACE
- Module: `src/domain/validation/record-shape.ts`; spec `tests/unit/domain/validation/record-shape.spec.ts`.
- Predicates: `isObjectRecord(value)`, `isPlainRecord(value)`, `isDenseArray(value)`, `unknownKeyOf(record, allowed, optional?)`, `missingKeyOf(record, required)`, `hasExactKeys(record, keys)`, `describeNonObject(value)`.
- Throwing mode: `recordChecks(fail)` returns `exactRecord`, `nonEmptyArray`, `anyArray`, `integerIn`, `oneOfNumbers`, `nonEmptyString`, `member` (with the `Catalog<T>` type), `finiteAtLeast`, `positiveFinite`, `booleanValue`; `fail(message)` builds the caller's error.
- Fallback mode: `fieldsOrEmpty(value)` gives the value when it is a plain record, else an empty record, so each field read from it gives its value or `undefined`; the caller's own per-field reader substitutes its fallback (as `src/storage/records/preset-record.ts` does).
- Error classes stay with their parsers: `KeptRecordError` (src/storage/records/kept-record-shape.ts, which binds `recordChecks` and keeps exporting the same names), `RequestRhythmLockError`, `SteeringBlockError`, `MidiExportError`, `MusicXmlExportError`, `GenerationWorkerProtocolError`, `GenerationRequestError`, `FigureLevelsError`, `ChordFamiliesError`, `KeyAndModeRestrictionError`, `PresetModelError`.
- Callers: src/storage/records/ (kept-record-shape.ts, settings-record.ts, preset-record.ts, my-instrument-record-read.ts), src/storage/record-envelope.ts, src/jam/jam-settings.ts, src/domain/generation/ (request-rhythm-lock.ts, steering-block.ts, generation-request.ts), src/domain/figures/figure-levels.ts, src/domain/chords/chord-families.ts, src/domain/presets/ (key-and-mode-restriction.ts, preset-selection.ts), src/export/midi/midi-export-input.ts, src/export/musicxml/musicxml-export-input.ts, src/generation-worker/ (generation-worker-protocol.ts, phrase-replay-key-decode.ts).
- Not migrated in this version: src/domain/generation/carry-in/carry-in.ts and src/domain/doodle/quantized-doodle.ts keep their private guards.

## EXPECTATION
- No private plain-object or exact-keys guard is left in the migrated parsers.
- Every record and protocol spec passes unchanged: each parser gives the same result, throws where it threw and falls back per field where it fell back.
- The kit passes the library-boundary check: it imports only the library set and no package.
