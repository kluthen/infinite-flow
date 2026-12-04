# Issue: the my-instrument range sweep fails at once on its own out-of-bound ranges

**ID:** `ISS-022_20261203_my_instrument_sweep_fails_at_once`
**Ref:** `ISS-022`
**Date:** 2026-12-03
**Severity:** Medium
**Status:** Resolved
**Component:** `tests/sweep-my-instrument/my-instrument-range-sweep.spec.ts`
**Affects:** `npm run sweep:my-instrument` (Vitest project `my-instrument-sweep`), the generator half of the v3.0 my-instrument measurement recorded in `docs/generation-latency.md` ("My instrument ranges (2026-10-11)"); `src/domain/profile/my-instrument.ts` (`makeMyInstrument`, `findClefBoundRefusal`)
**Seen on:** local host (`armenelos`), Node v22.23.5, branch `v4.1-w1` at e1e947a2 (v4.1 wave 1 gate); chunk 4's owner saw the same failure under the old `vitest.my-instrument-sweep.config.ts`, so it predates v4.1
**Reported by:** found while coding (v4.1 wave 1 gate)

---

## Summary

`npm run sweep:my-instrument` fails in about a second, before it generates a single phrase: building
its first swept instrument throws `MyInstrumentError` because the written range lies outside the
treble clef's bound. The sweep was written on 2026-10-11 and measured then; four days later chunk 20b
(af30179c, ruling D294) bounded my instrument's written range per clef, and `makeMyInstrument` now
refuses five of the sweep's seven range cases. The measurement can no longer be re-run. No player is
affected: the product refuses those ranges as intended.

---

## What happens

### Expected

The sweep generates every supported rhythm setting with two seeds for each of its seven range cases
and prints its failure table, as it did on 2026-10-11 (`docs/generation-latency.md`: the
out-of-bound cases "can no longer be saved, and stay as evidence that the generator does not fail
even at the extremes of the MIDI note range").

### Observed

```
$ npm run sweep:my-instrument
 FAIL  |my-instrument-sweep| tests/sweep-my-instrument/my-instrument-range-sweep.spec.ts > M3: my-instrument range sweep > generates every supported rhythm setting with two seeds for each range case and prints the failure table
MyInstrumentError: In treble clef the written range must lie within 36 to 96; 12 lie outside it.
 ❯ makeMyInstrument src/domain/profile/my-instrument.ts:238:36
 ❯ generateOnce tests/sweep-my-instrument/my-instrument-range-sweep.spec.ts:63:22
 Test Files  1 failed (1)
   Duration  591ms
```

The failing input is the first range case, `low 24 (12-36)`: written range 12 to 36, clef
`treble`, template `c-keyboard`, transposition "same".

### How to reproduce

1. On `v4.1-w1` (or `main`), after `npm ci`.
2. Run `npm run sweep:my-instrument`.
3. The single test fails at once with the `MyInstrumentError` above.

---

## Cause

**Confirmed** (test input, not data or product code): the sweep builds each range case through
`makeMyInstrument` with clef `treble`, and `makeMyInstrument` applies the clef's bound
(`MY_INSTRUMENT_RANGE_BOUNDS.treble`, written MIDI 36 to 96, `src/domain/profile/my-instrument.ts`
lines 127–131 and 176–187), added after the sweep was written.

```
tests/sweep-my-instrument/my-instrument-range-sweep.spec.ts:35-43, 63-69
  RANGE_CASES                      treble bound 36..96
  low 24          12-36            12 outside        -> refused (first case: the run stops here)
  middle 24       54-78            inside
  high 24         91-115           115 outside       -> refused
  extreme low 24  0-24             0 and 24 outside  -> refused
  extreme high 24 103-127          103 and 127 outside -> refused
  wide 48         36-84            inside
  wide 60         30-90            30 outside        -> refused

  makeMyInstrument({ template: 'c-keyboard', clef: 'treble', writtenRange, ... })
    -> findMyInstrumentRefusal -> findClefBoundRefusal -> throw MyInstrumentError
```

History: the sweep came with chunk 16 (7eecb364, 2026-10-11); the clef bound with chunk 20b
(af30179c, 2026-10-15). The sweep runs outside `test:unit` and `quality`, so nothing caught it.
The test only uses the built instrument's `profile`; `makeMyInstrumentProfile` (same file, line
272) builds that profile with every rule but the clef's bound.

### Where this pattern exists today

Any harness outside `quality` that builds domain values through a validating constructor can be
broken silently by a later rule; the other `measure-sweep` harnesses were not checked here.

---

## Spec and intent

- Specs and decisions: D294 (the written range bound per clef); `docs/generation-latency.md`
  "My instrument ranges (2026-10-11)" keeps the out-of-bound cases on purpose as generator evidence.
- Intent records: `docs/rule_my_instrument_range_limits.atom.md`, `docs/entity_my_instrument.atom.md`
  (both state the bound; the product code follows them).
- Verdict: **code bug** in the test harness (its input breaks a rule the spec added later); the
  product code matches the spec.

---

## Risk assessment

| Factor | Value |
|---|---|
| Likelihood | High: every run of `npm run sweep:my-instrument` fails |
| Impact | Low: a measurement harness only; the product is unaffected |
| Detectability | High: fails at once with a clear message |
| Current mitigation | the 2026-10-11 figure stays recorded in `docs/generation-latency.md` |

---

## Recommended fix

**Short term:** build each range case's profile with `makeMyInstrumentProfile` (no clef, so no clef
bound), keeping all seven cases as the recorded measurement intends; or, if only saveable ranges
should be measured, drop or move the five out-of-bound cases and update the doc's section.

**Medium term:** none beyond the above.

**Long term:** run the sweep's construction step (not the generation) in a cheap test inside
`test:unit`, so a later validation rule that breaks the harness shows in `quality`.

**Test:** `npm run sweep:my-instrument` completes and prints seven rows (or the chosen set).

---

## Extra data

Run on 2026-12-03 at e1e947a2: `real 0m1,035s`, Vitest duration 591 ms, exit code 1; no phrase
generated. The 2026-10-11 run (before the clef bound) measured 0 failed generations in each of the
seven cases (568 each), 25 s in all.

---

## References

- `tests/sweep-my-instrument/my-instrument-range-sweep.spec.ts` (lines 35–43, 63–69)
- `src/domain/profile/my-instrument.ts` (lines 127–131, 176–187, 236–238, 272–276)
- `vitest.config.ts` (project `my-instrument-sweep`)
- `docs/generation-latency.md` ("My instrument ranges (2026-10-11)")
- `docs/rule_my_instrument_range_limits.atom.md`, `docs/entity_my_instrument.atom.md`
- Commits 7eecb364 (chunk 16, sweep added), af30179c (chunk 20b, clef bound)

---

## Change log

- **2026-12-03**: filed (v4.1 wave 1 gate).
- **2026-12-04**: resolved on branch `fix-iss-022-023` (the commit that carries this line): the
  sweep builds each case's profile with `makeMyInstrumentProfile` (no clef, so no clef bound),
  keeping all seven cases; product code and the bound unchanged; `docs/generation-latency.md`
  says so. Covered by `npm run sweep:my-instrument` itself: 7 cases x 568 generations, 0
  failures, 94.7 s, exit 0. The long-term check inside `test:unit` was not added.
