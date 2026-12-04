/**
 * ensureNotationFonts(): nothing is fetched when the engraver module is evaluated; the first call
 * registers both font files through the FontFace API and points VexFlow at their families; later
 * calls share that wait; a failed load gives the typed, retryable notation_font_unavailable error
 * and a retry fetches again. FontFace and document.fonts are faked, as Node has neither.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** One FontFace the engraver constructed: its family, source and descriptors. */
interface FakeFace {
  readonly family: string
  readonly source: string
  readonly descriptors: Readonly<Record<string, string>>
}

const faces: FakeFace[] = []
let loadFails = false
let checkResult = true

/** A stand-in for the browser's FontFace: records itself and loads (or fails) at once. */
class FakeFontFace implements FakeFace {
  constructor(
    readonly family: string,
    readonly source: string,
    readonly descriptors: Readonly<Record<string, string>>,
  ) {
    faces.push(this)
  }

  /** Resolve with this face, or reject as a failed fetch does when `loadFails` is set. */
  load(): Promise<this> {
    return loadFails ? Promise.reject(new Error('NetworkError')) : Promise.resolve(this)
  }
}

beforeEach(() => {
  faces.length = 0
  loadFails = false
  checkResult = true
  vi.resetModules()
  vi.stubGlobal('FontFace', FakeFontFace)
  vi.stubGlobal('document', {
    fonts: { add: vi.fn(), ready: Promise.resolve(), check: vi.fn(() => checkResult) },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// @test-link [[module_notation_font_loading]]
describe('ensureNotationFonts', () => {
  it('fetches nothing until first called, then registers both font files and their families', async () => {
    const engraver = await import('@/notation/vexflow-engraver')
    const { VexFlow } = await import('vexflow/core')
    expect(faces).toEqual([])

    await engraver.ensureNotationFonts()

    expect(faces.map((face) => [face.family, face.descriptors])).toEqual([
      ['Infinite Flow Music', { display: 'block' }],
      ['Academico', { display: 'swap' }],
    ])
    expect(faces[0]!.source).toMatch(/notation-music\.woff2/)
    expect(faces[1]!.source).toMatch(/academico\.woff2/)
    expect(VexFlow.getFonts()).toEqual(['Infinite Flow Music', 'Academico'])
  })

  it('shares one wait between calls', async () => {
    const engraver = await import('@/notation/vexflow-engraver')

    await Promise.all([engraver.ensureNotationFonts(), engraver.ensureNotationFonts()])
    await engraver.ensureNotationFonts()

    expect(faces).toHaveLength(2)
  })

  it('fails with notation_font_unavailable and fetches again on retry', async () => {
    const engraver = await import('@/notation/vexflow-engraver')
    loadFails = true

    await expect(engraver.ensureNotationFonts()).rejects.toMatchObject({
      kind: 'NotationError',
      code: 'notation_font_unavailable',
    })
    loadFails = false
    await engraver.ensureNotationFonts()

    expect(faces).toHaveLength(4)
  })

  it('fails with notation_font_unavailable when the browser does not report a family available', async () => {
    const engraver = await import('@/notation/vexflow-engraver')
    checkResult = false

    await expect(engraver.ensureNotationFonts()).rejects.toMatchObject({
      kind: 'NotationError',
      code: 'notation_font_unavailable',
    })
  })
})
