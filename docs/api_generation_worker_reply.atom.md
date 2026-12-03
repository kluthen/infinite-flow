---
id: api_generation_worker_reply
status: REVIEW
parents:
  - [[entity_generation_diagnostics]]
  - [[module_generation_worker_protocol]]
  - [[module_session_rhythm_lock]]
dependents: []
type: API
layer: ARCHITECTURE
version: 0.3
priority: 1
human_name: Generation Worker Reply Shape
tags: generation
---

# Generation Worker Reply Shape

## INTENT
Keep the generation worker's reply to what the page and the replay report read, so the long candidate identity strings no longer cross the worker boundary.

## THE RULE / LOGIC
A successful generate reply carries none of the long candidate identity strings that the domain keeps inside the worker: not the rhythm candidate's identity nor the tension binding's identity in the provenance, and none of the harmony, rhythm or binding identities in any window's diagnostics. The reply adds no field in their place: the candidate indices already travel beside them (the harmony and rhythm candidate indices and the binding index, in the provenance and in each window's diagnostics) and are the reference to each candidate. A hash is not used, because it cannot be turned back into an identity.

The harmony candidate's identity in the provenance still travels, because the page keeps the harmony provenance as it is: kept sessions store it and require it, and notation reads it. Everything else the page reads also travels unchanged: the phrase and its result, the retained request, the written bars of the selected rhythm, from which the rhythm lock takes its locked bars, the rhythm lock's outcome and the rhythm change record.

The trim happens at the worker boundary only. Inside the worker the domain's provenance and diagnostics keep every identity, and validation, ranking and window search are unchanged; the reply is shaped from the full outcome only where the worker posts its result. The page validates and freezes the reply in its new shape and refuses a reply in the old one, that is one carrying an identity for the rhythm candidate or the tension binding in the provenance, or any identity in a window's diagnostics. Page code, and the domain helpers the page calls, accept the reply's outcome shape, which a full domain outcome also satisfies.

The replay report reads the full outcome before the wire, so its provenance, diagnostics and raw outcome print exactly as before and no identity is re-derived. Dropping the identities changes no phrase, seed, replay key or kept session.

## TECHNICAL INTERFACE
- `src/generation-worker/generation-worker-protocol.ts`: type `GenerationWorkerReply` (the reply shape) and pure function `toGenerationWorkerReply(response)`, which drops `provenance.rhythm.identity`, `provenance.tensionBinding.identity` and every window's `harmonyIdentity`, `rhythmIdentity` and `bindingIdentity`; `parseGenerationWorkerResponse` returns a `GenerationWorkerReply` and refuses the old shape.
- `src/generation-worker/generation.worker.ts`: the worker entry posts `toGenerationWorkerReply` of the runtime's response.
- `src/domain/generation/orchestration/orchestration-types.ts`: `GenerationProvenance` and `GenerationDiagnostics` keep their identities; derived type `GenerationReplyOutcome` is the outcome with those identity fields omitted, accepted by page modules and by the carry-in derivation and notation input helpers.
- References kept in the reply: `provenance.harmony.candidateIndex`, `provenance.rhythm.candidateIndex`, `provenance.tensionBinding.bindingIndex`, `diagnostics.windows[i].harmonyCandidateIndex`, `rhythmCandidateIndex`, `bindingIndex`. Kept unchanged: `provenance.harmony.identity`, `provenance.rhythm.bars`, `rhythmLockOutcome`, `rhythmChange`.
- `src/generation-worker/phrase-replay.ts`: calls the worker runtime's message handler, which returns the full domain response, before any trim, and `src/generation-worker/phrase-replay-report.ts` builds the report from that full response.
- `src/session/rhythm-lock-session.ts` reads `provenance.rhythm.bars` from the reply.

## EXPECTATION
On the heaviest rhythm setting (Sixteenth, Strict, Sparse, Occasional offbeats, Settled, seed 1), a reply holds no rhythm, binding or window identity string and is about 65% smaller than the full response. `toGenerationWorkerReply` of a full response round-trips through `parseGenerationWorkerResponse` to an equal value, and a reply in the old shape is refused. The rhythm lock takes the same locked bars from a reply as before. Replaying a recorded key prints the same JSON as before, and every replay-key corpus and golden is unchanged.
