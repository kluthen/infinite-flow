// @lint-ignore-atd measurement tooling (v4.0 measurement M5, the harness's ?m5 page): it drives and times a session; no business rule
/**
 * The M5 page (v4.0 measurement M5, "Timing with every part on"): the workspace harness opened
 * with `?audio=real&m5` (built, and served by `vite preview`, see docs/testing.md) adds a panel
 * over the real app. Once the app has loaded, the panel readies a session on the app's own
 * controls: tempo 240 BPM, rising tempo off, the four parts switched on (the reverb comes with the
 * real library, which `?soundLibrary=ready`, the harness's default, loads), and phrase 1 generated
 * from seed 7. One click on `Run M5` (audio needs the player's gesture) clicks the app's `Start
 * session` inside that gesture and starts the recorders (m5-recorders.ts); the session runs
 * `?minutes=` minutes from phrase 1's start (5 by default), then the page stops recording, ends
 * the session with the app's `Stop`, and shows the result table (m5-results.ts) with a `Copy
 * results` button that copies it as Markdown. Reload the page to run again.
 */
import type { M5Probes } from './m5-probes'
import { partSwitches, startRecorders, type Recorders } from './m5-recorders'
import {
  M5_TEMPO,
  m5Result,
  type M5Result,
  type PlaybackStatsReading,
  type RunData,
} from './m5-results'

/** The seed of phrase 1, as the timing measurements use. */
const PHRASE_ONE_SEED = 7
/** How long the page waits for one step of the readying, in ms. */
const STEP_TIMEOUT_MS = 60_000

/** The run's length, in minutes of session from phrase 1: `?minutes=`, 5 by default. */
export function m5Minutes(search: string): number {
  const raw = new URLSearchParams(search).get('minutes')
  const minutes = raw === null ? 5 : Number(raw)
  if (!(Number.isFinite(minutes) && minutes > 0)) {
    throw new Error(`minutes=${String(raw)} is not a positive number of minutes.`)
  }
  return minutes
}

/** The panel's parts. */
interface Panel {
  readonly root: HTMLElement
  readonly status: HTMLElement
  readonly run: HTMLButtonElement
  readonly result: HTMLElement
}

/** Create an element of `tag` with `text`, appended to `parent`. */
function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  text = '',
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  element.textContent = text
  parent.append(element)
  return element
}

/** The panel, fixed at the bottom left over the app, clear of the score toolbar. */
function createPanel(minutes: number): Panel {
  const root = document.createElement('section')
  root.setAttribute('aria-label', 'M5 measurement')
  root.dataset.m5 = 'preparing'
  root.style.cssText =
    'position:fixed;left:0.5rem;bottom:0.5rem;z-index:1000;max-width:44rem;max-height:60vh;' +
    'overflow:auto;padding:0.5rem 0.75rem;background:#fff;color:#000;border:2px solid #000;' +
    'font:13px/1.4 system-ui,sans-serif'
  add(root, 'strong', `M5 — timing with every part on (${M5_TEMPO} BPM, ${minutes} min)`)
  const status = add(root, 'p', 'Readying the session…')
  status.dataset.m5Status = ''
  const run = add(root, 'button', `Run M5 (${minutes} min)`)
  run.type = 'button'
  run.disabled = true
  run.dataset.m5Run = ''
  const result = add(root, 'div')
  result.dataset.m5Result = ''
  document.body.append(root)
  return { root, status, run, result }
}

