/**
 * The committed notation font files (src/notation/fonts/), decoded with the subset script's own
 * WOFF2 decoder: every listed code point Bravura maps keeps Bravura's exact glyph outline in the
 * music-font subset, glyph numbering is unchanged, the subset carries no "Bravura" name, and the
 * Academico file is the one VexFlow embeds, byte for byte.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { readCmap, readNames } from '../../../scripts/notation-font/font-subset.mjs'
import { loadGlyphList } from '../../../scripts/notation-font/glyph-list.mjs'
import { requireTable } from '../../../scripts/notation-font/sfnt.mjs'
import { decodeWoff2 } from '../../../scripts/notation-font/woff2-decode.mjs'
import {
  FONTS_DIRECTORY,
  MUSIC_FONT_NAMES,
  readEmbeddedFont,
} from '../../../scripts/subset-notation-font.mjs'

const source = decodeWoff2(readEmbeddedFont('bravura'))
const subset = decodeWoff2(readFileSync(join(FONTS_DIRECTORY, 'notation-music.woff2')))
const sourceCmap = readCmap(requireTable(source.tables, 'cmap'))
const subsetCmap = readCmap(requireTable(subset.tables, 'cmap'))

/** The name IDs that carry a font's family, full, PostScript and typographic family names. */
const FAMILY_NAME_IDS = [1, 4, 6, 16]

// @test-link [[module_notation_font_loading]]
describe('the music-font subset', () => {
  it('draws every listed code point with the source Bravura outline', () => {
    const listed = loadGlyphList().filter((code) => sourceCmap.has(code))

    expect(listed.length).toBeGreaterThan(200)
    for (const code of listed) {
      const glyphId = sourceCmap.get(code)!
      expect(subsetCmap.get(code), `U+${code.toString(16)}`).toBe(glyphId)
      expect(
        subset.glyphs[glyphId]!.equals(source.glyphs[glyphId]!),
        `U+${code.toString(16)}`,
      ).toBe(true)
    }
  })

  it('keeps the glyph count and empties glyphs outside the list', () => {
    expect(subset.glyphs).toHaveLength(source.glyphs.length)
    const drawn = subset.glyphs.filter((glyph) => glyph.length > 0).length
    expect(drawn).toBeLessThan(source.glyphs.filter((glyph) => glyph.length > 0).length / 4)
  })

  it('is named Infinite Flow Music, never Bravura, and keeps its copyright and licence', () => {
    const records = readNames(requireTable(subset.tables, 'name'))
    const familyRecords = records.filter((record) => FAMILY_NAME_IDS.includes(record.nameID))

    expect(familyRecords.length).toBeGreaterThan(0)
    for (const record of familyRecords) expect(record.text).not.toContain('Bravura')
    expect(records.find((record) => record.nameID === 1)?.text).toBe(MUSIC_FONT_NAMES.family)
    expect(records.find((record) => record.nameID === 6)?.text).toBe(MUSIC_FONT_NAMES.postScript)
    expect(records.find((record) => record.nameID === 0)?.text).toContain('Steinberg')
    expect(records.find((record) => record.nameID === 13)?.text).toContain('SIL Open Font License')
  })
})

// @test-link [[module_notation_font_loading]]
describe('the Academico file', () => {
  it('is the Academico font VexFlow embeds, unmodified', () => {
    const shipped = readFileSync(join(FONTS_DIRECTORY, 'academico.woff2'))

    expect(shipped.equals(readEmbeddedFont('academico'))).toBe(true)
  })
})
