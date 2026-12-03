---
id: module_notation_font_loading
status: DRAFT
layer: ARCHITECTURE
version: 0.1
tags: [v4.1
dependents: []
human_name: Notation Fonts Loaded as Files
type: MODULE
priority: 2
parents:
  - [[module_notation_layout_preflight]]
  - [[rule_notation_display_preserves_phrase]]
---

# Notation Fonts Loaded as Files

## INTENT
Keep the music font's weight off the path to the first staff and out of most of the precache, while every staff draws exactly the glyphs it drew before.

## THE RULE / LOGIC
The engraver imports VexFlow's core build, which carries no embedded fonts, and loads the notation fonts itself as separate woff2 files, registered with the browser through the FontFace API. The music-symbol font (Bravura) is shipped as a subset holding only the glyphs the app draws; the subset's glyph list is derived from the engraver's own use, and the subset is produced by a script kept under scripts/, so it can be regenerated when the drawn symbols change. The text font of the notation (Academico) is shipped as woff2 too; a face the notation code never sets, such as a bold weight it does not use, is not shipped. The font files are hashed build assets, precached by the service worker like every other file, so the staff draws offline once kept. Engraving still waits for the notation fonts: they count as loaded when every face the engraver needs has finished loading and the browser reports it available; a face that fails to load, or that is not available after loading, is the typed, retryable notation-font-unavailable error, as before. Changing how the fonts load changes no drawn glyph. Open points, for the chunk owner to settle and capture before code: how the subset's glyph list is derived (a static list from the engraver's glyph codes, or a trace of the notation tests) and how a missing glyph is caught before release; whether the subset is generated at build time or committed with its script, and the tool it uses (a new package needs the dependency check); how the fonts are handed to VexFlow's core build (its font registration call) on VexFlow 5.0 and 5.11; whether the faces are fetched as soon as the engraver loads or only on the first engraving; whether the precache patterns already cover woff2; the font licence (OFL) check for subsetting and shipping.

## TECHNICAL INTERFACE
src/notation/vexflow-engraver.ts imports from vexflow/core instead of vexflow/bravura; ensureNotationFonts() stays the single wait every engraving path calls (the staff, the review, the check note, the session staff's fixed parts, Jam's empty system). The woff2 assets and the subset script under scripts/ are named by the chunk owner at capture.

## EXPECTATION
- The engraver's chunk embeds no font data; the notation fonts are separate hashed woff2 files in the build and in the service worker's precache.
- The music font file holds only the glyphs the app draws, and no staff shows an empty box.
- Every engraving waits until the notation fonts are loaded; a font that fails gives the retryable notation-font-unavailable error.
- The staff draws offline once the app is kept.
- Every notation baseline is unchanged by the change of font loading alone.
