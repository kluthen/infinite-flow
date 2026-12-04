# The repository split — wave log

Driver's execution record for [the split plan](split-plan.md).

## Wave 1 — 2026-12-04 (started)

- Branch `split-w1` from `main` eab9b8d1, worktree `~/work/infinite_flow-split-w1`.
- Chunks: 1, 2, 3, 4 (κ = 1; order 1, 2, 3, 4).
- Preflight (documentalist, peek, this repository): chunk 1 PROCEED, chunk 4 (this repository's
  part) PROCEED. No atom governs the files; `vision_infinite_flow_first_release` is silent past
  v4.0, consistent with the pause. No record change, no commit. Optional for the owner, not
  blocking: the Vision could later say this app stops at v4.x.
- Captures: none recorded; the plan serves as chunk 2's and 3's capture (plan, "Waves").
- Note: the ATD semantic index is missing in the worktree (`atd map` fails); the wave sync uses a
  grep fallback or `atd index` when nothing else runs.
- Chunk 1 merged 2ec71edc (commit d8599840): `CLAUDE.md` "After the split", `README.md` pause
  paragraph; lint:links green. Figures: 4 agents, 53 tool calls, 2.8M tokens in / 22k out, max
  context 79k, $1.87.
