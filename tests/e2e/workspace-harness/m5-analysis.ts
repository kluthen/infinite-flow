// @lint-ignore-atd measurement tooling (v4.0 measurement M5, the harness's ?m5 page): it summarises timings; no business rule
/**
 * The M5 page's arithmetic, apart from the page so it stays plain functions of what was recorded:
 * summary statistics, the playing lights' expected edges from the parts' heard notes and the error
 * of each light change against them, the main-thread long tasks and their overlap with the
 * transport's audio work, the scheduler's lead, and the result as Markdown.
 */
import type { AudioWorkSpan, LongEntry, TimedSpan } from './m5-probes'

/** Count, largest magnitude, 95th-percentile magnitude, signed mean, and signed range. */
export interface Stats {
  readonly count: number
  readonly maxAbs: number
  readonly p95Abs: number
  readonly mean: number
  readonly min: number
  readonly max: number
}

/** Nearest-rank percentile `p` of `values`; NaN when there is none. */
function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] ?? Number.NaN
}

/** The statistics of `values`; null when there is none. */
export function stats(values: readonly number[]): Stats | null {
  if (values.length === 0) return null
  const magnitudes = values.map(Math.abs)
  return {
    count: values.length,
    maxAbs: Math.max(...magnitudes),
    p95Abs: percentile(magnitudes, 95),
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

/** A part note on the heard timeline, in seconds: it is heard from `at` to `until`. */
export interface HeardNote {
  readonly voice: string
  readonly at: number
  readonly until: number
}

/** A light the page turned on or off, at the heard time it did, in seconds. */
export interface LightChange {
  readonly part: string
  readonly lit: boolean
  readonly heard: number
}

/**
 * The heard times a part's light should turn on and off, from its notes: lit from a note's start,
 * held across a silence shorter than one beat, dark one beat after the last note's end (the
 * light's rule, master spec §7). Overlapping or close notes merge into one lit span.
 */
export function expectedEdges(
  notes: readonly HeardNote[],
  beatSeconds: number,
): { readonly on: number[]; readonly off: number[] } {
  const on: number[] = []
  const off: number[] = []
  let end: number | null = null
  for (const note of [...notes].sort((left, right) => left.at - right.at)) {
    if (end !== null && note.at < end) {
      end = Math.max(end, note.until + beatSeconds)
      continue
    }
    if (end !== null) off.push(end)
    on.push(note.at)
    end = note.until + beatSeconds
  }
  if (end !== null) off.push(end)
  return { on, off }
}

/** The element of `edges` nearest to `time`; null when there is none. */
function nearest(edges: readonly number[], time: number): number | null {
  let best: number | null = null
  for (const edge of edges) {
    if (best === null || Math.abs(edge - time) < Math.abs(best - time)) best = edge
  }
  return best
}

/** How far a light change may be from its edge and still count as that edge's (unmatched test). */
const MATCH_SECONDS = 0.1

/** The lights' errors against the heard notes, and the expected edges no change answered. */
export interface LightErrors {
  /** Each light change's error against its part's nearest expected edge of its kind, in ms. */
  readonly errorsMs: number[]
  /** The same errors split by kind: lights turning on, lights turning off. */
  readonly onErrorsMs: number[]
  readonly offErrorsMs: number[]
  /** Light changes for which the part had no expected edge of their kind at all. */
  readonly unexplained: number
  /** Expected edges inside the window, and those with no change of their kind within 100 ms. */
  readonly edgesExpected: number
  readonly edgesUnmatched: number
}

/**
 * The expected edges of one part inside `window` that no change of their kind in `own` came
 * within 100 ms of, and how many were looked for. An off edge with an on edge within 100 ms after
 * it (two lit spans that touch) is not looked for, nor is that on edge: the light may stay lit
 * through it or blink dark for a frame, and both follow the rule.
 */
function unmatchedEdges(
  own: readonly LightChange[],
  edges: { readonly on: readonly number[]; readonly off: readonly number[] },
  window: { readonly from: number; readonly to: number },
): { readonly expected: number; readonly unmatched: number } {
  /** Whether a lit span ending at `off` and the next starting at `on` touch. */
  const touching = (off: number, on: number): boolean => on >= off && on - off <= MATCH_SECONDS
  const on = edges.on.filter((time) => !edges.off.some((off) => touching(off, time)))
  const off = edges.off.filter((time) => !edges.on.some((start) => touching(time, start)))
  let expected = 0
  let unmatched = 0
  for (const [lit, times] of [
    [true, on],
    [false, off],
  ] as const) {
    const inside = times.filter((time) => time >= window.from && time <= window.to)
    expected += inside.length
    unmatched += inside.filter(
      (edge) =>
        !own.some((change) => change.lit === lit && Math.abs(change.heard - edge) <= MATCH_SECONDS),
    ).length
  }
  return { expected, unmatched }
}

/**
 * Compare each light change with the nearest expected edge of its part and kind (on with a note's
 * start, off with one beat after a note's end), and count the expected edges inside `window`
 * (heard seconds) that no change of their kind came within 100 ms of.
 */
export function lightErrors(
  changes: readonly LightChange[],
  notes: readonly HeardNote[],
  beatSeconds: number,
  window: { readonly from: number; readonly to: number },
): LightErrors {
  const onErrorsMs: number[] = []
  const offErrorsMs: number[] = []
  let unexplained = 0
  let edgesExpected = 0
  let edgesUnmatched = 0
  const parts = new Set([...notes.map((note) => note.voice), ...changes.map((c) => c.part)])
  for (const part of parts) {
    const edges = expectedEdges(
      notes.filter((note) => note.voice === part),
      beatSeconds,
    )
    const own = changes.filter((change) => change.part === part)
    for (const change of own) {
      const edge = nearest(change.lit ? edges.on : edges.off, change.heard)
      if (edge === null) unexplained += 1
      else (change.lit ? onErrorsMs : offErrorsMs).push((change.heard - edge) * 1000)
    }
    const { expected, unmatched } = unmatchedEdges(own, edges, window)
    edgesExpected += expected
    edgesUnmatched += unmatched
  }
  return {
    errorsMs: [...onErrorsMs, ...offErrorsMs],
    onErrorsMs,
    offErrorsMs,
    unexplained,
    edgesExpected,
    edgesUnmatched,
  }
}

/** Whether two spans on the same timeline share any instant. */
function overlaps(left: TimedSpan, right: TimedSpan): boolean {
  return left.start <= right.start + right.duration && right.start <= left.start + left.duration
}

/** Long entries of one kind: how many, the longest, and those overlapping audio work. */
export interface LongSummary {
  readonly supported: boolean
  readonly count: number
  readonly maxMs: number
  readonly audioCount: number
  readonly audioMaxMs: number
  /** The longest entry's longest script, for a long frame; empty otherwise. */
  readonly longestTopScript: string
}

/** The longest duration of `spans`; 0 when there is none. */
function longest(spans: readonly TimedSpan[]): number {
  return spans.reduce((max, span) => Math.max(max, span.duration), 0)
}

/** The entries of `type` in `entries`, summarised against `work`. */
export function longSummary(
  type: LongEntry['type'],
  supported: boolean,
  entries: readonly LongEntry[],
  work: readonly AudioWorkSpan[],
): LongSummary {
  const own = entries.filter((entry) => entry.type === type)
  const audio = own.filter((entry) => work.some((span) => overlaps(entry, span)))
  const top = [...own].sort((left, right) => right.duration - left.duration)[0]
  return {
    supported,
    count: own.length,
    maxMs: longest(own),
    audioCount: audio.length,
    audioMaxMs: longest(audio),
    longestTopScript: top?.topScript ?? '',
  }
}

/** The transport's own main-thread audio work, and the gaps between scheduler wake-ups. */
export interface AudioWorkSummary {
  readonly wakeCount: number
  readonly wakeMaxMs: number
  readonly queueCount: number
  readonly queueMaxMs: number
  readonly wakeGapMaxMs: number
  /** Wake-up gaps longer than the scheduler's 200 ms look-ahead. */
  readonly wakeGapsOverLookAhead: number
}

/** The scheduler's look-ahead window, in ms (`LOOK_AHEAD_SECONDS` in look-ahead-scheduler.ts). */
export const LOOK_AHEAD_MS = 200

/** Summarise the transport's audio work spans. */
export function audioWorkSummary(work: readonly AudioWorkSpan[]): AudioWorkSummary {
  const wakes = work.filter((span) => span.kind === 'wake')
  const queued = work.filter((span) => span.kind === 'queue-phrase')
  const gaps = wakes.slice(1).map((span, index) => span.start - wakes[index]!.start)
  return {
    wakeCount: wakes.length,
    wakeMaxMs: longest(wakes),
    queueCount: queued.length,
    queueMaxMs: longest(queued),
    wakeGapMaxMs: gaps.reduce((max, gap) => Math.max(max, gap), 0),
    wakeGapsOverLookAhead: gaps.filter((gap) => gap > LOOK_AHEAD_MS).length,
  }
}

/** A sound the transport scheduled: when it sounds and the audio clock's time at the call. */
export interface ScheduledSound {
  readonly at: number
  readonly scheduledAt: number
}

/** The scheduler's lead: how far ahead of its time each sound was scheduled. */
export interface SchedulerLead {
  readonly count: number
  readonly minLeadMs: number
  /** Sounds scheduled at or after their own time: they start late or clipped. */
  readonly late: number
}

/** The lead of `sounds`, in ms; null when there is none. */
export function schedulerLead(sounds: readonly ScheduledSound[]): SchedulerLead | null {
  if (sounds.length === 0) return null
  const leads = sounds.map((sound) => (sound.at - sound.scheduledAt) * 1000)
  return {
    count: leads.length,
    minLeadMs: Math.min(...leads),
    late: leads.filter((lead) => lead <= 0).length,
  }
}

/** A row of the result table. */
export interface ResultRow {
  readonly metric: string
  readonly measured: string
  readonly target: string
  readonly verdict: 'pass' | 'FAIL' | 'n/a'
}

/** `value` in ms with one decimal. */
export function ms(value: number): string {
  return `${value.toFixed(1)} ms`
}

/** The statistics as `max |x| · p95 |x| · mean x (n)`, or a no-sample note. */
export function statsText(summary: Stats | null): string {
  if (summary === null) return 'no sample'
  return (
    `max ${ms(summary.maxAbs)} · p95 ${ms(summary.p95Abs)} · mean ${ms(summary.mean)} ` +
    `(range ${ms(summary.min)} to ${ms(summary.max)}, n = ${summary.count})`
  )
}

/** The verdict of `summary` against `boundMs` on its largest magnitude. */
export function boundVerdict(summary: Stats | null, boundMs: number): ResultRow['verdict'] {
  if (summary === null) return 'n/a'
  return summary.maxAbs <= boundMs ? 'pass' : 'FAIL'
}

/** Escape a table cell's pipes. */
function cell(text: string): string {
  return text.replaceAll('|', '\\|')
}

/** The result as Markdown: a title, the table, then the context lines as a list. */
export function markdownReport(
  title: string,
  rows: readonly ResultRow[],
  context: readonly string[],
): string {
  return [
    `### ${title}`,
    '',
    '| Metric | Measured | Target | Verdict |',
    '| --- | --- | --- | --- |',
    ...rows.map(
      (row) =>
        `| ${cell(row.metric)} | ${cell(row.measured)} | ${cell(row.target)} | ${row.verdict} |`,
    ),
    '',
    ...context.map((line) => `- ${line}`),
    '',
  ].join('\n')
}
