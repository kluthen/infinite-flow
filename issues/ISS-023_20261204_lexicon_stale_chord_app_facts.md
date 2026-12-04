# Issue: Four lexicon entries may describe the app's chords as before v3.3

**ID:** `ISS-023_20261204_lexicon_stale_chord_app_facts`
**Ref:** `ISS-023`
**Date:** 2026-12-04
**Severity:** Low
**Status:** Resolved
**Component:** `docs/music/lexicon.md`
**Affects:** the lexicon page (entries Chord extension, Extended chord, Diatonic, Collection); coding agents that take the lexicon's app meanings as fact
**Seen on:** not seen yet (found by reading the lexicon during the v4.1 wave 4 sync, branch `v4.1-w4`)
**Reported by:** found while coding (documentalist, v4.1 wave 4 sync)

---

## Summary

Four entries' app meanings (`in_infinite_flow`) may state facts the app no longer holds: they
say the app's chords are triads only, or that v3.3 (seventh chords) is planned and not built.
v3.3 shipped with a Seventh chords level. The player reading these on the lexicon page may be
told the app cannot do what it does.

---

## What happens

### Expected

Each app meaning says what the app does today (the lexicon's own rule: when an entry's app
meaning disagrees with the code, the code wins; fix the entry).

### Observed

- `chord-extension`: "Not used: the app's chords are triads, and v3.3 (planned, not built)
  starts with seventh chords."
- `extended-chord`: "Not used. v3.3 (planned, not built) may allow seventh chords first;
  extended chords would come later, behind their own flag."
- `diatonic`: "All the app's chords are diatonic triads of the chosen collection."
- `control-collection`: "All chords are triads of the collection."

### How to reproduce

1. Open the lexicon page and look up each of the four words; open More.
2. Compare "In Infinite Flow" with the built app's Seventh chords level (guessed: a level other
   than Off gives seventh chords).

---

## Cause

**Lead**: the entries were written before v3.3 and not revised when the seventh-chord entries
were updated to describe v3.3 as built. Whether each sentence is wrong today (for example,
whether chords are still triads at the Seventh chords level's first-load value) is not checked.

### Where this pattern exists today

Other entries naming triads or "not built" versions may share it; a grep for `triad` and
`not built` in `in_infinite_flow` lines would find them.

---

## Spec and intent

- Specs and decisions: the lexicon's header rule (the code wins; fix the entry).
- Intent records: `req_lexicon_page`, `module_lexicon_single_source` (structure only, not
  wording); the seventh chords level's atoms (`module_seventh_chords_level_options`).
- Verdict: **code bug** class for the document: the lexicon's text is wrong against the app, if
  confirmed; no spec change needed.

---

## Risk assessment

| Factor | Value |
|---|---|
| Likelihood | Medium: the words are on the page for anyone who looks them up |
| Impact | Low: a misleading explanation, no behaviour or data affected |
| Detectability | Low: no test checks app meanings against the app |
| Current mitigation | none |

---

## Recommended fix

**Short term:** the lexicon's owners check the four entries against the built app (seventh
chords level, its first-load value, Jam) and rewrite the app meanings, meaning otherwise kept.

**Medium term:** sweep every `in_infinite_flow` for version-planning phrases ("planned", "not
built", "later") and triad-only claims.

**Long term:** revise affected lexicon entries in the same change that ships a feature.

**Test:** none practical; the lexicon owners' review at each release.

---

## Extra data

None.

---

## References

- `docs/music/lexicon.md`: entries `chord-extension`, `extended-chord`, `diatonic`,
  `control-collection`
- `docs/module_seventh_chords_level_options.atom.md`

---

## Change log

- **2026-12-04**: filed.
- **2026-12-04**: resolved on branch `fix-iss-022-023` (the commit that carries this line).
  Confirmed against the code: seventh chords are built (Seventh chords level, Off at first in
  Session, every built-in preset and Jam; four diatonic qualities), no chord goes past the
  seventh, every chord is diatonic to the collection, and v4.0's Thirds, Counter-melody, Fills
  and Drums parts are built. Documentalist rewrote the app meanings (`in_infinite_flow`) of the
  four entries and of fifteen more found with the same stale facts (triad-only, or v3.3 or v4
  parts "planned"), meanings and popups unchanged. Covered by the lexicon unit specs (shown-text
  green); no test checks app meanings against the app.
