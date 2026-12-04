/**
 * The notation harness's per-system engraving hook, published as `window.__notationSystems`: it
 * draws a fixture phrase on the real engraver module (fonts loaded) either whole, through
 * `engraveWrittenPhrase` into a top and a bottom host, or one system part at a time, through
 * `engravePhraseSystem` into one host, and returns serialisable snapshots of what was drawn: the
 * reported geometry, and each SVG's size, normalised markup (VexFlow's per-element `autoN` ids
 * renamed in order of appearance, since they count every element ever created on the page), note
 * ids, measure-slot indices and each slot's drawn notehead x positions, plus the reported measure
 * anchors and the fixture's event count per measure. `chordSymbolGeometry` draws a fixture whole
 * the same way and reports where each drawn chord symbol lies against its measure's closing
 * barline. `emptySystemMarkup` draws Jam's empty system with a fixture's key signature, in a given
 * clef and written range, and returns its SVG markup. Hosts are scratch elements laid out on the
 * page, so the engraver's bounds check can measure them, and removed once read.
 */
import type { WrittenPhrase } from '@/domain/notation/written-phrase-types'
import type { MeasureAnchors } from '@/notation/engraving-anchors'
import { NotationError } from '@/notation/notation-error'
import type { VexflowEngraverModule } from '@/notation/vexflow-engraver-loader'
import { resolveFixture } from './fixtures'

/** Create a laid-out scratch host on the page, so drawn SVGs have real boxes. */
export function scratchHost(): HTMLElement {
  const host = document.createElement('div')
  host.className = 'notation-systems-scratch'
  document.body.append(host)
  return host
}

/** Rename VexFlow's `autoN` element ids in order of first appearance, so markup compares. */
function normalisedMarkup(svg: SVGSVGElement): string {
  const names = new Map<string, string>()
  return svg.outerHTML.replace(/auto\d+/gu, (id) => {
    const known = names.get(id)
    if (known !== undefined) return known
    const name = `id${names.size}`
    names.set(id, name)
    return name
  })
}

/** Snapshot one drawn system SVG in a serialisable form. */
function svgSnapshot(svg: SVGSVGElement): NotationHarnessSvgSnapshot {
  const slots = [...svg.querySelectorAll('g.measure-slot')]
  return {
    width: svg.getAttribute('width'),
    height: svg.getAttribute('height'),
    viewBox: svg.getAttribute('viewBox'),
    markup: normalisedMarkup(svg),
    noteIds: [
      ...new Set(
        [...svg.querySelectorAll('[data-note-id]')].map((el) => el.getAttribute('data-note-id')!),
      ),
    ],
    measureIndices: slots.map((slot) => Number(slot.getAttribute('data-measure-index'))),
    systemIndices: slots.map((slot) => Number(slot.getAttribute('data-system-index'))),
    noteheadXs: slots.map(noteheadXs),
  }
}

/**
 * The drawn `x` of each stave note's notehead (or rest) glyph in one measure slot, in
 * drawing order: the first text of its `g.vf-notehead` group, which VexFlow draws first.
 */
// @test-link [[module_notation_engraving_anchors]]
function noteheadXs(slot: Element): number[] {
  return [...slot.querySelectorAll('g.vf-stavenote')].map((note) => {
    const text = note.querySelector('g.vf-notehead text')
    if (text === null) throw new Error('A drawn stave note has no notehead text.')
    return Number(text.getAttribute('x'))
  })
}

/** Snapshot reported measure anchors in a serialisable form. */
// @test-link [[module_notation_engraving_anchors]]
function anchorsSnapshot(anchors: readonly MeasureAnchors[]): NotationHarnessMeasureAnchors[] {
  return anchors.map(({ measureIndex, systemIndex, eventStartsPx, barlinePx }) => ({
    measureIndex,
    systemIndex,
    eventStartsPx: [...eventStartsPx],
    barlinePx,
  }))
}

/**
 * Each chord symbol drawn in one system SVG, in document order: the measure slot holding
 * it, its text content, its horizontal extent in CSS px from the SVG's left edge (its box as the
 * browser lays it out) and each of its `<text>` runs, in drawing order, with the font size and
 * baseline (`y`) it was drawn at.
 */
function drawnChordSymbols(svg: SVGSVGElement): NotationHarnessChordSymbolBox[] {
  const svgLeft = svg.getBoundingClientRect().left
  return [...svg.querySelectorAll('g.measure-slot')].flatMap((slot) =>
    [...slot.querySelectorAll('g.vf-chordsymbol')].map((symbol) => {
      const box = symbol.getBoundingClientRect()
      return {
        measureIndex: Number(slot.getAttribute('data-measure-index')),
        systemIndex: Number(slot.getAttribute('data-system-index')),
        text: symbol.textContent ?? '',
        leftPx: box.left - svgLeft,
        rightPx: box.right - svgLeft,
        runs: [...symbol.querySelectorAll('text')].map((run) => ({
          text: run.textContent ?? '',
          fontSize: run.getAttribute('font-size'),
          y: run.getAttribute('y'),
        })),
      }
    }),
  )
}

