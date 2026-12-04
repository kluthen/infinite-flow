/**
 * The music font draws only the glyphs on its list (scripts/notation-font-glyphs.json): across the
 * notation harness's corpora (every fixture phrase, among them dense phrases, triad and seventh
 * chord symbols, key signatures, rests, flags and ties; generated phrases in both clefs; the
 * controller check's note in both clefs; Jam's empty system in both clefs), every character an SVG
 * `<text>` draws in the music font is on the list, and no `<text>` asks for a bold weight (no bold
 * face is shipped). A character resolves to the music font when the text's first font family is the
 * music font and Bravura maps it; any other character falls back to the next family, as before.
 */
import { expect, test, type Page } from '@playwright/test'

import { readCmap } from '../../../scripts/notation-font/font-subset.mjs'
import { loadGlyphList } from '../../../scripts/notation-font/glyph-list.mjs'
import { requireTable } from '../../../scripts/notation-font/sfnt.mjs'
import { decodeWoff2 } from '../../../scripts/notation-font/woff2-decode.mjs'
import { MUSIC_FONT_NAMES, readEmbeddedFont } from '../../../scripts/subset-notation-font.mjs'

test.use({ baseURL: 'http://127.0.0.1:4174' })

const ONE_SYSTEM = { layout: 'one-system', heightBudgetPx: null } as const

/** Every fixture phrase the harness resolves (tests/e2e/notation-harness/fixtures.ts). */
const FIXTURES = [
  'dense',
  'denseTie',
  'simple',
  'sharps6',
  'flats5',
  'testProfilePlus2Plus1',
  'testProfilePlus21Plus12',
  'writtenSharpSideBbTenor',
  'writtenFlatSideEbAlto',
  'stemDirections',
  'myInstrumentTritoneHigher',
  'seventhsSixteenth',
  'seventhsEighth',
  'triadsSixteenth',
  'triadsEighth',
  'seventhsQuarter',
  'triadsQuarter',
] as const

/** Generated phrases: both clefs, each note density, sharp and flat keys. */
const GENERATED: readonly Readonly<Record<string, string>>[] = [
  { myClef: 'treble', density: 'Sixteenth', tonal: 'E', seed: '3' },
  { myClef: 'treble', density: 'Eighth', tonal: 'G#', seed: '5', silence: 'Breath-heavy' },
  { myClef: 'bass', density: 'Sixteenth', tonal: 'D', seed: '1' },
  { myClef: 'bass', density: 'Quarter', tonal: 'A#', seed: '2', collection: 'Minor' },
]

/** Check notes: a ledger-line low note, plain, sharp and high notes, in each clef. */
const CHECK_NOTES: readonly (readonly [number, 'treble' | 'bass'])[] = [
  [55, 'treble'],
  [61, 'treble'],
  [70, 'treble'],
  [86, 'treble'],
  [36, 'bass'],
  [49, 'bass'],
  [64, 'bass'],
]

/** The harness query for one generated phrase on a player-made instrument. */
function generatedQuery(extra: Readonly<Record<string, string>>): string {
  return new URLSearchParams({
    source: 'generated',
    width: '1800',
    myLow: extra.myClef === 'bass' ? '36' : '55',
    myHigh: extra.myClef === 'bass' ? '64' : '84',
    collection: 'Major',
    variety: 'Heavily varied',
    syncopation: 'Active displacement',
    silence: 'Conversational',
    register: 'Middle',
    ...extra,
  }).toString()
}

/**
 * One drawn `<text>`: the font-family and font-weight it gets (its own attribute or the nearest
 * ancestor's, as VexFlow sets them on the SVG root and overrides them per element) and its
 * characters.
 */
interface DrawnText {
  readonly family: string | null
  readonly weight: string | null
  readonly text: string
}

