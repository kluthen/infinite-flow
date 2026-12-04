/**
 * Glyph subsetting and renaming of a decoded TrueType font, in Node built-ins only: reads the
 * cmap, keeps .notdef, every glyph a listed code point maps to and their composite components,
 * empties every other glyph while keeping glyph IDs, and rewrites the name table's naming records.
 * Used by scripts/subset-notation-font.mjs and its unit test; no part of the app.
 */
import { buildLoca, requireTable } from './sfnt.mjs'

/**
 * The code point to glyph ID map of a cmap table, from its Unicode subtables (formats 4 and 12).
 * @param {Buffer} cmap
 * @returns {Map<number, number>}
 */
export function readCmap(cmap) {
  const map = new Map()
  const count = cmap.readUInt16BE(2)
  for (let index = 0; index < count; index++) {
    const offset = cmap.readUInt32BE(4 + 8 * index + 4)
    const format = cmap.readUInt16BE(offset)
    if (format === 4) readFormat4(cmap, offset, map)
    else if (format === 12) readFormat12(cmap, offset, map)
  }
  return map
}

/**
 * Add a format-4 subtable's mappings to `map`.
 * @param {Buffer} cmap
 * @param {number} offset
 * @param {Map<number, number>} map
 */
function readFormat4(cmap, offset, map) {
  const segments = cmap.readUInt16BE(offset + 6) / 2
  const ends = offset + 14
  const starts = ends + 2 * segments + 2
  const deltas = starts + 2 * segments
  const rangeOffsets = deltas + 2 * segments
  for (let segment = 0; segment < segments; segment++) {
    const end = cmap.readUInt16BE(ends + 2 * segment)
    const start = cmap.readUInt16BE(starts + 2 * segment)
    const delta = cmap.readInt16BE(deltas + 2 * segment)
    const rangeAt = rangeOffsets + 2 * segment
    const rangeOffset = cmap.readUInt16BE(rangeAt)
    for (let code = start; code <= end && code !== 0xffff; code++) {
      const glyphId = format4Glyph(cmap, { code, start, delta, rangeAt, rangeOffset })
      if (glyphId !== 0) map.set(code, glyphId)
    }
  }
}

/**
 * The glyph ID one code point of a format-4 segment maps to.
 * @param {Buffer} cmap
 * @param {{ code: number, start: number, delta: number, rangeAt: number, rangeOffset: number }} segment
 * @returns {number}
 */
function format4Glyph(cmap, { code, start, delta, rangeAt, rangeOffset }) {
  if (rangeOffset === 0) return (code + delta) & 0xffff
  const glyphId = cmap.readUInt16BE(rangeAt + rangeOffset + 2 * (code - start))
  return glyphId === 0 ? 0 : (glyphId + delta) & 0xffff
}

/**
 * Add a format-12 subtable's mappings to `map`.
 * @param {Buffer} cmap
 * @param {number} offset
 * @param {Map<number, number>} map
 */
function readFormat12(cmap, offset, map) {
  const groups = cmap.readUInt32BE(offset + 12)
  for (let group = 0; group < groups; group++) {
    const at = offset + 16 + 12 * group
    const start = cmap.readUInt32BE(at)
    const end = cmap.readUInt32BE(at + 4)
    const firstGlyph = cmap.readUInt32BE(at + 8)
    for (let code = start; code <= end; code++) map.set(code, firstGlyph + code - start)
  }
}

/**
 * The glyph IDs a composite glyph record references directly.
 * @param {Buffer} glyph
 * @returns {number[]}
 */
export function compositeComponents(glyph) {
  if (glyph.length === 0 || glyph.readInt16BE(0) >= 0) return []
  const components = []
  let offset = 10
  let flags
  do {
    flags = glyph.readUInt16BE(offset)
    components.push(glyph.readUInt16BE(offset + 2))
    offset += 4 + (flags & 0x0001 ? 4 : 2)
    if (flags & 0x0008) offset += 2
    else if (flags & 0x0040) offset += 4
    else if (flags & 0x0080) offset += 8
  } while (flags & 0x0020)
  return components
}

/**
 * The glyph IDs to keep: .notdef, the glyphs the listed code points map to, and their composite
 * components, recursively.
 * @param {Buffer[]} glyphs
 * @param {Map<number, number>} cmap
 * @param {readonly number[]} codePoints
 * @returns {Set<number>}
 */
export function keptGlyphIds(glyphs, cmap, codePoints) {
  const kept = new Set([0])
  const pending = codePoints.flatMap((code) => cmap.get(code) ?? [])
  for (let glyphId = pending.pop(); glyphId !== undefined; glyphId = pending.pop()) {
    if (kept.has(glyphId)) continue
    kept.add(glyphId)
    const glyph = glyphs[glyphId]
    if (glyph !== undefined) pending.push(...compositeComponents(glyph))
  }
  return kept
}

