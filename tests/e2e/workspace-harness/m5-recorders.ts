// @lint-ignore-atd measurement tooling (v4.0 measurement M5, the harness's ?m5 page): it records timings; no business rule
/**
 * The M5 page's live recorders, on while a measured session runs (see m5-page.ts):
 *
 * - **each frame,** the playhead's reading of the clock against the audio heard then: the app's
 *   playhead reads heard time as the audio clock less the output latency (`now() -
 *   outputLatency()`); the audio actually heard at that `performance.now()` moment comes from a
 *   fresh clock anchor (the output timestamp: the frame the device renders at a given
 *   `performance.now()`). Their difference, in ms, is the frame's playhead offset;
 * - **each move of the playhead band** to a new measure (a MutationObserver on the page), with the
 *   heard time of that moment by a fresh anchor, as `measure:rolling` reads it;
 * - **each change of a part's playing light,** lit or dark, with the heard time of that moment.
 *
 * Heard times are in seconds on the audio clock's scheduling timeline, where a note scheduled at
 * `at` is heard at `at`.
 */

/** A move of the playhead band onto measure `measure` (counted from phrase 1's first, from 0). */
export interface BandMove {
  readonly measure: number
  readonly heard: number
}

/** A part's light turned on (`lit`) or off at heard time `heard`. */
export interface RecordedLightChange {
  readonly part: WorkspaceHarnessPartVoice
  readonly lit: boolean
  readonly heard: number
}

/** What the recorders hold when stopped. */
export interface Recorded {
  /** Each frame's playhead offset, in ms, from phrase 1's start on. */
  readonly frameOffsetsMs: readonly number[]
  readonly bandMoves: readonly BandMove[]
  readonly lightChanges: readonly RecordedLightChange[]
}

/** The live recorders: started with the session, stopped before Stop. */
export interface Recorders {
  /** From now on, count frame offsets once heard time reaches `phraseOneAt`. */
  readonly setPhraseOneAt: (phraseOneAt: number) => void
  readonly stop: () => Recorded
}

/** The part switches' names, as the app labels them, and their parts. */
const PART_LABELS: Readonly<Record<string, WorkspaceHarnessPartVoice>> = {
  Thirds: 'thirds',
  'Counter-melody': 'counter-melody',
  Fills: 'fills',
  Drums: 'drums',
}

/** The measures of a phrase. */
const PHRASE_MEASURES = 4

/** The part switches in the score toolbar's `Accompaniment parts` group. */
export function partSwitches(root: ParentNode): Map<WorkspaceHarnessPartVoice, HTMLButtonElement> {
  const found = new Map<WorkspaceHarnessPartVoice, HTMLButtonElement>()
  const group = root.querySelector('.mix-parts[aria-label="Accompaniment parts"]')
  for (const button of group?.querySelectorAll('button') ?? []) {
    const label = button.firstChild?.textContent?.trim() ?? ''
    const part = PART_LABELS[label]
    if (part !== undefined) found.set(part, button)
  }
  return found
}

/** Each part's light, lit or not, read from its switch. */
function readLights(root: ParentNode): Map<WorkspaceHarnessPartVoice, boolean> {
  const lights = new Map<WorkspaceHarnessPartVoice, boolean>()
  for (const [part, button] of partSwitches(root)) {
    lights.set(part, button.querySelector('.part-light')?.classList.contains('is-lit') === true)
  }
  return lights
}

/** The audio heard at `performance.now()` time `at`, through a fresh clock anchor. */
function heardAtPerformanceTime(audio: WorkspaceHarnessAudioApi, at: number): number {
  const anchor = audio.clockAnchor()
  return anchor.audioTime - audio.outputLatency() + (at - anchor.performanceTimeMs) / 1000
}

/** The measure (from phrase 1's first) the playhead band shows, or null with no band. */
function bandMeasure(root: ParentNode): number | null {
  const band = root.querySelector(
    '[data-system-position] > .staff-content:not(.is-fading-out) rect.playhead-band',
  )
  if (band === null) return null
  const unit = band.closest<HTMLElement>('.staff-content')
  const slot = [...(band.closest('svg')?.querySelectorAll('g.measure-slot') ?? [])].find(
    (candidate) => candidate.getAttribute('data-band-x') === band.getAttribute('x'),
  )
  const phraseNumber = Number(unit?.dataset.phraseNumber)
  const measureIndex = Number(slot?.getAttribute('data-measure-index'))
  if (!Number.isInteger(phraseNumber) || !Number.isInteger(measureIndex)) return null
  return (phraseNumber - 1) * PHRASE_MEASURES + measureIndex
}

/**
 * Start the recorders on `root` (the app's mount point), reading `audio`, which must already be
 * unlocked (call right after the Start click).
 */
export function startRecorders(root: HTMLElement, audio: WorkspaceHarnessAudioApi): Recorders {
  const frameOffsetsMs: number[] = []
  const bandMoves: BandMove[] = []
  const lightChanges: RecordedLightChange[] = []
  let phraseOneAt: number | null = null
  let recording = true
  let lastMeasure: number | null = null
  let lastLights = readLights(root)

  /** One frame: the playhead's clock reading against the audio heard now. */
  const frame = (): void => {
    if (!recording) return
    const at = performance.now()
    const playheadHeard = audio.now() - audio.outputLatency()
    if (phraseOneAt !== null && playheadHeard >= phraseOneAt) {
      frameOffsetsMs.push((playheadHeard - heardAtPerformanceTime(audio, at)) * 1000)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  const observer = new MutationObserver(() => {
    if (!recording) return
    const at = performance.now()
    const measure = bandMeasure(root)
    if (measure !== null && measure !== lastMeasure) {
      lastMeasure = measure
      bandMoves.push({ measure, heard: heardAtPerformanceTime(audio, at) })
    }
    const lights = readLights(root)
    for (const [part, lit] of lights) {
      if (lastLights.get(part) === lit) continue
      lightChanges.push({ part, lit, heard: heardAtPerformanceTime(audio, at) })
    }
    lastLights = lights
  })
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['x', 'class'],
  })

  return {
    setPhraseOneAt: (at) => {
      phraseOneAt = at
    },
    stop: () => {
      recording = false
      observer.disconnect()
      return { frameOffsetsMs, bandMoves, lightChanges }
    },
  }
}