/** Every `<text>` element of the SVG markups, parsed in the page. */
async function drawnTexts(page: Page, markups: readonly string[]): Promise<DrawnText[]> {
  return page.evaluate((all) => {
    /** An attribute's value on the element or its nearest ancestor that sets it. */
    const inherited = (element: Element, name: string): string | null =>
      element.closest(`[${name}]`)?.getAttribute(name) ?? null
    return all.flatMap((markup) =>
      [...new DOMParser().parseFromString(markup, 'text/html').querySelectorAll('text')].map(
        (text) => ({
          family: inherited(text, 'font-family'),
          weight: inherited(text, 'font-weight'),
          text: text.textContent ?? '',
        }),
      ),
    )
  }, markups)
}

/** The first family of a font-family list, unquoted. */
function firstFamily(family: string): string {
  return family
    .split(',')[0]!
    .trim()
    .replace(/^["']|["']$/gu, '')
}

/** Load a harness URL and wait until it publishes a settled (ready or error) state. */
async function loadSettled(page: Page, query: string): Promise<void> {
  await page.goto(`/?${query}`)
  await page.waitForFunction(
    () => window.__notationHarness && window.__notationHarness.state !== 'pending',
  )
}

/** The markup of every SVG the corpora draw. */
async function corpusMarkup(page: Page): Promise<string[]> {
  const markup: string[] = []
  for (const query of GENERATED) {
    await loadSettled(page, generatedQuery(query))
    expect((await page.evaluate(() => window.__notationHarness)).state, String(query)).toBe('ready')
    markup.push(...(await page.$$eval('svg.staff-svg', (svgs) => svgs.map((svg) => svg.outerHTML))))
  }
  await page.goto('/?source=empty&width=1800')
  await page.waitForFunction(() => window.__notationSystems !== undefined)
  for (const fixture of FIXTURES) {
    const drawn = await page.evaluate(
      ([name, vp]) => window.__notationSystems.engravePhrase(name, 1, 1800, vp),
      [fixture, ONE_SYSTEM] as const,
    )
    markup.push(...drawn.svgs.map((svg) => svg.markup))
  }
  for (const [midi, clef] of CHECK_NOTES) {
    await page.evaluate(([note, noteClef]) => window.__notationCheckNote.engrave(note, noteClef), [
      midi,
      clef,
    ] as const)
    markup.push(await page.$eval('.check-note svg', (svg) => svg.outerHTML))
  }
  for (const [fixture, clef, range] of [
    ['sharps6', 'treble', { minMidi: 55, maxMidi: 84 }],
    ['flats5', 'bass', { minMidi: 36, maxMidi: 64 }],
  ] as const) {
    const empty = await page.evaluate(
      ([name, staffClef, written, vp]) =>
        window.__notationSystems.emptySystemMarkup(name, staffClef, written, 1800, vp),
      [fixture, clef, range, ONE_SYSTEM] as const,
    )
    expect(empty, `${fixture} empty system in ${clef}`).not.toBeNull()
    markup.push(empty!)
  }
  return markup
}

// @test-link [[module_notation_font_loading]]
test('every character drawn in the music font is on the glyph list, and no text is bold', async ({
  page,
}) => {
  test.setTimeout(60_000)
  const bravura = decodeWoff2(readEmbeddedFont('bravura'))
  const bravuraMaps = readCmap(requireTable(bravura.tables, 'cmap'))
  const listed = new Set(loadGlyphList())

  const texts = await drawnTexts(page, await corpusMarkup(page))

  expect(texts.filter((text) => text.family === null)).toEqual([])
  const musicTexts = texts.filter((text) => firstFamily(text.family!) === MUSIC_FONT_NAMES.family)
  expect(musicTexts.length).toBeGreaterThan(100)
  const drawn = new Set(
    musicTexts.flatMap((text) => [...text.text].map((char) => char.codePointAt(0)!)),
  )
  const missing = [...drawn]
    .filter((code) => bravuraMaps.has(code) && !listed.has(code))
    .map((code) => `U+${code.toString(16).toUpperCase()}`)
  expect(missing, 'drawn in the music font but not on the glyph list').toEqual([])
  const bold = texts.filter((text) => text.weight !== null && /bold|[6-9]00/u.test(text.weight))
  expect(bold).toEqual([])
})
