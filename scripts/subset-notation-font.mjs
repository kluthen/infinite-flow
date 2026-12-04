/**
 * Builds the notation fonts the engraver loads as files (src/notation/fonts/), from the WOFF2 data
 * the installed `vexflow` package embeds (build/esm/src/fonts/*.js), with Node built-ins only:
 *
 * - notation-music.woff2: a glyph subset of Bravura keeping .notdef, the glyphs of every code
 *   point in scripts/notation-font-glyphs.json and their composite components; every other glyph
 *   is emptied, glyph IDs, cmap, metrics and the other tables are kept. Bravura is a Reserved Font
 *   Name under the SIL OFL 1.1, so the subset is renamed "Infinite Flow Music" (PostScript
 *   InfiniteFlowMusic); copyright and licence records stay.
 * - academico.woff2: Academico regular, byte for byte as VexFlow ships it.
 * - OFL-Bravura.txt, OFL-Academico.txt: each font's licence text, from its name table.
 *
 * Usage: `npm run fonts:notation`, after editing the glyph list or upgrading VexFlow; the output is
 * committed, never built at build time.
 */
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { keptGlyphIds, readCmap, readNames, subsetTables } from './notation-font/font-subset.mjs'
import { loadGlyphList } from './notation-font/glyph-list.mjs'
import { buildSfnt, encodeWoff2, requireTable } from './notation-font/sfnt.mjs'
import { decodeWoff2 } from './notation-font/woff2-decode.mjs'

/** The family and PostScript names the music-font subset carries. */
export const MUSIC_FONT_NAMES = { family: 'Infinite Flow Music', postScript: 'InfiniteFlowMusic' }

/** Where the generated font files and licence texts are written. */
export const FONTS_DIRECTORY = fileURLToPath(new URL('../src/notation/fonts/', import.meta.url))

/** The licence record of a name table (ID 13, licence description). */
const LICENCE_NAME_ID = 13

/**
 * The `vexflow` package directory, resolved from its core entry the way Node resolves imports.
 * @returns {string}
 */
function vexflowDirectory() {
  const entry = fileURLToPath(import.meta.resolve('vexflow/core'))
  return join(dirname(entry), '..', '..', '..')
}

/**
 * The WOFF2 bytes VexFlow embeds as a base64 data URL in build/esm/src/fonts/<name>.js.
 * @param {'bravura' | 'academico'} name
 * @returns {Buffer}
 */
export function readEmbeddedFont(name) {
  const source = readFileSync(join(vexflowDirectory(), 'build/esm/src/fonts', `${name}.js`), 'utf8')
  const base64 = /base64,([A-Za-z0-9+/=]+)/.exec(source)?.[1]
  if (base64 === undefined) throw new Error(`no base64 font data in vexflow's ${name}.js`)
  return Buffer.from(base64, 'base64')
}

/**
 * Subset and rename the embedded Bravura to the listed code points.
 * @param {readonly number[]} codePoints
 * @returns {{ woff2: Buffer, keptGlyphs: number, totalGlyphs: number, absent: number[] }}
 */
export function buildMusicFont(codePoints) {
  const { flavor, tables, glyphs } = decodeWoff2(readEmbeddedFont('bravura'))
  const cmap = readCmap(requireTable(tables, 'cmap'))
  const keep = keptGlyphIds(glyphs, cmap, codePoints)
  const subset = subsetTables(tables, glyphs, keep, MUSIC_FONT_NAMES)
  buildSfnt(flavor, subset)
  return {
    woff2: encodeWoff2(flavor, subset),
    keptGlyphs: keep.size,
    totalGlyphs: glyphs.length,
    absent: codePoints.filter((code) => !cmap.has(code)),
  }
}

/**
 * A font's licence text (name ID 13, Windows record first), with Unix line endings.
 * @param {Buffer} woff2
 * @returns {string}
 */
function licenceText(woff2) {
  const records = readNames(requireTable(decodeWoff2(woff2).tables, 'name'))
  const licence =
    records.find((record) => record.nameID === LICENCE_NAME_ID && record.platformID === 3) ??
    records.find((record) => record.nameID === LICENCE_NAME_ID)
  if (licence === undefined) throw new Error('font has no licence record (name ID 13)')
  return `${licence.text.replace(/\r\n?/g, '\n').trimEnd()}\n`
}

/**
 * The two licence files: each font's OFL text, the Bravura one prefixed by the statement that
 * notation-music.woff2 is a renamed, modified subset of it.
 * @param {Buffer} bravura
 * @param {Buffer} academico
 * @returns {{ bravura: string, academico: string }}
 */
export function licenceFiles(bravura, academico) {
  const subsetNote = [
    'notation-music.woff2 is a Modified Version of the Bravura font, Copyright (c) Steinberg Media',
    'Technologies GmbH: a subset holding only the glyphs listed in scripts/notation-font-glyphs.json,',
    'made by scripts/subset-notation-font.mjs. As "Bravura" is a Reserved Font Name, the Modified',
    `Version is renamed "${MUSIC_FONT_NAMES.family}" (condition 3 of the licence below).`,
  ].join('\n')
  const academicoNote = 'academico.woff2 is the Academico font as VexFlow ships it, unmodified.'
  return {
    bravura: `${subsetNote}\n\n${licenceText(bravura)}`,
    academico: `${academicoNote}\n\n${licenceText(academico)}`,
  }
}

/** Write the fonts and licence texts to src/notation/fonts/ and print what was kept. */
function main() {
  const codePoints = loadGlyphList()
  const music = buildMusicFont(codePoints)
  const academico = readEmbeddedFont('academico')
  const licences = licenceFiles(readEmbeddedFont('bravura'), academico)
  mkdirSync(FONTS_DIRECTORY, { recursive: true })
  writeFileSync(join(FONTS_DIRECTORY, 'notation-music.woff2'), music.woff2)
  writeFileSync(join(FONTS_DIRECTORY, 'academico.woff2'), academico)
  writeFileSync(join(FONTS_DIRECTORY, 'OFL-Bravura.txt'), licences.bravura)
  writeFileSync(join(FONTS_DIRECTORY, 'OFL-Academico.txt'), licences.academico)
  console.log(`kept ${music.keptGlyphs} of ${music.totalGlyphs} glyphs`)
  console.log(`notation-music.woff2: ${music.woff2.length} bytes`)
  console.log(`academico.woff2: ${academico.length} bytes`)
  if (music.absent.length > 0) {
    const listed = music.absent.map((code) => code.toString(16).toUpperCase()).join(' ')
    console.log(`listed code points absent from Bravura (${music.absent.length}): ${listed}`)
  }
}

// Runs only when this file is the Node entry point, so the unit test can import its functions.
if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main()
}
