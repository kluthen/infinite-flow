/**
 * sfnt (TrueType/OpenType) assembly and WOFF2 encoding in Node built-ins only: loca building,
 * table checksums, head.checkSumAdjustment and a WOFF2 writer that stores every table untransformed
 * (glyf and loca with the null transform, version 3) in one deterministic brotli stream. Used by
 * scripts/subset-notation-font.mjs; no part of the app.
 */
import { brotliCompressSync, constants } from 'node:zlib'

/** The 63 known table tags, by their WOFF2 directory index (§4.1, Table 1). */
export const KNOWN_TAGS = [
  'cmap',
  'head',
  'hhea',
  'hmtx',
  'maxp',
  'name',
  'OS/2',
  'post',
  'cvt ',
  'fpgm',
  'glyf',
  'loca',
  'prep',
  'CFF ',
  'VORG',
  'EBDT',
  'EBLC',
  'gasp',
  'hdmx',
  'kern',
  'LTSH',
  'PCLT',
  'VDMX',
  'vhea',
  'vmtx',
  'BASE',
  'GDEF',
  'GPOS',
  'GSUB',
  'EBSC',
  'JSTF',
  'MATH',
  'CBDT',
  'CBLC',
  'COLR',
  'CPAL',
  'SVG ',
  'sbix',
  'acnt',
  'avar',
  'bdat',
  'bloc',
  'bsln',
  'cvar',
  'fdsc',
  'feat',
  'fmtx',
  'fvar',
  'gvar',
  'hsty',
  'just',
  'lcar',
  'mort',
  'morx',
  'opbd',
  'prop',
  'trak',
  'Zapf',
  'Silf',
  'Glat',
  'Gloc',
  'Feat',
  'Sill',
]

/**
 * A font's table by tag; throws when the font has none.
 * @param {Map<string, Buffer>} tables
 * @param {string} tag
 * @returns {Buffer}
 */
export function requireTable(tables, tag) {
  const data = tables.get(tag)
  if (data === undefined) throw new Error(`font has no ${tag} table`)
  return data
}

/**
 * A copy of `data` zero-padded to a multiple of four bytes.
 * @param {Buffer} data
 * @returns {Buffer}
 */
export function padTo4(data) {
  const padding = (4 - (data.length % 4)) % 4
  return padding === 0 ? data : Buffer.concat([data, Buffer.alloc(padding)])
}

/**
 * The loca table for glyph records laid end to end: short (format 0, offset / 2) or long.
 * @param {Buffer[]} glyphs
 * @param {number} indexFormat
 * @returns {Buffer}
 */
export function buildLoca(glyphs, indexFormat) {
  const entrySize = indexFormat === 0 ? 2 : 4
  const loca = Buffer.alloc((glyphs.length + 1) * entrySize)
  let offset = 0
  const offsets = [0, ...glyphs.map((glyph) => (offset += glyph.length))]
  offsets.forEach((value, index) => {
    if (indexFormat === 0) loca.writeUInt16BE(value / 2, 2 * index)
    else loca.writeUInt32BE(value, 4 * index)
  })
  return loca
}

/**
 * The sfnt checksum of a table: the sum of its big-endian 32-bit words, zero-padded.
 * @param {Buffer} data
 * @returns {number}
 */
export function tableChecksum(data) {
  const padded = padTo4(data)
  let sum = 0
  for (let offset = 0; offset < padded.length; offset += 4) {
    sum = (sum + padded.readUInt32BE(offset)) >>> 0
  }
  return sum
}

/**
 * The table tags in sfnt order (ascending by their bytes).
 * @param {Map<string, Buffer>} tables
 * @returns {string[]}
 */
export function sortedTags(tables) {
  return [...tables.keys()].sort((a, b) =>
    Buffer.compare(Buffer.from(a, 'latin1'), Buffer.from(b, 'latin1')),
  )
}

/**
 * Assemble an sfnt file from its tables, with correct table checksums; the head table's
 * checkSumAdjustment is written into `tables` first so the whole font sums to 0xB1B0AFBA.
 * @param {number} flavor
 * @param {Map<string, Buffer>} tables
 * @returns {Buffer}
 */
