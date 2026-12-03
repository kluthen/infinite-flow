/**
 * The workspace harness's audio seams: the audio transport handed to the workspace session, the
 * harness's own "Start audio" button standing in for chunk 15's Start click, and the
 * `window.__workspaceHarness.audio` API. The URL chooses the mode: by default the transport runs on
 * the fake audio rig (a clock only `advance` moves), and with `?audio=real` it runs on the real
 * Web Audio output and the real wake-up Worker, each session's view of the sound library opened
 * through the harness's sound-library loader (sound-library-seams.ts). Both modes record what the
 * transport schedules
 * with the same recorder, as the same `FakeAudioEvent` shape, and read audible clicks, backing
 * notes and guide notes the same way. The phrase a spec queues is the phrase the workspace shows,
 * read by the harness page from its own session (no production hook); the API also switches the
 * accompaniment parts, reads their notes sent, heard and failed, and gives the shown phrase's
 * parts as the arranger renders them.
 */
import {
  readAudioMixDesign,
  type AudioMix,
  type AudioMixDesign,
} from '../../../src/audio/audio-mix'
import type { AudioOutput, DisposableWakeTimer, WakeTimer } from '../../../src/audio/audio-ports'
import type { SoundLibrarySessions } from '../../../src/audio/sound-library-ports'
import {
  createAudioTransport,
  type AudioTransport,
  type TransportTimeline,
} from '../../../src/audio/audio-transport'
import { openWebAudioOutput } from '../../../src/audio/web-audio-output'
import {
  createBrowserWakeTimerWorker,
  createWorkerWakeTimer,
} from '../../../src/audio/worker-wake-timer'
import {
  arrangeAccompaniment,
  ARRANGER_VERSION,
} from '../../../src/domain/backing/accompaniment-arranger'
import {
  PART_VOICES,
  type AccompanimentVoice,
  type ArrangerPhrase,
  type PartVoice,
} from '../../../src/domain/backing/accompaniment-part'
import type { HarmonyEvent } from '../../../src/domain/harmony/harmony-types'
import {
  audibleBackingOf,
  audibleClicksOf,
  audibleGuideOf,
  createFakeAudioRig,
  recordAudioOutput,
  type FakeAudioEvent,
  type FakeBackingEvent,
  type FakeGuideEvent,
  type FakePartEvent,
  type RecordedAudioOutput,
} from '../../unit/audio/fake-audio'

/** Whether `voice` is one of the four accompaniment parts. */
function isPartVoice(voice: AccompanimentVoice): voice is PartVoice {
  return (PART_VOICES as readonly AccompanimentVoice[]).includes(voice)
}

/**
 * The harness's audio: the transport the workspace gets, the API published for specs, the Start
 * button's click handler, the fake performance.now() time of an audio time, which stamps the
 * harness's fake MIDI messages (throws with `?audio=real`, whose clocks cannot be predicted), and
 * the session controller's wake-up timer on the same clock: with the fake rig it is stepped by
 * `advance` right after the transport's, with `?audio=real` it is a real wake-up Worker.
 */
export interface HarnessAudio {
  readonly transport: AudioTransport
  readonly createSessionWakeTimer: () => DisposableWakeTimer
  readonly api: WorkspaceHarnessAudioApi
  readonly startFromClick: () => void
  readonly performanceTimeAt: (audioTime: number) => number
}

/** What differs between the modes: the transport's seams, the event log and the clock control. */
interface AudioModeParts {
  readonly openOutput: () => AudioOutput
  readonly createWakeTimer: () => WakeTimer
  readonly createSessionWakeTimer: () => DisposableWakeTimer
  readonly events: () => readonly FakeAudioEvent[]
  readonly advance: (seconds: number) => void
  readonly performanceTimeAt: (audioTime: number) => number
}

/** The audio mode the page URL asks for: `?audio=real`, or the fake rig by default. */
// @test-link [[rule_audio_unlocked_by_player_click]]
export function harnessAudioMode(search: string): WorkspaceHarnessAudioMode {
  const mode = new URLSearchParams(search).get('audio')
  if (mode === null || mode === 'fake') return 'fake'
  if (mode === 'real') return 'real'
  throw new Error(`Workspace harness: unknown audio mode "${mode}"; use "fake" or "real"`)
}

/** The fake rig's seams: its recording output, its hand-stepped timer and clock. */
function fakeModeParts(): AudioModeParts {
  const rig = createFakeAudioRig()
  return {
    openOutput: rig.openOutput,
    createWakeTimer: rig.createWakeTimer,
    createSessionWakeTimer: rig.createExtraWakeTimer,
    events: rig.events,
    advance: rig.advance,
    performanceTimeAt: rig.performanceTimeAt,
  }
}