/** A phrase's event count (notes and rests) per measure, in phrase order. */
function eventCounts(phrase: WrittenPhrase): number[] {
  return phrase.measures.map((measure) => measure.events.length)
}

/** Describe a thrown value in a serialisable form, keeping a NotationError's code. */
function thrownSnapshot(error: unknown): NotationHarnessThrown {
  return {
    name: error instanceof Error ? error.name : typeof error,
    code: error instanceof NotationError ? error.code : null,
    message: error instanceof Error ? error.message : String(error),
  }
}

/** Build the `window.__notationSystems` hook on the engraver `readyEngraver` loads. */
// @test-link [[module_session_rolling_display]]
export function notationSystemsHook(
  readyEngraver: () => Promise<VexflowEngraverModule>,
): NotationHarnessSystems {
  return {
    async engravePhrase(fixtureName, phraseNumber, containerWidthPx, viewport) {
      const engraver = await readyEngraver()
      const hosts = [scratchHost(), scratchHost()] as const
      const phrase = resolveFixture(fixtureName)
      try {
        const score = engraver.engraveWrittenPhrase(
          hosts,
          phrase,
          phraseNumber,
          containerWidthPx,
          viewport,
        )
        return {
          staffSpacePx: score.staffSpacePx,
          widthPx: score.widthPx,
          heightPx: score.heightPx,
          positionBlockPx: score.positionBlockPx,
          requiredUnits: score.requiredUnits,
          measureBoxes: score.measureBoxes.map((box) => ({ x: box.x, width: box.width })),
          measureAnchors: anchorsSnapshot(score.measureAnchors),
          measureEventCounts: eventCounts(phrase),
          svgs: score.svgs.map(svgSnapshot),
        }
      } finally {
        for (const host of hosts) host.remove()
      }
    },
    async engravePart(fixtureName, phraseNumber, part, containerWidthPx, viewport) {
      const engraver = await readyEngraver()
      const host = scratchHost()
      const phrase = resolveFixture(fixtureName)
      try {
        const system = engraver.engravePhraseSystem(
          host,
          phrase,
          phraseNumber,
          part,
          containerWidthPx,
          viewport,
        )
        return {
          staffSpacePx: system.staffSpacePx,
          widthPx: system.widthPx,
          heightPx: system.heightPx,
          positionBlockPx: system.positionBlockPx,
          requiredUnits: system.requiredUnits,
          measureBoxes: system.measureBoxes.map((box) => ({ x: box.x, width: box.width })),
          measureAnchors: anchorsSnapshot(system.measureAnchors),
          measureEventCounts: eventCounts(phrase),
          svg: svgSnapshot(system.svg),
          hostChildCount: host.childElementCount,
          hostHoldsSvg: host.contains(system.svg),
        }
      } finally {
        host.remove()
      }
    },
    async chordSymbolGeometry(fixtureName, containerWidthPx, viewport) {
      const engraver = await readyEngraver()
      const hosts = [scratchHost(), scratchHost()] as const
      try {
        const score = engraver.engraveWrittenPhrase(
          hosts,
          resolveFixture(fixtureName),
          1,
          containerWidthPx,
          viewport,
        )
        return {
          staffSpacePx: score.staffSpacePx,
          requiredUnits: score.requiredUnits,
          symbols: score.svgs.flatMap(drawnChordSymbols),
          barlines: score.measureAnchors.map(({ measureIndex, systemIndex, barlinePx }) => ({
            measureIndex,
            systemIndex,
            barlinePx,
          })),
        }
      } finally {
        for (const host of hosts) host.remove()
      }
    },
    async engravePartFailure(fixtureName, phraseNumber, part, containerWidthPx, viewport) {
      const engraver = await readyEngraver()
      const host = scratchHost()
      const sentinel = document.createElement('span')
      host.append(sentinel)
      try {
        engraver.engravePhraseSystem(
          host,
          resolveFixture(fixtureName),
          phraseNumber,
          part,
          containerWidthPx,
          viewport,
        )
        return { thrown: null, hostChildCount: host.childElementCount, sentinelKept: true }
      } catch (error) {
        return {
          thrown: thrownSnapshot(error),
          hostChildCount: host.childElementCount,
          sentinelKept: sentinel.parentElement === host,
        }
      } finally {
        host.remove()
      }
    },
    async emptySystemMarkup(fixtureName, clef, writtenRange, containerWidthPx, viewport) {
      const engraver = await readyEngraver()
      const host = scratchHost()
      const staff = {
        rangeInClef: { writtenRange, clef },
        signature: resolveFixture(fixtureName).key.signature,
      }
      try {
        const drawn = engraver.engraveEmptySystem(host, staff, containerWidthPx, viewport)
        return drawn.kind === 'engraved' ? drawn.svg.outerHTML : null
      } finally {
        host.remove()
      }
    },
  }
}
