// @lint-ignore-atd measurement tooling (v4.0 measurement M5, the harness's ?m5 page): it judges timings; no business rule
/**
 * The M5 page's result: from what one measured run recorded, the table's rows (each judged against
 * M5's bounds: 20 ms for the playhead and the lights, 50 ms for audio's main-thread tasks, no
 * underrun) and the context lines, and the whole as Markdown for the `Copy results` button.
 */
import {
  audioWorkSummary,
  boundVerdict,
  lightErrors,
  longSummary,
  markdownReport,
  ms,
  schedulerLead,
  stats,
  statsText,
  LOOK_AHEAD_MS,
  type ResultRow,
} from './m5-analysis'
import type { AudioWorkSpan, ContextStateChange, LongEntry } from './m5-probes'
import type { Recorded } from './m5-recorders'

/** M5's bound on the playhead and on the lights, in ms (master spec §9.1, §13 items 6 and 7). */
export const PLAYHEAD_BOUND_MS = 20
/** M5's bound on a main-thread task attributable to audio, in ms. */
export const TASK_BOUND_MS = 50

/** The run's tempo, in BPM, and its beat and measure lengths in seconds. */
export const M5_TEMPO = 240
const BEAT_SECONDS = 60 / M5_TEMPO
const MEASURE_SECONDS = 4 * BEAT_SECONDS

/** `AudioContext.playbackStats` (Chrome), copied when read; absent from the DOM typings. */
export interface PlaybackStatsReading {
  readonly underrunEvents: number
  readonly underrunDuration: number
}

/** The page's AudioContext's figures, read at the end of the run. */
export interface ContextFigures {
  readonly sampleRate: number
  readonly baseLatencyMs: number
  readonly outputLatencyMs: number
}

/** Everything one measured run gathered. */
export interface RunData {
  readonly minutes: number
  readonly phraseOneAt: number | null
  /** The heard time when recording stopped, in seconds. */
  readonly stoppedHeard: number
  readonly recorded: Recorded
  /** Audio work, long entries and context state changes inside the run's window. */
  readonly workSpans: readonly AudioWorkSpan[]
  readonly longEntries: readonly LongEntry[]
  readonly longTaskSupported: boolean
  readonly longAnimationFrameSupported: boolean
  readonly stateChanges: readonly ContextStateChange[]
  readonly partNotes: readonly WorkspaceHarnessPartNote[]
  readonly events: readonly WorkspaceHarnessAudioEvent[]
  readonly playbackBefore: PlaybackStatsReading | null
  readonly playbackAfter: PlaybackStatsReading | null
  readonly context: ContextFigures | null
  readonly sessionTempo: number | null
  readonly endedEarly: string | null
  readonly failedParts: readonly WorkspaceHarnessPartVoice[]
  readonly libraryState: string
  readonly libraryFailures: readonly string[]
  readonly viewport: { readonly width: number; readonly height: number }
}

/** The result: its rows, its context lines, its overall verdict and its Markdown. */
export interface M5Result {
  readonly title: string
  readonly rows: readonly ResultRow[]
  readonly context: readonly string[]
  readonly markdown: string
}

/** The playhead rows: each frame's clock reading, and each band move against its barline. */
function playheadRows(data: RunData): ResultRow[] {
  const frames = stats(data.recorded.frameOffsetsMs)
  const phraseOneAt = data.phraseOneAt
  const bandLags =
    phraseOneAt === null
      ? []
      : data.recorded.bandMoves.map(
          (move) => (move.heard - (phraseOneAt + move.measure * MEASURE_SECONDS)) * 1000,
        )
  const band = stats(bandLags)
  return [
    {
      metric: 'Playhead vs audio, each frame (heard time the playhead reads minus audio heard)',
      measured: statsText(frames),
      target: `≤ ${PLAYHEAD_BOUND_MS} ms`,
      verdict: boundVerdict(frames, PLAYHEAD_BOUND_MS),
    },
    {
      metric: 'Playhead band move vs heard barline (positive = band late)',
      measured: statsText(band),
      target: `≤ ${PLAYHEAD_BOUND_MS} ms`,
      verdict: boundVerdict(band, PLAYHEAD_BOUND_MS),
    },
  ]
}