/**
 * The production seams, with the real Web Audio output wrapped by the recorder when the
 * player's click opens it, its sessions' views of the sound library opened by `soundLibrary`.
 * The clock is the real audio clock, so it cannot be advanced by hand.
 */
function realModeParts(soundLibrary: SoundLibrarySessions): AudioModeParts {
  let recorded: RecordedAudioOutput | null = null
  return {
    openOutput: () => {
      recorded = recordAudioOutput(openWebAudioOutput(soundLibrary))
      return recorded.output
    },
    createWakeTimer: () => createWorkerWakeTimer(createBrowserWakeTimerWorker()),
    createSessionWakeTimer: () => createWorkerWakeTimer(createBrowserWakeTimerWorker()),
    events: () => recorded?.events() ?? [],
    advance: () => {
      throw new Error('Workspace harness: advance() needs the fake audio clock, not ?audio=real')
    },
    performanceTimeAt: () => {
      throw new Error(
        'Workspace harness: stamping a MIDI message at an audio time needs the fake audio clock, not ?audio=real',
      )
    },
  }
}

/** The transport's main-thread audio work a probe can time: a scheduler wake-up, a phrase queued. */
export type HarnessAudioWorkKind = 'wake' | 'queue-phrase'

/**
 * A probe that times the transport's main-thread audio work (the M5 page's, m5-probes.ts):
 * `timed` wraps one piece of work so each call is timed, and returns what it returned.
 */
export interface HarnessAudioWorkProbe {
  readonly timed: <A extends unknown[]>(
    kind: HarnessAudioWorkKind,
    work: (...args: A) => void,
  ) => (...args: A) => void
}

/** `timer` with each wake-up's work timed by `probe`. */
function probedWakeTimer(timer: WakeTimer, probe: HarnessAudioWorkProbe): WakeTimer {
  return { start: (onWake) => timer.start(probe.timed('wake', onWake)), stop: timer.stop }
}

/** The mix design, read from the harness page's production stylesheet tokens. */
function pageMixDesign(): AudioMixDesign {
  return readAudioMixDesign(getComputedStyle(document.documentElement))
}

/** The phrase the workspace shows, as the arranger takes it before `queueBacking` queues it. */
export type HarnessShownPhrase = ArrangerPhrase

/** The harness's plain-JSON view of the harmony events `queueBacking` queued. */
function queuedHarmonyView(harmony: readonly HarmonyEvent[]): WorkspaceHarnessQueuedHarmonyEvent[] {
  return harmony.map(({ barIndex, startBeat, durationBeats, triad }) => ({
    barIndex,
    startBeat,
    durationBeats,
    pitchClasses: [...triad.pitchClasses],
  }))
}

/**
 * Build the harness's audio in `mode`: a transport on that mode's seams, and the API a
 * spec drives it through. `start` is not on the API: only the harness's Start button starts a
 * session, from a real click, at the tempo `armStart` set beforehand. `shownPhrase` reads the
 * phrase the workspace shows, whose parts `queueBacking` renders with the arranger and hands to
 * the transport's `queuePhrase`, as a session's phrase steps do, at the tempo the last session
 * started at. `loadedMix` reads the mix the saved-data load gave, on the
 * transport's first use, as the app's transport does. `soundLibrary` opens each session's view of
 * the sound library in the real mode; the fake rig has no Web Audio context and never calls it.
 * `probe`, when given (the M5 page's), times every scheduler wake-up and every phrase queued.
 */