/** Wait until `ready` holds, checking every 100 ms; throws after `STEP_TIMEOUT_MS`. */
async function until(what: string, ready: () => boolean): Promise<void> {
  const deadline = performance.now() + STEP_TIMEOUT_MS
  while (!ready()) {
    if (performance.now() > deadline) throw new Error(`Timed out waiting for ${what}.`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

/** The app's session action (`Start session` / `Stop`) in the header. */
function sessionAction(): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>('.layout-header button.session-action')
}

/** The button whose text is `label`, or null. */
function buttonNamed(label: string): HTMLButtonElement | null {
  return (
    [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label) ?? null
  )
}

/** Set the tempo stepper to 240 BPM (its `End` key: 240 is the catalog's top). */
function setTempo(): void {
  const stepper = document.querySelector<HTMLElement>('[role="spinbutton"][aria-label="Tempo"]')
  if (stepper === null) throw new Error('No tempo stepper on the page.')
  stepper.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
}

/** Turn rising tempo off, if the page offers it on. */
function risingTempoOff(): void {
  const off = [
    ...document.querySelectorAll<HTMLElement>(
      '[role="radiogroup"][aria-label="Rising tempo"] [role="radio"]',
    ),
  ].find((radio) => radio.textContent?.trim() === 'Off')
  if (off !== undefined && off.getAttribute('aria-checked') !== 'true') off.click()
}

/** Switch on each of the four parts that is off, with a click on its switch. */
function partsOn(): void {
  const switches = partSwitches(document)
  if (switches.size !== 4) throw new Error(`Found ${switches.size} of the 4 part switches.`)
  for (const button of switches.values()) {
    if (button.disabled) throw new Error("The parts' sounds are unavailable.")
    if (button.getAttribute('aria-pressed') !== 'true') button.click()
  }
}

/** Ready the session on the app's own controls, then enable `Run M5`. */
async function prepare(api: WorkspaceHarnessApi, panel: Panel): Promise<void> {
  if (api.audio.mode() !== 'real') throw new Error('Open the page with ?audio=real&m5.')
  await until('the session controller', () => api.session.loaded())
  risingTempoOff()
  setTempo()
  partsOn()
  await until(
    'the tempo at 240 BPM',
    () =>
      document
        .querySelector('[role="spinbutton"][aria-label="Tempo"]')
        ?.getAttribute('aria-valuenow') === String(M5_TEMPO),
  )
  await until('the four parts on', () =>
    [...partSwitches(document).values()].every((b) => b.getAttribute('aria-pressed') === 'true'),
  )
  api.queueSeeds([PHRASE_ONE_SEED])
  const generate = buttonNamed('Generate phrase')
  if (generate === null) throw new Error('No Generate phrase button on the page.')
  generate.click()
  await until('phrase 1', () => {
    const shown = api.snapshot()
    return shown.operation === 'idle' && shown.timeline !== null
  })
  await until('Start session', () => {
    const action = sessionAction()
    return action !== null && !action.disabled && action.textContent?.trim() === 'Start session'
  })
  panel.status.textContent =
    'Ready. Keep this tab in front and the laptop awake, then click Run M5 (audio needs a click).'
  panel.root.dataset.m5 = 'ready'
  panel.run.disabled = false
}

/** `AudioContext.playbackStats` now, copied, or null where the browser has none. */
function readPlaybackStats(context: AudioContext | null): PlaybackStatsReading | null {
  const stats = (context as (AudioContext & { playbackStats?: unknown }) | null)?.playbackStats
  if (typeof stats !== 'object' || stats === null) return null
  const { underrunEvents, underrunDuration } = stats as Partial<PlaybackStatsReading>
  if (typeof underrunEvents !== 'number' || typeof underrunDuration !== 'number') return null
  return { underrunEvents, underrunDuration }
}

/** One run's live state. */
interface Running {
  readonly startedAt: number
  readonly recorders: Recorders
  readonly playbackBefore: PlaybackStatsReading | null
  phraseOneAt: number | null
}

/** Gather what the run recorded inside its window, from `startedAt` to now. */
function gather(
  api: WorkspaceHarnessApi,
  probes: M5Probes,
  running: Running,
  minutes: number,
  endedEarly: string | null,
): RunData {
  const endedAt = performance.now()
  const stoppedHeard = api.audio.now() - api.audio.outputLatency()
  const recorded = running.recorders.stop()
  /** Whether `at` falls inside the run's window. */
  const inWindow = (at: number): boolean => at >= running.startedAt && at <= endedAt
  const context = probes.audioContext()
  return {
    minutes,
    phraseOneAt: running.phraseOneAt,
    stoppedHeard,
    recorded,
    workSpans: probes.workSpans().filter((span) => inWindow(span.start)),
    longEntries: probes.longEntries().filter((entry) => inWindow(entry.start)),
    longTaskSupported: probes.longTaskSupported,
    longAnimationFrameSupported: probes.longAnimationFrameSupported,
    stateChanges: probes.contextStateChanges().filter((change) => inWindow(change.at)),
    partNotes: api.audio.partNotes(),
    events: api.audio.events(),
    playbackBefore: running.playbackBefore,
    playbackAfter: readPlaybackStats(context),
    context:
      context === null
        ? null
        : {
            sampleRate: context.sampleRate,
            baseLatencyMs: context.baseLatency * 1000,
            outputLatencyMs: context.outputLatency * 1000,
          },
    sessionTempo: api.session.state().sessionTempo,
    endedEarly,
    failedParts: api.audio.failedParts(),
    libraryState: api.soundLibrary.state(),
    libraryFailures: api.soundLibrary.failures(),
    viewport: { width: window.innerWidth, height: window.innerHeight },
  }
}

/** Show `result` as a table with its context lines, a Copy results button and the Markdown. */
function showResult(panel: Panel, result: M5Result): void {
  panel.result.replaceChildren()
  add(panel.result, 'p', result.title).style.fontWeight = 'bold'
  const table = add(panel.result, 'table')
  table.dataset.m5Table = ''
  table.style.borderCollapse = 'collapse'
  const head = add(table, 'tr')
  for (const name of ['Metric', 'Measured', 'Target', 'Verdict']) add(head, 'th', name)
  for (const row of result.rows) {
    const line = add(table, 'tr')
    for (const text of [row.metric, row.measured, row.target, row.verdict]) add(line, 'td', text)
  }
  for (const element of table.querySelectorAll<HTMLElement>('th, td')) {
    element.style.cssText = 'border:1px solid #000;padding:2px 4px;text-align:left'
  }
  const list = add(panel.result, 'ul')
  for (const line of result.context) add(list, 'li', line)
  const copy = add(panel.result, 'button', 'Copy results')
  copy.type = 'button'
  copy.dataset.m5Copy = ''
  const markdown = add(panel.result, 'pre', result.markdown)
  markdown.dataset.m5Report = ''
  markdown.style.whiteSpace = 'pre-wrap'
  copy.addEventListener('click', () => {
    navigator.clipboard.writeText(result.markdown).then(
      () => (copy.textContent = 'Copied'),
      () => {
        getSelection()?.selectAllChildren(markdown)
        copy.textContent = 'Copy failed: the text below is selected, press Ctrl+C'
      },
    )
  })
}

/** The heard-time progress line of a running session. */
function progressText(api: WorkspaceHarnessApi, running: Running, minutes: number): string {
  if (running.phraseOneAt === null) return 'Count-in…'
  const done = Math.max(0, api.audio.now() - api.audio.outputLatency() - running.phraseOneAt)
  /** `seconds` as m:ss. */
  const clock = (seconds: number): string =>
    `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  return `Running: ${clock(done)} / ${clock(minutes * 60)}. Keep this tab in front.`
}

/**
 * Inside the Run click: start the session with the app's own Start (the click's gesture unlocks
 * the audio), start the recorders, then check once a second until the run's minutes have been
 * heard from phrase 1 or the session ended; then stop, end the session and show the result.
 */
function run(api: WorkspaceHarnessApi, probes: M5Probes, panel: Panel, minutes: number): void {
  panel.run.disabled = true
  const action = sessionAction()
  if (action === null) throw new Error('No session action on the page.')
  const startedAt = performance.now()
  action.click()
  if (!api.audio.isUnlocked()) throw new Error('The Start click did not unlock the audio.')
  const app = document.querySelector<HTMLElement>('#app')
  if (app === null) throw new Error('No #app on the page.')
  const running: Running = {
    startedAt,
    recorders: startRecorders(app, api.audio),
    playbackBefore: readPlaybackStats(probes.audioContext()),
    phraseOneAt: null,
  }
  panel.root.dataset.m5 = 'running'
  const ticker = setInterval(() => {
    try {
      tick()
    } catch (error: unknown) {
      clearInterval(ticker)
      running.recorders.stop()
      fail(panel, error)
    }
  }, 1000)

  /** One check of the running session; at the end, stop, gather and show the result. */
  function tick(): void {
    const phase = api.session.state().phase
    if (running.phraseOneAt === null && phase !== 'idle') {
      running.phraseOneAt = api.audio.phraseStartsAt(1)
      running.recorders.setPhraseOneAt(running.phraseOneAt)
    }
    const heard = api.audio.now() - api.audio.outputLatency()
    const endedEarly =
      phase === 'idle' ? `the session ended (${api.session.state().lastEnd?.cause ?? '?'})` : null
    const done = running.phraseOneAt !== null && heard >= running.phraseOneAt + minutes * 60
    panel.status.textContent = progressText(api, running, minutes)
    if (endedEarly === null && !done) return
    clearInterval(ticker)
    const data = gather(api, probes, running, minutes, endedEarly)
    if (phase !== 'idle') sessionAction()?.click()
    showResult(panel, m5Result(data))
    panel.status.textContent = 'Done. Copy the results below; reload the page to run again.'
    panel.root.dataset.m5 = 'done'
  }
}

/** Show `error` on the panel; the run cannot go on. */
function fail(panel: Panel, error: unknown): void {
  panel.status.textContent = `M5 page failed: ${error instanceof Error ? error.message : String(error)}`
  panel.root.dataset.m5 = 'error'
  panel.run.disabled = true
}

/** Mount the M5 panel once the harness has mounted the app and published `api`. */
export function mountM5Page(api: WorkspaceHarnessApi, probes: M5Probes): void {
  let minutes = 5
  let problem: unknown = null
  try {
    minutes = m5Minutes(window.location.search)
  } catch (error: unknown) {
    problem = error
  }
  const panel = createPanel(minutes)
  if (problem !== null) {
    fail(panel, problem)
    return
  }
  panel.run.addEventListener('click', () => {
    try {
      run(api, probes, panel, minutes)
    } catch (error: unknown) {
      fail(panel, error)
    }
  })
  prepare(api, panel).catch((error: unknown) => fail(panel, error))
}
