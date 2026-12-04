# Decisions D633–D635

> **Archived 2026-12-04.** v4.1 is released (D636): its build rulings (M0, chunk 1, chunk 8). Kept verbatim from [decisions.md](../../decisions.md); link paths repaired to resolve from here. Where each now lives: [README](README.md).

- **D633 (2026-12-03, the driver): M0 is taken at b24f2316, the `release-v4.0` branch point,
  instead of the `v4.0.0` tag;** chunk 11b only moves sound values, so no M figure should move.
  M1–M4 and M8 now; M5 (chunk 5's script), M6 and M7 (the production image) by chunks 5, 6 and 11
  on their base before any change, logged as M0 rows. Now in:
  [build plan v4.1 gates](build-plan-v4.1.md#gates).
- **D634 (2026-12-03, the driver, under the owner's delegation of minor matters; reported to the
  owner): chunk 1's merged chunks are accepted.** Rolldown 1.3.4 (vite 8.4.1) folds 17 shared
  chunks into the entry: M3 75 → 58 files, every emitted asset still precached; M1 401,018 B → 399,972
  B in 1 chunk; no config restores the split. "Same file list" and "±1 KB" were proxies for "drops
  nothing, adds no start-up weight". Now in:
  [build plan v4.1 chunk 1](build-plan-v4.1.md#chunk-1--the-safe-dependency-batch), [M3](build-plan-v4.1.md#m3--the-precache).
- **D635 (2026-12-04, the owner, asked by the driver): "Merge 8a, park 8b": VexFlow stays at 5.0
  in v4.1; its 5.11 upgrade is parked until it brings something the app uses.** Revises spec D629
  (O323 yes). 8a meets chunk 8's Done when (M2 162,468 B gz, −230 kB against M0; no baseline
  moved); 8b saves only −145 kB gz, and 5.11's chord kerning needs the font named "Bravura", which
  the OFL Reserved Font Name forbids for our subset. 8b's commits (4af60deb, 3eaddbf4) stay on kept
  branch `v4.1-c8b-vexflow-5.11`. Now in:
  [build plan v4.1 chunk 8](build-plan-v4.1.md#chunk-8--notation-fonts-as-files),
  [gates](build-plan-v4.1.md#gates), [v4.1 master spec](master-spec-v4.1.md#2-behaviour-kept).
