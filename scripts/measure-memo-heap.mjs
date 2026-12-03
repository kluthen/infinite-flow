import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { runnerImport } from 'vite'

/**
 * M5: the generation worker's retained heap once every rhythm setting has been visited. One fresh
 * canonical-rhythm-domain memo serves `generatePhrase` (seed 1) for each of the 324 rhythm
 * settings in a fixed order, so the memo entries and the per-domain derived caches are all built.
 * After each setting the heap is read after two forced collections, and the setting's retained
 * delta, the memo size and its domain's candidate count and identity characters are recorded.
 * Tooling only: nothing in the app reads it.
 *
 * usage: node --expose-gc scripts/measure-memo-heap.mjs [--out <file>]
 */

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC = join(REPO_ROOT, 'src')
const ENTRY_ID = 'virtual:measure-memo-heap'
const RESOLVED_ENTRY_ID = `\0${ENTRY_ID}`
/** One entry module re-exporting every source module the script uses, so they share one graph. */
const ENTRY_SOURCE = [
  "export * from '@/domain/controls/generation-controls'",
  "export { OFF_CHORD_FAMILIES } from '@/domain/chords/chord-families'",
  "export { NEUTRAL_FIGURE_LEVELS } from '@/domain/figures/figure-levels'",
  "export { createGenerationIntent } from '@/domain/generation/generation-intent'",
  "export { makeRequestId } from '@/domain/generation/generation-request'",
  "export { generatePhrase, rhythmDomainInputOf } from '@/domain/generation/orchestration/generation-orchestrator'",
  "export { createCanonicalRhythmDomainMemo } from '@/domain/generation/orchestration/canonical-rhythm-domain'",
  "export { makeSeed } from '@/domain/random/seed'",
].join('\n')

/** @type {import('vite').InlineConfig} */
const LOAD_CONFIG = {
  configFile: false,
  logLevel: 'silent',
  resolve: { alias: { '@': SRC } },
  plugins: [
    {
      name: 'measure-memo-heap-entry',
      resolveId: (id) => (id === ENTRY_ID ? RESOLVED_ENTRY_ID : undefined),
      load: (id) => (id === RESOLVED_ENTRY_ID ? ENTRY_SOURCE : undefined),
    },
  ],
}

const MIB = 1024 * 1024

/**
 * The output path from `--out <file>`, or null; crashes on any other argument.
 * @param {readonly string[]} args
 * @returns {string | null}
 */
function parseOut(args) {
  let out = null
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg !== '--out') throw new Error(`Unknown argument ${arg}. usage: [--out <file>]`)
    const value = args[++index]
    if (value === undefined || value.startsWith('--')) throw new Error('--out needs a file.')
    out = resolve(value)
  }
  return out
}

/**
 * Heap used after two forced full collections.
 * @param {() => void} gc
 * @returns {number}
 */
function settledHeap(gc) {
  gc()
  gc()
  return process.memoryUsage().heapUsed
}

/**
 * MiB with one decimal.
 * @param {number} bytes
 * @returns {string}
 */
function mib(bytes) {
  return (bytes / MIB).toFixed(1)
}

/**
 * The candidate count and summed identity length of one domain; zeros for a no-plan result.
 * @param {{ kind: string, candidates?: readonly { identity: string }[] }} domain
 * @returns {{ kind: string, candidates: number, identityChars: number }}
 */
function domainShape(domain) {
  if (domain.kind !== 'canonical_rhythm_domain' || domain.candidates === undefined) {
    return { kind: domain.kind, candidates: 0, identityChars: 0 }
  }
  let identityChars = 0
  for (const candidate of domain.candidates) identityChars += candidate.identity.length
  return { kind: domain.kind, candidates: domain.candidates.length, identityChars }
}

/**
 * Visit one rhythm setting on the shared memo and return its shape and outcome kind; keeps no
 * reference to the domain or the outcome.
 * @param {any} m the loaded entry module
 * @param {any} memo
 * @param {Record<string, string>} setting
 * @param {string} name
 * @returns {{ outcomeKind: string, kind: string, candidates: number, identityChars: number }}
 */