// @test-link [[rule_audio_unlocked_by_player_click]]
// @test-link [[rule_playhead_follows_audio_clock]]
// @test-link [[req_session_backing_track]]
export function createHarnessAudio(
  mode: WorkspaceHarnessAudioMode,
  shownPhrase: () => HarnessShownPhrase,
  loadedMix: () => AudioMix,
  soundLibrary: SoundLibrarySessions,
  probe?: HarnessAudioWorkProbe,
): HarnessAudio {
  const parts = mode === 'real' ? realModeParts(soundLibrary) : fakeModeParts()
  const created = createAudioTransport({
    openOutput: parts.openOutput,
    createWakeTimer:
      probe === undefined
        ? parts.createWakeTimer
        : () => probedWakeTimer(parts.createWakeTimer(), probe),
    readMixDesign: pageMixDesign,
    loadedMix,
  })
  const transport: AudioTransport =
    probe === undefined
      ? created
      : { ...created, queuePhrase: probe.timed('queue-phrase', created.queuePhrase) }
  let armedTempo: number | null = null
  let startedTempo: number | null = null
  let timeline: TransportTimeline | null = null

  /** The Start click: unlock, then start at the armed tempo, synchronously. One shot. */
  function startFromClick(): void {
    if (armedTempo === null) {
      throw new Error('Workspace harness: click Start audio only after audio.armStart({ tempo })')
    }
    const tempo = armedTempo
    armedTempo = null
    transport.unlock()
    timeline = transport.start({ tempo })
    startedTempo = tempo
  }

  /** The tempo the Start click last started a session at; throws before any start. */
  function sessionTempo(): number {
    if (startedTempo === null) {
      throw new Error('Workspace harness: audio.queueBacking() needs a session started first')
    }
    return startedTempo
  }

  const api: WorkspaceHarnessAudioApi = {
    mode: () => mode,
    armStart: ({ tempo }) => {
      armedTempo = tempo
    },
    timeline: () => (timeline === null ? null : { ...timeline }),
    isUnlocked: () => transport.isUnlocked(),
    isRunning: () => transport.isRunning(),
    now: () => transport.now(),
    outputLatency: () => transport.outputLatency(),
    clockAnchor: () => ({ ...transport.clockAnchor() }),
    phraseStartsAt: (phraseNumber) => transport.phraseStartsAt(phraseNumber),
    advance: (seconds) => parts.advance(seconds),
    events: () => [...parts.events()],
    audibleClicks: () => audibleClicksOf(parts.events()),
    queueBacking: (phraseNumber) => {
      const phrase = shownPhrase()
      const rendered = arrangeAccompaniment(phrase, { arrangerVersion: ARRANGER_VERSION })
      transport.queuePhrase(phraseNumber, rendered, sessionTempo())
      return queuedHarmonyView(phrase.harmony)
    },
    backingNotes: () => parts.events().filter((e): e is FakeBackingEvent => e.kind === 'backing'),
    audibleBacking: () => audibleBackingOf(parts.events()),
    mix: () => ({ ...transport.mix() }),
    setClickOn: (on) => transport.setClickOn(on),
    setClickVolume: (level) => transport.setClickVolume(level),
    setBackingOn: (on) => transport.setBackingOn(on),
    setBackingVolume: (level) => transport.setBackingVolume(level),
    guideNotes: () => parts.events().filter((e): e is FakeGuideEvent => e.kind === 'guide'),
    audibleGuide: () => audibleGuideOf(parts.events()),
    setGuideOn: (guide, on) => transport.setGuideOn(guide, on),
    setGuideVolume: (guide, level) => transport.setGuideVolume(guide, level),
    setPartOn: (part, on) => transport.setPartOn(part, on),
    partNotes: () => parts.events().filter((e): e is FakePartEvent => e.kind === 'part'),
    heardPartNotes: () => {
      const { heardAt, notes } = transport.heardPartNotes()
      return { heardAt, notes: notes.map(({ voice, at, until }) => ({ voice, at, until })) }
    },
    failedParts: () => [...transport.failedParts()],
    shownPhraseParts: () =>
      arrangeAccompaniment(shownPhrase(), { arrangerVersion: ARRANGER_VERSION }).flatMap(
        ({ voice, notes }) =>
          isPartVoice(voice)
            ? [
                {
                  voice,
                  notes: notes.map(({ start, duration, sound, velocity }) => ({
                    start: { numerator: start.numerator, denominator: start.denominator },
                    duration: { numerator: duration.numerator, denominator: duration.denominator },
                    sound: { ...sound },
                    velocity,
                  })),
                },
              ]
            : [],
      ),
    stop: () => ({ ...transport.stop() }),
    mixDesign: () => {
      const { defaults, range } = pageMixDesign()
      return { defaults: { ...defaults }, range: { ...range } }
    },
  }
  return {
    transport,
    createSessionWakeTimer: parts.createSessionWakeTimer,
    api,
    startFromClick,
    performanceTimeAt: parts.performanceTimeAt,
  }
}

/** Make the harness's Start audio button, found by its data attribute, start audio. */
// @test-link [[rule_audio_unlocked_by_player_click]]
export function bindHarnessAudioStart(root: ParentNode, startFromClick: () => void): void {
  const button = root.querySelector<HTMLButtonElement>('[data-harness-audio-start]')
  if (button === null) throw new Error('Workspace harness: the Start audio button is missing')
  button.addEventListener('click', startFromClick)
}