/** The lights row: each light change against its part's notes as heard. */
function lightsRow(data: RunData): ResultRow {
  const notes = data.partNotes.filter((note) => note.sounded)
  const from = data.phraseOneAt ?? Number.POSITIVE_INFINITY
  const errors = lightErrors(data.recorded.lightChanges, notes, BEAT_SECONDS, {
    from,
    to: data.stoppedHeard - 0.1,
  })
  const summary = stats(errors.errorsMs)
  const verdict =
    summary === null
      ? 'n/a'
      : summary.maxAbs <= PLAYHEAD_BOUND_MS &&
          errors.unexplained === 0 &&
          errors.edgesUnmatched === 0
        ? 'pass'
        : 'FAIL'
  return {
    metric: 'Playing lights vs heard notes (light on at a note start, off one beat after its end)',
    measured:
      `${statsText(summary)}; turning on: ${statsText(stats(errors.onErrorsMs))}; turning off: ` +
      `${statsText(stats(errors.offErrorsMs))}; ${errors.edgesUnmatched} of ${errors.edgesExpected} expected ` +
      `changes missed, ${errors.unexplained} unexplained changes`,
    target: `≤ ${PLAYHEAD_BOUND_MS} ms, none missed`,
    verdict,
  }
}

/** The main-thread rows: tasks attributable to audio, then every long task for information. */
function mainThreadRows(data: RunData): ResultRow[] {
  const tasks = longSummary('longtask', data.longTaskSupported, data.longEntries, data.workSpans)
  const frames = longSummary(
    'long-animation-frame',
    data.longAnimationFrameSupported,
    data.longEntries,
    data.workSpans,
  )
  const work = audioWorkSummary(data.workSpans)
  const longestWork = Math.max(work.wakeMaxMs, work.queueMaxMs)
  const audioTasks = tasks.supported ? tasks.audioCount : frames.audioCount
  const overlapText = tasks.supported
    ? `${tasks.audioCount} long tasks contain audio work (longest ${ms(tasks.audioMaxMs)})`
    : `long tasks not observable in this browser; ${frames.audioCount} long frames contain audio work`
  return [
    {
      metric: 'Main-thread tasks over 50 ms attributable to audio',
      measured:
        `${overlapText}; longest audio work: scheduler wake-up ${ms(work.wakeMaxMs)} ` +
        `(n = ${work.wakeCount}), phrase queued ${ms(work.queueMaxMs)} (n = ${work.queueCount})`,
      target: `0 tasks; audio work < ${TASK_BOUND_MS} ms`,
      verdict: audioTasks === 0 && longestWork < TASK_BOUND_MS ? 'pass' : 'FAIL',
    },
    {
      metric: 'All long main-thread work, any cause (information)',
      measured:
        (tasks.supported
          ? `${tasks.count} long tasks, longest ${ms(tasks.maxMs)}`
          : 'long tasks not observable') +
        '; ' +
        (frames.supported
          ? `${frames.count} long animation frames, longest ${ms(frames.maxMs)}` +
            (frames.longestTopScript === '' ? '' : ` (top script: ${frames.longestTopScript})`)
          : 'long animation frames not observable'),
      target: '—',
      verdict: 'n/a',
    },
  ]
}

/** The underrun row: `playbackStats` before and after, or not measurable. */
function underrunRow(data: RunData): ResultRow {
  const { playbackBefore: before, playbackAfter: after } = data
  if (before === null || after === null) {
    return {
      metric: 'Audio underruns (AudioContext.playbackStats)',
      measured: 'not measurable in this browser (no AudioContext.playbackStats)',
      target: '0',
      verdict: 'n/a',
    }
  }
  const events = after.underrunEvents - before.underrunEvents
  const duration = (after.underrunDuration - before.underrunDuration) * 1000
  return {
    metric: 'Audio underruns (AudioContext.playbackStats)',
    measured: `${events} underrun events, ${ms(duration)} of underrun`,
    target: '0',
    verdict: events === 0 ? 'pass' : 'FAIL',
  }
}

