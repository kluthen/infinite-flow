/**
 * WOFF2 decoder (W3C WOFF 2.0, §4-§5) in Node built-ins only: reads the header and table
 * directory, decompresses the single brotli stream and reconstructs every table, including the
 * transformed glyf/loca pair (§5.1-§5.3) and a transformed hmtx (§5.4). Used by
 * scripts/subset-notation-font.mjs and its unit test; no part of the app.
 */
import { brotliDecompressSync } from 'node:zlib'

import { KNOWN_TAGS, buildLoca, padTo4, requireTable } from './sfnt.mjs'

/**
 * The item at `index`; throws when the list is shorter, which only malformed font data causes.
 * @template T
 * @param {readonly T[]} list
 * @param {number} index
 * @returns {T}
 */
function itemAt(list, index) {
  const item = list[index]
  if (item === undefined) throw new Error(`WOFF2: index ${index} out of range`)
  return item
}

/** A cursor over a byte buffer, reading big-endian values. */
export class Reader {
  /**
   * @param {Buffer} buffer
   * @param {number} [offset]
   */
  constructor(buffer, offset = 0) {
    this.buffer = buffer
    this.offset = offset
  }

  /**
   * The next unsigned byte.
   * @returns {number}
   */
  u8() {
    return this.buffer.readUInt8(this.offset++)
  }

  /**
   * The next unsigned 16-bit value.
   * @returns {number}
   */
  u16() {
    const value = this.buffer.readUInt16BE(this.offset)
    this.offset += 2
    return value
  }

  /**
   * The next signed 16-bit value.
   * @returns {number}
   */
  i16() {
    const value = this.buffer.readInt16BE(this.offset)
    this.offset += 2
    return value
  }

  /**
   * The next unsigned 32-bit value.
   * @returns {number}
   */
  u32() {
    const value = this.buffer.readUInt32BE(this.offset)
    this.offset += 4
    return value
  }

  /**
   * The next `length` bytes, as a view on the same memory.
   * @param {number} length
   * @returns {Buffer}
   */
  bytes(length) {
    if (this.offset + length > this.buffer.length) throw new Error('WOFF2: read past end of data')
    const slice = this.buffer.subarray(this.offset, this.offset + length)
    this.offset += length
    return slice
  }

  /**
   * A UIntBase128 value (§2.2.1): up to five bytes, seven bits each, no leading zero byte.
   * @returns {number}
   */
  base128() {
    let value = 0
    for (let index = 0; index < 5; index++) {
      const byte = this.u8()
      if (index === 0 && byte === 0x80) throw new Error('WOFF2: UIntBase128 with a leading zero')
      value = value * 128 + (byte & 0x7f)
      if ((byte & 0x80) === 0) return value
    }
    throw new Error('WOFF2: UIntBase128 longer than five bytes')
  }

  /**
   * A 255UInt16 value (§2.2.2).
   * @returns {number}
   */
  uint255() {
    const code = this.u8()
    if (code === 253) return this.u16()
    if (code === 255) return 253 + this.u8()
    if (code === 254) return 506 + this.u8()
    return code
  }
}

/**
 * Whether a directory entry carries a transformLength: a transformed glyf or loca (version 0) or
 * a transformed hmtx (version 1).
 * @param {string} tag
 * @param {number} version
 * @returns {boolean}
 */
function isTransformed(tag, version) {
  if (tag === 'glyf' || tag === 'loca') return version === 0
  return version !== 0
}

/**
 * One WOFF2 table directory entry: its tag, transform version, sfnt length and stored length.
 * @typedef {{ tag: string, version: number, origLength: number, dataLength: number }} DirectoryEntry
 */

/**
 * Parse the WOFF2 header and table directory (§3, §4).
 * @param {Buffer} woff2
 * @returns {{ flavor: number, entries: DirectoryEntry[], dataOffset: number,
 *   compressedLength: number }}
 */