/** The naming records a renamed font rewrites, and the PostScript name record (ID 6). */
const RENAMED_NAME_IDS = new Set([1, 3, 4, 6, 16, 17])
const POSTSCRIPT_NAME_ID = 6

/**
 * Decode a name record's bytes: UTF-16BE on the Unicode and Windows platforms, else Latin-1.
 * @param {number} platformID
 * @param {Buffer} bytes
 * @returns {string}
 */
function decodeName(platformID, bytes) {
  if (platformID === 1) return bytes.toString('latin1')
  return Buffer.from(bytes).swap16().toString('utf16le')
}

/**
 * Encode a name record's text for its platform (see decodeName).
 * @param {number} platformID
 * @param {string} text
 * @returns {Buffer}
 */
function encodeName(platformID, text) {
  if (platformID === 1) return Buffer.from(text, 'latin1')
  return Buffer.from(text, 'utf16le').swap16()
}

/**
 * The records of a name table, each with its decoded text and raw bytes.
 * @param {Buffer} name
 * @returns {{ platformID: number, encodingID: number, languageID: number, nameID: number,
 *   bytes: Buffer, text: string }[]}
 */
export function readNames(name) {
  const count = name.readUInt16BE(2)
  const storage = name.readUInt16BE(4)
  return Array.from({ length: count }, (_, index) => {
    const at = 6 + 12 * index
    const platformID = name.readUInt16BE(at)
    const length = name.readUInt16BE(at + 8)
    const offset = storage + name.readUInt16BE(at + 10)
    const bytes = name.subarray(offset, offset + length)
    return {
      platformID,
      encodingID: name.readUInt16BE(at + 2),
      languageID: name.readUInt16BE(at + 4),
      nameID: name.readUInt16BE(at + 6),
      bytes,
      text: decodeName(platformID, bytes),
    }
  })
}

/**
 * A format-0 name table whose family, unique, full, PostScript and typographic names (IDs 1, 3,
 * 4, 6, 16, 17) are replaced; every other record (copyright, licence, trademark) is kept as is.
 * @param {Buffer} name
 * @param {{ family: string, postScript: string }} names
 * @returns {Buffer}
 */
export function renameFont(name, { family, postScript }) {
  const records = readNames(name).map((record) => {
    if (!RENAMED_NAME_IDS.has(record.nameID)) return record
    const text = record.nameID === POSTSCRIPT_NAME_ID ? postScript : family
    return { ...record, bytes: encodeName(record.platformID, text) }
  })
  const header = Buffer.alloc(6 + 12 * records.length)
  header.writeUInt16BE(records.length, 2)
  header.writeUInt16BE(header.length, 4)
  let offset = 0
  records.forEach((record, index) => {
    const at = 6 + 12 * index
    header.writeUInt16BE(record.platformID, at)
    header.writeUInt16BE(record.encodingID, at + 2)
    header.writeUInt16BE(record.languageID, at + 4)
    header.writeUInt16BE(record.nameID, at + 6)
    header.writeUInt16BE(record.bytes.length, at + 8)
    header.writeUInt16BE(offset, at + 10)
    offset += record.bytes.length
  })
  return Buffer.concat([header, ...records.map((record) => record.bytes)])
}

/**
 * Subset a decoded TrueType font: every glyph outside `keep` becomes empty (zero-length loca
 * entry) while glyph IDs, cmap, metrics and the other tables stay; the name table is renamed.
 * Returns a new table map; head.checkSumAdjustment is left for buildSfnt to set.
 * @param {Map<string, Buffer>} tables
 * @param {Buffer[]} glyphs
 * @param {Set<number>} keep
 * @param {{ family: string, postScript: string }} names
 * @returns {Map<string, Buffer>}
 */
export function subsetTables(tables, glyphs, keep, names) {
  const kept = glyphs.map((glyph, glyphId) => (keep.has(glyphId) ? glyph : Buffer.alloc(0)))
  const glyf = Buffer.concat(kept)
  const head = Buffer.from(requireTable(tables, 'head'))
  const indexFormat = head.readInt16BE(50) === 0 && glyf.length / 2 <= 0xffff ? 0 : 1
  head.writeInt16BE(indexFormat, 50)
  const out = new Map(tables)
  out.set('glyf', glyf)
  out.set('loca', buildLoca(kept, indexFormat))
  out.set('head', head)
  out.set('name', renameFont(requireTable(tables, 'name'), names))
  return out
}