/** The scheduler-lead row: a proxy for late sound, not an underrun measure. */
function schedulerRow(data: RunData): ResultRow {
  const sounds = data.events.flatMap((event) =>
    event.kind === 'click' ||
    event.kind === 'backing' ||
    event.kind === 'guide' ||
    event.kind === 'part'
      ? [{ at: event.at, scheduledAt: event.scheduledAt }]
      : [],
  )
  const lead = schedulerLead(sounds)
  const work = audioWorkSummary(data.workSpans)
  const ok = lead !== null && lead.late === 0 && work.wakeGapsOverLookAhead === 0
  return {
    metric: 'Scheduler look-ahead lateness (proxy, not an underrun measure)',
    measured:
      (lead === null
        ? 'no sound scheduled'
        : `least lead ${ms(lead.minLeadMs)} over ${lead.count} sounds, ${lead.late} scheduled late`) +
      `; longest gap between wake-ups ${ms(work.wakeGapMaxMs)}, ` +
      `${work.wakeGapsOverLookAhead} over ${LOOK_AHEAD_MS} ms`,
    target: `no sound late; gaps ≤ ${LOOK_AHEAD_MS} ms`,
    verdict: lead === null ? 'n/a' : ok ? 'pass' : 'FAIL',
  }
}

/** How many notes each part sounded, as `part n` pairs. */
function partsSounded(notes: readonly WorkspaceHarnessPartNote[]): string {
  const counts = new Map<string, number>()
  for (const note of notes) {
    if (note.sounded) counts.set(note.voice, (counts.get(note.voice) ?? 0) + 1)
  }
  return ['thirds', 'counter-melody', 'fills', 'drums']
    .map((part) => `${part} ${counts.get(part) ?? 0}`)
    .join(', ')
}

/** The context lines under the table. */
function contextLines(data: RunData, overall: string): string[] {
  const { context, viewport } = data
  const states = data.stateChanges
    .map((change) => change.state)
    .filter((state, index, all) => index === 0 || all[index - 1] !== state)
  const stateText = states.length === 0 ? 'none' : states.join(' → ')
  return [
    `Overall: ${overall}`,
    `Browser: ${navigator.userAgent}`,
    `Date: ${new Date().toISOString()}`,
    `Run: ${data.minutes} min of session from phrase 1, tempo ${M5_TEMPO} BPM ` +
      `(held: ${data.sessionTempo === M5_TEMPO ? 'yes' : `no, ${String(data.sessionTempo)}`}); ` +
      (data.endedEarly === null ? 'ran to the end' : `ended early: ${data.endedEarly}`),
    `Parts' notes sounded: ${partsSounded(data.partNotes)}; failed parts: ` +
      `${data.failedParts.length === 0 ? 'none' : data.failedParts.join(', ')}`,
    `Sound library: ${data.libraryState}` +
      (data.libraryFailures.length === 0 ? '' : ` (failures: ${data.libraryFailures.join('; ')})`) +
      `; reverb ${data.libraryState === 'ready' && data.failedParts.length === 0 ? 'on' : 'NOT on'}`,
    context === null
      ? 'Audio context: not created'
      : `Audio context: ${context.sampleRate} Hz, base latency ${ms(context.baseLatencyMs)}, ` +
        `output latency ${ms(context.outputLatencyMs)}; its states from its creation: ${stateText}`,
    `Window: ${viewport.width}×${viewport.height}` +
      (viewport.width < 1024 ? ' (below bp-tablet-landscape: no lights shown)' : ''),
    `Samples: ${data.recorded.frameOffsetsMs.length} frames, ${data.recorded.bandMoves.length} ` +
      `band moves, ${data.recorded.lightChanges.length} light changes`,
  ]
}

/** Judge one run and lay out its result. */
export function m5Result(data: RunData): M5Result {
  const judged = [...playheadRows(data), lightsRow(data), ...mainThreadRows(data)]
  const underrun = underrunRow(data)
  const rows = [...judged, underrun, schedulerRow(data)]
  const failed = rows.some((row) => row.verdict === 'FAIL')
  const unmeasured = [...judged, underrun].some(
    (row) => row.verdict === 'n/a' && row.target !== '—',
  )
  const overall = failed
    ? 'FAIL'
    : unmeasured
      ? 'PASS on what this browser can measure (see the n/a rows)'
      : 'PASS'
  const title = `M5 — timing with every part on (${M5_TEMPO} BPM, ${data.minutes} min): ${overall}`
  const context = contextLines(data, overall)
  return { title, rows, context, markdown: markdownReport(title, rows, context) }
}