export function readDirectory(woff2) {
  const reader = new Reader(woff2)
  if (reader.u32() !== 0x774f4632) throw new Error('WOFF2: bad signature')
  const flavor = reader.u32()
  if (flavor === 0x74746366) throw new Error('WOFF2: font collections are not supported')
  reader.u32() // length
  const numTables = reader.u16()
  reader.offset = 20
  const compressedLength = reader.u32()
  reader.offset = 48
  /** @type {DirectoryEntry[]} */
  const entries = []
  for (let index = 0; index < numTables; index++) {
    const flags = reader.u8()
    const tag =
      (flags & 0x3f) === 0x3f
        ? reader.bytes(4).toString('latin1')
        : itemAt(KNOWN_TAGS, flags & 0x3f)
    const version = flags >> 6
    const origLength = reader.base128()
    const dataLength = isTransformed(tag, version) ? reader.base128() : origLength
    entries.push({ tag, version, origLength, dataLength })
  }
  return { flavor, entries, dataOffset: reader.offset, compressedLength }
}

/**
 * A triplet coordinate's value with its sign: positive when the flag's low bit is set.
 * @param {number} bit
 * @param {number} value
 * @returns {number}
 */
function signed(bit, value) {
  return bit & 1 ? value : -value
}

/**
 * Decode one point's (dx, dy) from its flag and the glyph stream (§5.2, triplet encoding).
 * @param {number} flag the flag byte without its on-curve bit
 * @param {Reader} glyphs
 * @returns {[number, number]}
 */
function decodeTriplet(flag, glyphs) {
  if (flag < 10) return [0, signed(flag, ((flag & 14) << 7) + glyphs.u8())]
  if (flag < 20) return [signed(flag, (((flag - 10) & 14) << 7) + glyphs.u8()), 0]
  if (flag < 84) {
    const b0 = flag - 20
    const b1 = glyphs.u8()
    return [
      signed(flag, 1 + (b0 & 0x30) + (b1 >> 4)),
      signed(flag >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f)),
    ]
  }
  if (flag < 120) {
    const b0 = flag - 84
    const dx = signed(flag, 1 + (Math.floor(b0 / 12) << 8) + glyphs.u8())
    return [dx, signed(flag >> 1, 1 + (((b0 % 12) >> 2) << 8) + glyphs.u8())]
  }
  if (flag < 124) {
    const b1 = glyphs.u8()
    const b2 = glyphs.u8()
    const b3 = glyphs.u8()
    return [signed(flag, (b1 << 4) + (b2 >> 4)), signed(flag >> 1, ((b2 & 0x0f) << 8) + b3)]
  }
  const dx = signed(flag, glyphs.u16())
  return [dx, signed(flag >> 1, glyphs.u16())]
}

/**
 * Encode one coordinate delta into the glyf flag bits and bytes it takes (short or long form).
 * @param {number} delta
 * @param {number} shortBit
 * @param {number} sameBit
 * @returns {{ flag: number, bytes: number[] }}
 */
function encodeDelta(delta, shortBit, sameBit) {
  if (delta === 0) return { flag: sameBit, bytes: [] }
  if (Math.abs(delta) < 256)
    return { flag: shortBit | (delta > 0 ? sameBit : 0), bytes: [Math.abs(delta)] }
  return { flag: 0, bytes: [(delta >> 8) & 0xff, delta & 0xff] }
}

/**
 * Serialize simple-glyph points as glyf flags (with repeats) and x/y coordinate arrays.
 * @param {{ x: number, y: number, onCurve: boolean }[]} points
 * @param {boolean} overlap whether to set OVERLAP_SIMPLE on the first flag
 * @returns {Buffer}
 */
function encodePoints(points, overlap) {
  /** @type {number[]} */
  const flags = []
  /** @type {number[]} */
  const xs = []
  /** @type {number[]} */
  const ys = []
  let lastX = 0
  let lastY = 0
  points.forEach((point, index) => {
    const x = encodeDelta(point.x - lastX, 0x02, 0x10)
    const y = encodeDelta(point.y - lastY, 0x04, 0x20)
    lastX = point.x
    lastY = point.y
    flags.push((point.onCurve ? 1 : 0) | x.flag | y.flag | (overlap && index === 0 ? 0x40 : 0))
    xs.push(...x.bytes)
    ys.push(...y.bytes)
  })
  return Buffer.from([...compressFlags(flags), ...xs, ...ys])
}