function visit(m, memo, setting, name) {
  const intent = m.createGenerationIntent({
    requestId: m.makeRequestId(`m5-${name}`),
    seed: m.makeSeed(1),
    controls: m.makeGenerationControls({
      tempo: 90,
      tonalCenter: 'C',
      collection: 'Major',
      harmonicMotion: 'Gentle diatonic',
      tension: setting.tensionArc,
      noteDensity: setting.noteDensity,
      rhythmicVariety: setting.rhythmicVariety,
      syncopation: setting.syncopation,
      silenceDensity: setting.silenceDensity,
      contour: 'Arch',
      register: 'Middle',
      leapiness: 'Shaped',
      arpeggioChaos: 'Predictable',
      instrumentProfileId: 'bb-tenor',
    }),
    figureLevels: m.NEUTRAL_FIGURE_LEVELS,
    chordFamilies: m.OFF_CHORD_FAMILIES,
  })
  const outcomeKind = m.generatePhrase(intent, { rhythmDomainMemo: memo }).kind
  const shape = domainShape(memo.lookup(m.rhythmDomainInputOf(intent)))
  return { outcomeKind, ...shape }
}

/**
 * Every rhythm setting in a fixed order: note density outermost, tension arc innermost.
 * @param {any} m
 * @returns {Record<string, string>[]}
 */
function settingGrid(m) {
  /** @type {[string, readonly string[]][]} */
  const axes = [
    ['noteDensity', m.NOTE_DENSITIES],
    ['rhythmicVariety', m.RHYTHMIC_VARIETIES],
    ['silenceDensity', m.SILENCE_DENSITIES],
    ['syncopation', m.SYNCOPATIONS],
    ['tensionArc', m.TENSION_ARCS],
  ]
  /** @type {Record<string, string>[]} */
  let grid = [{}]
  for (const [name, values] of axes) {
    grid = grid.flatMap((setting) => values.map((value) => ({ ...setting, [name]: value })))
  }
  return grid
}

async function main() {
  const gc = globalThis.gc
  if (typeof gc !== 'function') {
    process.stderr.write(
      'measure-memo-heap: global.gc is missing; run with node --expose-gc (npm run measure:memo-heap).\n',
    )
    return 1
  }
  const out = parseOut(process.argv.slice(2))
  const { module: m } = await runnerImport(ENTRY_ID, LOAD_CONFIG)
  const memo = m.createCanonicalRhythmDomainMemo()
  const grid = settingGrid(m)

  const baseline = settledHeap(gc)
  let previous = baseline
  let peak = baseline
  const rows = []
  for (const setting of grid) {
    const name = `${setting.noteDensity}-${setting.rhythmicVariety}-${setting.silenceDensity}-${setting.syncopation}-${setting.tensionArc}`
    const shape = visit(m, memo, setting, name)
    const heapBeforeGc = process.memoryUsage().heapUsed
    const heap = settledHeap(gc)
    peak = Math.max(peak, heapBeforeGc, heap)
    rows.push({
      setting: name,
      bytesDelta: heap - previous,
      heapUsed: heap,
      heapBeforeGc,
      memoSize: memo.size(),
      ...shape,
    })
    previous = heap
    process.stderr.write(`\r${rows.length}/${grid.length} ${mib(heap)} MiB`)
  }
  process.stderr.write('\n')

  const final = previous
  const largest = rows.reduce((best, row) => (row.bytesDelta > best.bytesDelta ? row : best))
  process.stdout.write(
    [
      `settings visited: ${rows.length}, memo size: ${memo.size()}`,
      `baseline heap: ${mib(baseline)} MiB`,
      `final heap: ${mib(final)} MiB`,
      `peak heap (highest reading, before or after gc): ${mib(peak)} MiB`,
      `memo-retained (final - baseline): ${mib(final - baseline)} MiB`,
      `largest single delta: ${mib(largest.bytesDelta)} MiB (${largest.setting})`,
      `M5 ${mib(final - baseline)} MiB retained, peak ${mib(peak)} MiB, largest entry ${mib(largest.bytesDelta)} MiB (${largest.setting})`,
      '',
    ].join('\n'),
  )
  if (out !== null) {
    writeFileSync(out, `${JSON.stringify({ baseline, final, peak, rows }, null, 2)}\n`)
    process.stdout.write(`per-setting table: ${out}\n`)
  }
  return 0
}

try {
  process.exitCode = await main()
} catch (error) {
  process.stderr.write(
    `measure-memo-heap: unexpected error\n${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  )
  process.exitCode = 1
}
