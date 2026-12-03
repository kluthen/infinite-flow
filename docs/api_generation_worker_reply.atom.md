---
id: api_generation_worker_reply
status: DRAFT
parents:
  - [[entity_generation_diagnostics]]
  - [[module_generation_worker_protocol]]
  - [[module_session_rhythm_lock]]
dependents: []
type: API
layer: ARCHITECTURE
version: 0.1
priority: 1
human_name: Generation Worker Reply Shape
tags: generation
---

# Generation Worker Reply Shape

## INTENT
Keep the generation worker's reply to what the page and the replay report read, so the long candidate identity strings no longer cross the worker boundary.

## THE RULE / LOGIC
A successful generate reply carries no candidate identity string: neither the selected candidates' identities in the provenance nor the resolved identities in each window's diagnostics. Where an identity travelled, the reply carries a compact reference to the candidate instead, an index or a hash. Everything the page reads still travels unchanged: the phrase and its result, the retained request, the harmony provenance the session history and kept sessions keep, the written bars of the selected rhythm, from which the rhythm lock takes its locked bars, the rhythm lock's outcome and the rhythm change record. The page validates and freezes the reply in its new shape and refuses a reply in the old one. Dropping the identities changes no phrase, seed, replay key or kept session. The replay command still prints a complete report for a key.

Open, for the chunk owner to settle and capture here before code: whether the reference is the candidate's index in its canonical domain or a hash of its identity; which identities go (the rhythm candidate's, and whether the harmony candidate's and the tension binding's go too); whether the trim happens at the worker boundary only, the domain's provenance and diagnostics keeping their identities inside the worker, or in the domain types themselves; and how the replay report keeps its JSON as before (re-deriving an identity from an index in the replay process, or reading the untrimmed outcome before the wire), given that a hash cannot be turned back into an identity.

## TECHNICAL INTERFACE
src/generation-worker/generation-worker-protocol.ts parses and freezes the reply; the worker's reply builder under src/generation-worker/ shapes it; src/generation-worker/phrase-replay-report.ts reads it for the replay report; src/session/rhythm-lock-session.ts reads the selected rhythm's bars from it. Exact field names are open until the chunk owner settles the points above.

## EXPECTATION
On the heaviest rhythm setting, a reply holds no identity string and is about 65% smaller than with them. A reply in the new shape round-trips through the protocol's construction and parsing to an equal value. The rhythm lock takes the same locked bars from a reply as before. Replaying a recorded key prints the same JSON as before, and every replay-key corpus and golden is unchanged.