/**
 * Compress a run of identical glyf flags with the REPEAT flag (0x08) and a count byte.
 * @param {number[]} flags
 * @returns {number[]}
 */
function compressFlags(flags) {
  /** @type {{ flag: number, count: number }[]} */
  const runs = []
  for (const flag of flags) {
    const last = runs.at(-1)
    if (last !== undefined && last.flag === flag && last.count < 256) last.count++
    else runs.push({ flag, count: 1 })
  }
  return runs.flatMap(({ flag, count }) => (count > 1 ? [flag | 0x08, count - 1] : [flag]))
}

/**
 * The glyf transform's streams (§5.1), each read in glyph order.
 * @typedef {{ nContours: Reader, nPoints: Reader, flags: Reader, glyphs: Reader,
 *   composite: Reader, bbox: Reader, instructions: Reader }} GlyfStreams
 */

/**
 * Whether bit `glyphId` of a WOFF2 bitmap (most significant bit first) is set.
 * @param {Buffer} bitmap
 * @param {number} glyphId
 * @returns {boolean}
 */
function bitSet(bitmap, glyphId) {
  return ((bitmap[glyphId >> 3] ?? 0) & (0x80 >> (glyphId & 7))) !== 0
}

/**
 * The glyf transform's seven streams and bitmaps, as readers (§5.1).
 * @param {Buffer} data
 */
function readGlyfStreams(data) {
  const header = new Reader(data)
  header.u16() // reserved
  const optionFlags = header.u16()
  const numGlyphs = header.u16()
  const indexFormat = header.u16()
  const sizes = Array.from({ length: 7 }, () => header.u32())
  let next = 0
  /** The next stream, in the header's order, as its own reader. */
  const stream = () => new Reader(Buffer.from(header.bytes(itemAt(sizes, next++))))
  /** @type {GlyfStreams} */
  const streams = {
    nContours: stream(),
    nPoints: stream(),
    flags: stream(),
    glyphs: stream(),
    composite: stream(),
    bbox: stream(),
    instructions: stream(),
  }
  const bitmapLength = 4 * Math.floor((numGlyphs + 31) / 32)
  const bboxBitmap = streams.bbox.bytes(bitmapLength)
  const overlapBitmap = optionFlags & 1 ? header.bytes(bitmapLength) : null
  return {
    numGlyphs,
    indexFormat,
    streams,
    /** @param {number} glyphId */
    hasBbox: (glyphId) => bitSet(bboxBitmap, glyphId),
    /** @param {number} glyphId */
    overlaps: (glyphId) => overlapBitmap !== null && bitSet(overlapBitmap, glyphId),
  }
}

/**
 * Read a simple glyph's points from the nPoints, flag and glyph streams.
 * @param {number} contourCount
 * @param {GlyfStreams} streams
 */
function readSimplePoints(contourCount, streams) {
  const endPoints = []
  let total = 0
  for (let contour = 0; contour < contourCount; contour++) {
    total += streams.nPoints.uint255()
    endPoints.push(total - 1)
  }
  const points = []
  let x = 0
  let y = 0
  for (let index = 0; index < total; index++) {
    const flag = streams.flags.u8()
    const [dx, dy] = decodeTriplet(flag & 0x7f, streams.glyphs)
    x += dx
    y += dy
    points.push({ x, y, onCurve: (flag & 0x80) === 0 })
  }
  return { endPoints, points }
}

/**
 * Rebuild one simple glyph's glyf record.
 * @param {number} glyphId
 * @param {number} contourCount
 * @param {ReturnType<typeof readGlyfStreams>} glyf
 * @returns {Buffer}
 */
