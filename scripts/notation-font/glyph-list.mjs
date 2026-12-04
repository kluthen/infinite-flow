/**
 * The committed list of code points the notation music font subset keeps
 * (scripts/notation-font-glyphs.json): named groups of single code points or ranges ("E030" or
 * "E030-E04F", hexadecimal). Used by scripts/subset-notation-font.mjs, its unit test and the
 * notation suite's glyph trace; no part of the app.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Where the committed glyph list lives. */
export const GLYPH_LIST_PATH = fileURLToPath(
  new URL('../notation-font-glyphs.json', import.meta.url),
)

/**
 * The code points one range string covers.
 * @param {string} range
 * @returns {number[]}
 */
export function expandRange(range) {
  const match = /^([0-9A-F]{4,6})(?:-([0-9A-F]{4,6}))?$/i.exec(range)
  if (match === null) throw new Error(`glyph list: bad range "${range}"`)
  const first = Number.parseInt(match[1] ?? '', 16)
  const last = Number.parseInt(match[2] ?? match[1] ?? '', 16)
  if (last < first) throw new Error(`glyph list: bad range "${range}"`)
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}

/**
 * Every listed code point, ascending and without duplicates.
 * @param {string} [path]
 * @returns {number[]}
 */
export function loadGlyphList(path = GLYPH_LIST_PATH) {
  /** @type {{ groups: { name: string, ranges: string[] }[] }} */
  const list = JSON.parse(readFileSync(path, 'utf8'))
  const codePoints = new Set(list.groups.flatMap((group) => group.ranges.flatMap(expandRange)))
  return [...codePoints].sort((a, b) => a - b)
}
