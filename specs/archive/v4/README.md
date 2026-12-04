# Archive: v4

Status: archived 2026-12-04 (v4.1 release, version 4.1.0, tagged `v4.1.0` on `main` at a84238f9;
D636)

v4.1's working record (review and refactoring). Files here are kept verbatim and are never edited.
v4.0's records (master spec, build plan, wave log, drafts) are not archived: v4.0's wave 5 and
release gate are still open on branch `release-v4.0` (D632, D636), so they stay live in
[versions/v4/](../../versions/v4/README.md).

## v4.1 release (2026-12-04)

| File | What |
| --- | --- |
| [master-spec-v4.1.md](master-spec-v4.1.md) | v4.1's master spec v1.0 (approved D628, amended D635). Written from `specs/versions/v4/`. |
| [build-plan-v4.1.md](build-plan-v4.1.md) | v4.1's build plan, v8 (released). Written from `specs/versions/v4/`; its links to v3's build workflow repaired; an archiving-pass addendum on `doc-get`. |
| [wave-log-v4.1.md](wave-log-v4.1.md) | The wave driver's log of v4.1, waves 1–4 and the release. Written from `specs/versions/v4/`. |
| [decisions-D621-D631.md](decisions-D621-D631.md) | v4.1's opening, the owner's rulings on the post-v4.0 review, O323 and O324, the approval, gate DP. Written from `specs/`. |
| [decisions-D633-D635.md](decisions-D633-D635.md) | v4.1's build rulings: M0, chunk 1's merged chunks, VexFlow 5.11 parked. Written from `specs/`. |
| [open-questions-history-v4.1.md](open-questions-history-v4.1.md) | The register's note on O323 and O324. Written from `specs/`. |
| [readme-status-snapshot-v4.1.md](readme-status-snapshot-v4.1.md) | The spec index's former v4.1 status bullet. Written from `specs/`. |

Not archived, still live: D632 (v4.0's remaining work on `release-v4.0`) and D636 (the two tags) in
the [decisions log](../../decisions.md).

### Where it now lives

| ID | Now lives in |
| --- | --- |
| D621 | v4.1's scope: [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) and the [release notes](../../../docs/release/v4.1-release-notes.md); TypeScript 7 later: the same README section |
| D622 | [generative process §8](../../generative-process.md) (the memo is a size-bounded LRU cache) |
| D623 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) (Jam's host wiring out of the first load) |
| D624 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) (`perf-investigation` deleted, variant B not adopted) |
| D625 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) (compression by the app's nginx; DEP open) |
| D626 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) (the pregeneration lane as a Playwright project) |
| D627 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) (no internal reference in the lexicon's player text) |
| D628 | History: the approval of v4.1's master spec and build plan |
| D629 | History: superseded by D635 (VexFlow 5.11 parked) |
| D630 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410) (no source-file path in the lexicon's player text) |
| D631 | History: gate DP done |
| D633 | History: v4.1's measurement baseline |
| D634 | History: chunk 1's merged chunks accepted |
| D635 | [v4 README, v4.1](../../versions/v4/README.md#v41--review-and-refactoring-released-410), still open (VexFlow 5.11 parked on branch `v4.1-c8b-vexflow-5.11`) |
| O323 | Closed by D629, revised by D635: as D635 |
| O324 | Closed by D630: as D630 |

### Left in place

| Document | Role | Referrers |
| --- | --- | --- |
| [versions/v4/master-spec.md](../../versions/v4/master-spec.md), [build-plan.md](../../versions/v4/build-plan.md), [wave-log.md](../../versions/v4/wave-log.md), the three v4.0 drafts | v4.0's record; its wave 5 and release gate are open on `release-v4.0` | the v4 README, the spec index, the decisions log, `doc-get`'s default plan |
| [docs/release/v4.1-release-notes.md](../../../docs/release/v4.1-release-notes.md), [v4.1-intent-change-set.md](../../../docs/release/v4.1-intent-change-set.md) | Release evidence (deliverables, not the spec tree's); link paths repaired | the v4 README, the spec index |

`doc-get` now defaults to v4.0's [build plan](../../versions/v4/build-plan.md), the highest-versioned
live plan, with its wave log and master spec; v4.1's plan is read with
`--plan specs/archive/v4/build-plan-v4.1.md`.