function rebuildSimpleGlyph(glyphId, contourCount, glyf) {
  const { streams } = glyf
  const { endPoints, points } = readSimplePoints(contourCount, streams)
  const instructionLength = streams.glyphs.uint255()
  const instructions = streams.instructions.bytes(instructionLength)
  const bbox = glyf.hasBbox(glyphId)
    ? [streams.bbox.i16(), streams.bbox.i16(), streams.bbox.i16(), streams.bbox.i16()]
    : computeBbox(points)
  const head = Buffer.alloc(10 + 2 * contourCount + 2)
  head.writeInt16BE(contourCount, 0)
  bbox.forEach((value, index) => head.writeInt16BE(value, 2 + 2 * index))
  endPoints.forEach((end, index) => head.writeUInt16BE(end, 10 + 2 * index))
  head.writeUInt16BE(instructionLength, 10 + 2 * contourCount)
  return Buffer.concat([head, instructions, encodePoints(points, glyf.overlaps(glyphId))])
}

/**
 * The bounding box (xMin, yMin, xMax, yMax) of a list of points.
 * @param {{ x: number, y: number }[]} points
 * @returns {number[]}
 */
function computeBbox(points) {
  if (points.length === 0) return [0, 0, 0, 0]
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/**
 * Read one composite glyph's component records from the composite stream; reports whether any
 * component asks for instructions (WE_HAVE_INSTRUCTIONS).
 * @param {Reader} composite
 * @returns {{ data: Buffer, hasInstructions: boolean }}
 */
function readCompositeData(composite) {
  const start = composite.offset
  let hasInstructions = false
  let flags
  do {
    flags = composite.u16()
    composite.u16() // glyphIndex
    composite.bytes(flags & 0x0001 ? 4 : 2)
    if (flags & 0x0008) composite.bytes(2)
    else if (flags & 0x0040) composite.bytes(4)
    else if (flags & 0x0080) composite.bytes(8)
    if (flags & 0x0100) hasInstructions = true
  } while (flags & 0x0020)
  return { data: composite.buffer.subarray(start, composite.offset), hasInstructions }
}

/**
 * Rebuild one composite glyph's glyf record (its bbox is always explicit).
 * @param {ReturnType<typeof readGlyfStreams>} glyf
 * @returns {Buffer}
 */
function rebuildCompositeGlyph(glyf) {
  const { streams } = glyf
  const { data, hasInstructions } = readCompositeData(streams.composite)
  const head = Buffer.alloc(10)
  head.writeInt16BE(-1, 0)
  for (let index = 0; index < 4; index++) head.writeInt16BE(streams.bbox.i16(), 2 + 2 * index)
  if (!hasInstructions) return Buffer.concat([head, data])
  const instructionLength = streams.glyphs.uint255()
  const length = Buffer.alloc(2)
  length.writeUInt16BE(instructionLength)
  return Buffer.concat([head, data, length, streams.instructions.bytes(instructionLength)])
}

/**
 * Reconstruct the glyf and loca tables from the transformed glyf data (§5.1-§5.3). Each glyph
 * record is padded to four bytes.
 * @param {Buffer} data
 * @returns {{ glyphs: Buffer[], indexFormat: number }}
 */
export function reconstructGlyf(data) {
  const glyf = readGlyfStreams(data)
  const glyphs = []
  for (let glyphId = 0; glyphId < glyf.numGlyphs; glyphId++) {
    const contourCount = glyf.streams.nContours.i16()
    if (contourCount === 0) glyphs.push(Buffer.alloc(0))
    else if (contourCount < 0) glyphs.push(padTo4(rebuildCompositeGlyph(glyf)))
    else glyphs.push(padTo4(rebuildSimpleGlyph(glyphId, contourCount, glyf)))
  }
  return { glyphs, indexFormat: glyf.indexFormat }
}

/**
 * Reconstruct a transformed hmtx table (§5.4), given each glyph's xMin from the glyf table.
 * @param {Buffer} data
 * @param {number} numHMetrics
 * @param {number[]} xMins
 * @returns {Buffer}
 */
export function reconstructHmtx(data, numHMetrics, xMins) {
  const reader = new Reader(data)
  const flags = reader.u8()
  const advances = Array.from({ length: numHMetrics }, () => reader.u16())
  const proportional = Array.from({ length: numHMetrics }, (_, id) =>
    flags & 1 ? itemAt(xMins, id) : reader.i16(),
  )
  const monospaced = Array.from({ length: xMins.length - numHMetrics }, (_, index) =>
    flags & 2 ? itemAt(xMins, numHMetrics + index) : reader.i16(),
  )
  const out = Buffer.alloc(4 * numHMetrics + 2 * monospaced.length)
  advances.forEach((advance, id) => {
    out.writeUInt16BE(advance, 4 * id)
    out.writeInt16BE(itemAt(proportional, id), 4 * id + 2)
  })
  monospaced.forEach((lsb, index) => out.writeInt16BE(lsb, 4 * numHMetrics + 2 * index))
  return out
}

/**
 * Each glyph's xMin, read from its glyf record (0 for an empty glyph).
 * @param {Buffer[]} glyphs
 * @returns {number[]}
 */
function glyphXMins(glyphs) {
  return glyphs.map((glyph) => (glyph.length === 0 ? 0 : glyph.readInt16BE(2)))
}

/**
 * Decode a TrueType WOFF2 file into its sfnt flavor and its tables, keyed by tag, as an sfnt holds
 * them. The glyf table's records are also returned one per glyph.
 * @param {Buffer} woff2
 * @returns {{ flavor: number, tables: Map<string, Buffer>, glyphs: Buffer[] }}
 */
export function decodeWoff2(woff2) {
  const { flavor, entries, dataOffset, compressedLength } = readDirectory(woff2)
  const stream = brotliDecompressSync(woff2.subarray(dataOffset, dataOffset + compressedLength))
  /** @type {Map<string, Buffer>} */
  const tables = new Map()
  /** @type {Map<string, { entry: DirectoryEntry, data: Buffer }>} */
  const raw = new Map()
  let offset = 0
  for (const entry of entries) {
    raw.set(entry.tag, { entry, data: stream.subarray(offset, offset + entry.dataLength) })
    offset += entry.dataLength
  }
  /** @type {Buffer[] | null} */
  let glyphs = null
  for (const { entry, data } of raw.values()) {
    if (entry.tag === 'glyf' && entry.version === 0) {
      const glyf = reconstructGlyf(data)
      glyphs = glyf.glyphs
      tables.set('glyf', Buffer.concat(glyf.glyphs))
      tables.set('loca', buildLoca(glyf.glyphs, glyf.indexFormat))
    } else if (entry.tag !== 'loca' || entry.version === 3) {
      tables.set(entry.tag, Buffer.from(data))
    }
  }
  glyphs ??= splitGlyf(tables)
  const hmtx = raw.get('hmtx')
  if (hmtx !== undefined && hmtx.entry.version === 1) {
    const numHMetrics = requireTable(tables, 'hhea').readUInt16BE(34)
    tables.set('hmtx', reconstructHmtx(hmtx.data, numHMetrics, glyphXMins(glyphs)))
  }
  return { flavor, tables, glyphs }
}

/**
 * Split an untransformed glyf table into its glyph records using loca and head.indexToLocFormat.
 * @param {Map<string, Buffer>} tables
 * @returns {Buffer[]}
 */
export function splitGlyf(tables) {
  const glyf = requireTable(tables, 'glyf')
  const loca = requireTable(tables, 'loca')
  const long = requireTable(tables, 'head').readInt16BE(50) === 1
  const count = loca.length / (long ? 4 : 2) - 1
  /**
   * Glyph `index`'s byte offset in glyf.
   * @param {number} index
   */
  const offsetAt = (index) =>
    long ? loca.readUInt32BE(4 * index) : 2 * loca.readUInt16BE(2 * index)
  return Array.from({ length: count }, (_, id) => glyf.subarray(offsetAt(id), offsetAt(id + 1)))
}