export function buildSfnt(flavor, tables) {
  const head = Buffer.from(requireTable(tables, 'head'))
  head.writeUInt32BE(0, 8)
  tables.set('head', head)
  const font = assembleSfnt(flavor, tables)
  head.writeUInt32BE((0xb1b0afba - tableChecksum(font)) >>> 0, 8)
  return assembleSfnt(flavor, tables)
}

/**
 * Lay out the sfnt offset table, table records and padded tables.
 * @param {number} flavor
 * @param {Map<string, Buffer>} tables
 * @returns {Buffer}
 */
function assembleSfnt(flavor, tables) {
  const tags = sortedTags(tables)
  const numTables = tags.length
  const entrySelector = Math.floor(Math.log2(numTables))
  const searchRange = 16 * 2 ** entrySelector
  const header = Buffer.alloc(12 + 16 * numTables)
  header.writeUInt32BE(flavor, 0)
  header.writeUInt16BE(numTables, 4)
  header.writeUInt16BE(searchRange, 6)
  header.writeUInt16BE(entrySelector, 8)
  header.writeUInt16BE(numTables * 16 - searchRange, 10)
  let offset = header.length
  tags.forEach((tag, index) => {
    const data = requireTable(tables, tag)
    const record = 12 + 16 * index
    header.write(tag, record, 'latin1')
    header.writeUInt32BE(tableChecksum(data), record + 4)
    header.writeUInt32BE(offset, record + 8)
    header.writeUInt32BE(data.length, record + 12)
    offset += padTo4(data).length
  })
  return Buffer.concat([header, ...tags.map((tag) => padTo4(requireTable(tables, tag)))])
}

/**
 * A UIntBase128 encoding (WOFF2 §2.2.1).
 * @param {number} value
 * @returns {number[]}
 */
function base128(value) {
  const bytes = [value & 0x7f]
  let rest = Math.floor(value / 128)
  while (rest > 0) {
    bytes.unshift((rest & 0x7f) | 0x80)
    rest = Math.floor(rest / 128)
  }
  return bytes
}

/**
 * One WOFF2 table directory entry, with the null transform for glyf and loca (version 3).
 * @param {string} tag
 * @param {number} length
 * @returns {number[]}
 */
function directoryEntry(tag, length) {
  const known = KNOWN_TAGS.indexOf(tag)
  const version = tag === 'glyf' || tag === 'loca' ? 3 : 0
  const tagBytes = known === -1 ? [...Buffer.from(tag, 'latin1')] : []
  return [(known === -1 ? 0x3f : known) | (version << 6), ...tagBytes, ...base128(length)]
}

/**
 * Encode an sfnt's tables as a WOFF2 file: header, table directory (sfnt order) and one brotli
 * stream (quality 11, font mode) of the untransformed tables; deterministic for the same input.
 * The head table must already carry its checkSumAdjustment (see buildSfnt).
 * @param {number} flavor
 * @param {Map<string, Buffer>} tables
 * @returns {Buffer}
 */
export function encodeWoff2(flavor, tables) {
  const tags = sortedTags(tables)
  const entries = tags.map((tag) => ({ tag, data: requireTable(tables, tag) }))
  const stream = Buffer.concat(entries.map(({ data }) => data))
  const compressed = brotliCompressSync(stream, {
    params: {
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT,
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_LGWIN]: 24,
      [constants.BROTLI_PARAM_SIZE_HINT]: stream.length,
    },
  })
  const directory = Buffer.from(
    entries.flatMap(({ tag, data }) => directoryEntry(tag, data.length)),
  )
  const sfntSize =
    12 + 16 * tags.length + entries.reduce((sum, { data }) => sum + padTo4(data).length, 0)
  const header = Buffer.alloc(48)
  const body = padTo4(Buffer.concat([directory, compressed]))
  header.writeUInt32BE(0x774f4632, 0)
  header.writeUInt32BE(flavor, 4)
  header.writeUInt32BE(48 + body.length, 8)
  header.writeUInt16BE(tags.length, 12)
  header.writeUInt32BE(sfntSize, 16)
  header.writeUInt32BE(compressed.length, 20)
  header.writeUInt16BE(1, 24)
  return Buffer.concat([header, body])
}
