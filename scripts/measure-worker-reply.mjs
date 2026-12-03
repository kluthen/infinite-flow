import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { runnerImport } from 'vite'

/**
 * M6: the bytes of the generation worker's serialised reply. For each of the 324 rhythm settings
 * in a fixed order, one generate request (seed 1) goes through the worker's request handler over
 * one shared rhythm-domain memo, and the reply the worker entry posts (`toGenerationWorkerReply`)
 * is serialised to JSON. Reports the heaviest and the median setting's reply in bytes, and
 * the characters of candidate identity strings left in the heaviest reply.
 * Tooling only: nothing in the app reads it.
 *
 * usage: node scripts/measure-worker-reply.mjs [--out <file>]
 */

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC = join(REPO_ROOT, 'src')
const ENTRY_ID = 'virtual:measure-worker-reply'
const RESOLVED_ENTRY_ID = `\0${ENTRY_ID}`
/** One entry module re-exporting every source module the script uses, so they share one graph. */
const ENTRY_SOURCE = [
  "export * from '@/domain/controls/generation-controls'",
  "export { OFF_CHORD_FAMILIES } from '@/domain/chords/chord-families'",
  "export { NEUTRAL_FIGURE_LEVELS } from '@/domain/figures/figure-levels'",
  "export { createGenerationIntent } from '@/domain/generation/generation-intent'",
  "export { makeRequestId } from '@/domain/generation/generation-request'",
  "export { generatePhrase } from '@/domain/generation/orchestration/generation-orchestrator'",
  "export { createCanonicalRhythmDomainMemo } from '@/domain/generation/orchestration/canonical-rhythm-domain'",
  "export { handleGenerationWorkerRequest } from '@/generation-worker/generation-worker-handler'",
  "export { toGenerationWorkerReply } from '@/generation-worker/generation-worker-protocol'",
  "export { makeSeed } from '@/domain/random/seed'",
].join('\n')

/** @type {import('vite').InlineConfig} */
const LOAD_CONFIG = {
  configFile: false,
  logLevel: 'silent',
  resolve: { alias: { '@': SRC } },
  plugins: [
    {
      name: 'measure-worker-reply-entry',
      resolveId: (id) => (id === ENTRY_ID ? RESOLVED_ENTRY_ID : undefined),
      load: (id) => (id === RESOLVED_ENTRY_ID ? ENTRY_SOURCE : undefined),
    },
  ],
}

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
 * The characters of every `identity` or `*Identity` string field anywhere in a value.
 * @param {unknown} value
 * @returns {number}
 */
function identityChars(value) {
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + identityChars(item), 0)
  if (value === null || typeof value !== 'object') return 0
  let sum = 0
  for (const [key, field] of Object.entries(value)) {
    if (typeof field === 'string' && (key === 'identity' || key.endsWith('Identity')))
      sum += field.length
    else sum += identityChars(field)
  }
  return sum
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

/**
 * The serialised reply to one setting's generate request, in bytes, with its outcome kind and
 * the identity characters it holds.
 * @param {any} m the loaded entry module
 * @param {any} memo
 * @param {Record<string, string>} setting
 * @param {string} name
 * @returns {{ outcomeKind: string, bytes: number, identityChars: number }}
 */
function visit(m, memo, setting, name) {
  const intent = m.createGenerationIntent({
    requestId: m.makeRequestId(`m6-${name}`),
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
  const response = m.toGenerationWorkerReply(
    m.handleGenerationWorkerRequest(
      { type: 'generate', id: 1, intent },
      (/** @type {unknown} */ i) => m.generatePhrase(i, { rhythmDomainMemo: memo }),
    ),
  )
  const json = JSON.stringify(response)
  return {
    outcomeKind: response.type === 'outcome' ? response.outcome.kind : 'crash',
    bytes: Buffer.byteLength(json, 'utf8'),
    identityChars: identityChars(response),
  }
}

async function main() {
  const out = parseOut(process.argv.slice(2))
  const { module: m } = await runnerImport(ENTRY_ID, LOAD_CONFIG)
  const memo = m.createCanonicalRhythmDomainMemo()
  const grid = settingGrid(m)
  const rows = []
  for (const setting of grid) {
    const name = `${setting.noteDensity}-${setting.rhythmicVariety}-${setting.silenceDensity}-${setting.syncopation}-${setting.tensionArc}`
    rows.push({ setting: name, ...visit(m, memo, setting, name) })
    process.stderr.write(`\r${rows.length}/${grid.length}`)
  }
  process.stderr.write('\n')
  const sorted = [...rows].sort((a, b) => a.bytes - b.bytes)
  const heaviest = sorted.at(-1)
  const median = sorted[Math.floor((sorted.length - 1) / 2)]
  if (heaviest === undefined || median === undefined) throw new Error('No rhythm setting visited.')
  process.stdout.write(
    [
      `settings: ${rows.length}`,
      `heaviest: ${heaviest.bytes} B, ${heaviest.identityChars} identity characters (${heaviest.setting}, ${heaviest.outcomeKind})`,
      `median: ${median.bytes} B, ${median.identityChars} identity characters (${median.setting}, ${median.outcomeKind})`,
      `M6 heaviest ${heaviest.bytes} B, median ${median.bytes} B`,
      '',
    ].join('\n'),
  )
  if (out !== null) {
    writeFileSync(out, `${JSON.stringify({ rows }, null, 2)}\n`)
    process.stdout.write(`per-setting table: ${out}\n`)
  }
  return 0
}

try {
  process.exitCode = await main()
} catch (error) {
  process.stderr.write(
    `measure-worker-reply: unexpected error\n${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  )
  process.exitCode = 1
}
