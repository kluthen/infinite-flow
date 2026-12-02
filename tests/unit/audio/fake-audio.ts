/**
 * The fake clock and fake audio output the audio transport is tested on: an audio clock the test
 * advances by hand, a wake-up timer that fires on every `WAKE_INTERVAL_SECONDS` step of that clock,
 * and an audio output that records every call it gets, stamped with the clock time it was made at.
 * It then answers what the player would actually hear: which clicks, backing notes and guide notes
 * sound, and at which gain. The recorder (`recordAudioOutput`) and the audible readings
 * (`audibleClicksOf`, `audibleBackingOf`, `audibleGuideOf`) work on any audio output, so the workspace harness also records the real Web
 * Audio output with them. It imports no Node module, so the browser workspace harness can reuse it.
 */

import {
  WAKE_INTERVAL_SECONDS,
  type AudioOutput,
  type AudioTime,
  type ClickRoute,
  type MixGain,
  type DisposableWakeTimer,
  type ScheduledPartNote,
  type SessionBus,
  type WakeTimer,
} from '../../../src/audio/audio-ports'
import type { BackingVoice, GuideRole } from '../../../src/audio/sound-roles'
import type { PartSound, PartVoice } from '../../../src/domain/backing/accompaniment-part'

/** Two times this close are the same step boundary; it absorbs the float error of `k * interval`. */
const SAME_TIME_EPSILON = 1e-9

const MILLISECONDS_PER_SECOND = 1000

/** One click scheduled on a session bus. `bus` numbers buses from 1 in the order they opened. */
export interface FakeClickEvent {
  readonly kind: 'click'
  readonly bus: number
  readonly at: AudioTime
  readonly accent: boolean
  readonly route: ClickRoute
  readonly scheduledAt: AudioTime
}

/** One backing note scheduled on a session bus, from `at` until `until`. */
export interface FakeBackingEvent {
  readonly kind: 'backing'
  readonly bus: number
  readonly voice: BackingVoice
  readonly pitch: number
  readonly at: AudioTime
  readonly until: AudioTime
  readonly scheduledAt: AudioTime
}

/** One guide note scheduled on a session bus, from `at` until `until` (it rings on after). */
export interface FakeGuideEvent {
  readonly kind: 'guide'
  readonly bus: number
  readonly role: GuideRole
  readonly pitch: number
  readonly at: AudioTime
  readonly until: AudioTime
  readonly scheduledAt: AudioTime
}

/**
 * One accompaniment part's note scheduled on a session bus, from `at` until `until`, in the phrase
 * starting at `phraseAt`, and whether the bus said it sounded.
 */
export interface FakePartEvent {
  readonly kind: 'part'
  readonly bus: number
  readonly voice: PartVoice
  readonly sound: PartSound
  readonly velocity: number
  readonly at: AudioTime
  readonly until: AudioTime
  readonly phraseAt: AudioTime
  readonly sounded: boolean
  readonly scheduledAt: AudioTime
}

/** One mix gain set to `value` from `at` on. */
export interface FakeGainEvent {
  readonly kind: 'gain'
  readonly gain: MixGain
  readonly value: number
  readonly at: AudioTime
  readonly scheduledAt: AudioTime
}

/** One session bus faded out from `at` over `duration` seconds. */
export interface FakeFadeEvent {
  readonly kind: 'fade'
  readonly bus: number
  readonly at: AudioTime
  readonly duration: number
  readonly scheduledAt: AudioTime
}

/** One session bus opened. */
export interface FakeOpenBusEvent {
  readonly kind: 'open-bus'
  readonly bus: number
  readonly scheduledAt: AudioTime
}

/** One session bus's click forced on until `until`, the count-in's bypass extended. */
export interface FakeForceClickEvent {
  readonly kind: 'force-click'
  readonly bus: number
  readonly until: AudioTime
  readonly scheduledAt: AudioTime
}

/** Every call the fake output records, in call order. */
export type FakeAudioEvent =
  | FakeClickEvent
  | FakeBackingEvent
  | FakeGuideEvent
  | FakePartEvent
  | FakeGainEvent
  | FakeFadeEvent
  | FakeOpenBusEvent
  | FakeForceClickEvent

/** A click that sounds, with the click-volume gain it sounds at. */
export interface AudibleClick extends FakeClickEvent {
  readonly gain: number
}

/** A backing note that sounds, with the backing-volume gain it sounds at. */
export interface AudibleBackingNote extends FakeBackingEvent {
  readonly gain: number
}

/** A guide note that sounds, with its guide's volume gain it sounds at. */
export interface AudibleGuideNote extends FakeGuideEvent {
  readonly gain: number
}

/**
 * The default offset of the fake performance.now() timeline from the fake audio clock, in
 * milliseconds: clearly not zero, so a test that forgets to map a MIDI timestamp fails.
 */
export const FAKE_PERFORMANCE_OFFSET_MS = 50_000

/**
 * Where the fake clock starts and the output latency it reports, both 0 by default, how far
 * the fake performance.now() timeline runs ahead of it (`FAKE_PERFORMANCE_OFFSET_MS` by default),
 * whether each part note sent to a bus sounds (every one by default), and the parts a bus says
 * failed (none by default).
 */
export interface FakeAudioRigOptions {
  readonly startTime?: number
  readonly outputLatency?: number
  readonly performanceOffsetMs?: number
  readonly partSounds?: (note: ScheduledPartNote<PartVoice>) => boolean
  readonly failedParts?: () => readonly PartVoice[]
}

/** The fake clock, wake-up timer and audio output, with the controls and queries a test needs. */
export interface FakeAudioRig {
  /** The fake output itself; `openOutput` returns this same object. */
  readonly output: AudioOutput
  /** The fake wake-up timer; `createWakeTimer` returns this same object. */
  readonly timer: WakeTimer
  /** Return the fake output and count the call. */
  readonly openOutput: () => AudioOutput
  /** How many times `openOutput` was called. */
  readonly openOutputCalls: () => number
  /** Return the fake timer. */
  readonly createWakeTimer: () => WakeTimer
  /** Whether the timer is started. */
  readonly timerRunning: () => boolean
  /**
   * A further wake-up timer on the same clock, for a part of the app beside the transport (the
   * session controller): a new one per call, woken after the transport's timer on every step.
   */
  readonly createExtraWakeTimer: () => FakeWakeTimer
  /** The fake clock's current time. */
  readonly now: () => AudioTime
  /** Move the clock forward by `seconds`, waking the timer after every step. */
  readonly advance: (seconds: number) => void
  /** Move the clock forward to `t`, waking the timer after every step. */
  readonly advanceTo: (t: AudioTime) => void
  /** Every recorded call, in order. */
  readonly events: () => readonly FakeAudioEvent[]
  /** Every scheduled click, in order. */
  readonly clicks: () => readonly FakeClickEvent[]
  /** The value of one gain at time `t`. */
  readonly gainAt: (gain: MixGain, t: AudioTime) => number
  /** The clicks that actually sound, with the gain they sound at. */
  readonly audibleClicks: () => readonly AudibleClick[]
  /** Every scheduled backing note, in order. */
  readonly backingNotes: () => readonly FakeBackingEvent[]
  /** The backing notes that actually sound, with the gain they sound at. */
  readonly audibleBacking: () => readonly AudibleBackingNote[]
  /** Every scheduled guide note, in order. */
  readonly guideNotes: () => readonly FakeGuideEvent[]
  /** The guide notes that actually start sounding, with the gain they sound at. */
  readonly audibleGuide: () => readonly AudibleGuideNote[]
  /** Every scheduled accompaniment part note, in order. */
  readonly partNotes: () => readonly FakePartEvent[]
  /** Report an interruption to every `onInterrupted` listener, as the browser would. */
  readonly interrupt: () => void
  /** Change the output latency the output reports from now on. */
  readonly setOutputLatency: (seconds: number) => void
  /** The performance.now() time, in milliseconds, that audio time `audioTime` corresponds to. */
  readonly performanceTimeAt: (audioTime: AudioTime) => number
}

/** A fake wake-up timer, with whether it is started and how many times it was disposed. */
export interface FakeWakeTimer extends DisposableWakeTimer {
  readonly running: () => boolean
  readonly disposals: () => number
}

/** The fake timer plus the hook the clock uses to wake it. */
interface FakeTimer extends FakeWakeTimer {
  readonly wake: () => void
}

/**
 * A wake-up timer that fires only when the fake clock steps. It throws on a start while
 * started, on a stop while stopped, on a dispose while started, and on any start or dispose once
 * disposed, so an owner that loses track of it fails loudly.
 */
function createFakeTimer(): FakeTimer {
  let onWake: (() => void) | null = null
  let disposals = 0
  return {
    start: (listener) => {
      if (disposals > 0) throw new Error('fake wake timer: start once disposed')
      if (onWake !== null) throw new Error('fake wake timer: start while already started')
      onWake = listener
    },
    stop: () => {
      if (onWake === null) throw new Error('fake wake timer: stop while not started')
      onWake = null
    },
    dispose: () => {
      if (disposals > 0) throw new Error('fake wake timer: disposed twice')
      if (onWake !== null) throw new Error('fake wake timer: dispose while still started')
      disposals += 1
    },
    wake: () => onWake?.(),
    running: () => onWake !== null,
    disposals: () => disposals,
  }
}

/**
 * The value one gain holds at `t`, Web Audio style: the value set with the latest `at`
 * not after `t`, a later call winning a tie. Throws if the gain was never set by `t`, because a
 * click heard through an unset gain would mean the transport forgot to apply the mix.
 */
function gainValueAt(events: readonly FakeAudioEvent[], gain: MixGain, t: AudioTime): number {
  let found: FakeGainEvent | null = null
  for (const event of events) {
    if (event.kind !== 'gain' || event.gain !== gain || event.at > t) continue
    if (found === null || event.at >= found.at) found = event
  }
  if (found === null) throw new Error(`fake audio: gain ${gain} was never set by ${t}`)
  return found.value
}

/**
 * Whether a sound (a click, a backing note or a guide note) is silenced by its bus's fade.
 * Simplification: any sound starting at or after the start of a fade on its bus counts as silent,
 * rather than sounding at a partial gain.
 */
function fadedOut(
  events: readonly FakeAudioEvent[],
  sound: FakeClickEvent | FakeBackingEvent | FakeGuideEvent,
): boolean {
  return events.some((e) => e.kind === 'fade' && e.bus === sound.bus && e.at <= sound.at)
}

/**
 * The clicks the player hears. A click sounds when the click volume is above zero at its
 * time, its route is `count-in`, the click is forced on at its time (the latest force recorded on
 * its bus before it was scheduled ends after it) or the click is enabled at its time, and its bus
 * has not started fading by then (see `fadedOut`).
 */
// @test-link [[rule_count_in_always_clicks]]
// @test-link [[rule_jam_click_runs_until_phrase_one]]
export function audibleClicksOf(events: readonly FakeAudioEvent[]): AudibleClick[] {
  const audible: AudibleClick[] = []
  const forcedUntil = new Map<number, AudioTime>()
  for (const event of events) {
    if (event.kind === 'force-click') forcedUntil.set(event.bus, event.until)
    if (event.kind !== 'click' || fadedOut(events, event)) continue
    const gain = gainValueAt(events, 'click-volume', event.at)
    const forced = event.at < (forcedUntil.get(event.bus) ?? Number.NEGATIVE_INFINITY)
    const enabled =
      event.route === 'count-in' || forced || gainValueAt(events, 'click-enable', event.at) === 1
    if (gain > 0 && enabled) audible.push({ ...event, gain })
  }
  return audible
}

/**
 * The backing notes the player hears. A note sounds when the backing on/off gain and the
 * backing volume are both above zero at its start, and its bus has not started fading by then
 * (see `fadedOut`).
 */
// @test-link [[req_session_backing_track]]
// @test-link [[req_session_audio_mix]]
export function audibleBackingOf(events: readonly FakeAudioEvent[]): AudibleBackingNote[] {
  const audible: AudibleBackingNote[] = []
  for (const event of events) {
    if (event.kind !== 'backing' || fadedOut(events, event)) continue
    const gain = gainValueAt(events, 'backing-volume', event.at)
    const enabled = gainValueAt(events, 'backing-enable', event.at) > 0
    if (gain > 0 && enabled) audible.push({ ...event, gain })
  }
  return audible
}

/**
 * The guide notes the player hears start. A note sounds when its guide's on/off gain and
 * volume are both above zero at its start, and its bus has not started fading by then (see
 * `fadedOut`). It does not judge a note switched off while it rings.
 */
// @test-link [[req_guide_playback]]
// @test-link [[rule_guide_switch_takes_effect]]
export function audibleGuideOf(events: readonly FakeAudioEvent[]): AudibleGuideNote[] {
  const audible: AudibleGuideNote[] = []
  for (const event of events) {
    if (event.kind !== 'guide' || fadedOut(events, event)) continue
    const gain = gainValueAt(events, `${event.role}-volume`, event.at)
    const enabled = gainValueAt(events, `${event.role}-enable`, event.at) > 0
    if (gain > 0 && enabled) audible.push({ ...event, gain })
  }
  return audible
}

/** An audio output that records every call it passes on, and the log it writes. */
export interface RecordedAudioOutput {
  /** The recording output: hand this to the transport in place of the inner one. */
  readonly output: AudioOutput
  /** Every recorded call, in call order. */
  readonly events: () => readonly FakeAudioEvent[]
}

/**
 * Wrap `inner` so every gain change, bus opening, scheduled click, backing note or guide
 * note and fade is passed on
 * and then recorded as a `FakeAudioEvent`, stamped with `inner.now()` at the call. Buses are
 * numbered from 1 in opening order. A call the inner output rejects throws and is not recorded.
 */
// @test-link [[rule_playhead_follows_audio_clock]]
export function recordAudioOutput(inner: AudioOutput): RecordedAudioOutput {
  const log: FakeAudioEvent[] = []
  let busCount = 0

  /** Open one bus on `inner`, numbered in opening order, recording what it schedules. */
  function openSessionBus(): SessionBus {
    const innerBus = inner.openSessionBus()
    busCount += 1
    const bus = busCount
    log.push({ kind: 'open-bus', bus, scheduledAt: inner.now() })
    return {
      scheduleClick: (click) => {
        innerBus.scheduleClick(click)
        log.push({ kind: 'click', bus, ...click, scheduledAt: inner.now() })
      },
      scheduleBackingNote: (note) => {
        innerBus.scheduleBackingNote(note)
        log.push({ kind: 'backing', bus, ...note, scheduledAt: inner.now() })
      },
      scheduleGuideNote: (note) => {
        innerBus.scheduleGuideNote(note)
        log.push({ kind: 'guide', bus, ...note, scheduledAt: inner.now() })
      },
      schedulePartNote: (note) => {
        const sounded = innerBus.schedulePartNote(note)
        log.push({ kind: 'part', bus, ...note, sounded, scheduledAt: inner.now() })
        return sounded
      },
      failedParts: () => innerBus.failedParts(),
      fadeOut: (at, duration) => {
        innerBus.fadeOut(at, duration)
        log.push({ kind: 'fade', bus, at, duration, scheduledAt: inner.now() })
      },
      forceClickUntil: (until) => {
        innerBus.forceClickUntil(until)
        log.push({ kind: 'force-click', bus, until, scheduledAt: inner.now() })
      },
    }
  }

  return {
    output: {
      now: () => inner.now(),
      outputLatency: () => inner.outputLatency(),
      anchor: () => inner.anchor(),
      setGain: (gain, value, at) => {
        inner.setGain(gain, value, at)
        log.push({ kind: 'gain', gain, value, at, scheduledAt: inner.now() })
      },
      openSessionBus,
      onInterrupted: (listener) => inner.onInterrupted(listener),
    },
    events: () => [...log],
  }
}

/**
 * A session bus that makes no sound, its part notes said to sound as `partSounds` answers and
 * its failed parts `failedParts`: the fake output's buses, whose calls the recorder logs.
 */
function silentBus(
  partSounds: (note: ScheduledPartNote<PartVoice>) => boolean,
  failedParts: () => readonly PartVoice[],
): SessionBus {
  return {
    scheduleClick: () => {},
    scheduleBackingNote: () => {},
    scheduleGuideNote: () => {},
    schedulePartNote: partSounds,
    failedParts,
    fadeOut: () => {},
    forceClickUntil: () => {},
  }
}

/**
 * Build a fake audio rig whose clock starts at `startTime` and only moves when the test
 * advances it. The clock steps on the grid `startTime + k * WAKE_INTERVAL_SECONDS`, so long runs
 * do not drift; an advance that ends between two grid points takes a shorter last step. Its clock
 * anchor pairs the clock's time with a fake performance.now() timeline running
 * `performanceOffsetMs` ahead of it, so a fake MIDI message stamped `performanceTimeAt(t)` maps
 * onto audio time `t`.
 */
// @test-link [[rule_playhead_follows_audio_clock]]
export function createFakeAudioRig(options: FakeAudioRigOptions = {}): FakeAudioRig {
  const startTime = options.startTime ?? 0
  let latency = options.outputLatency ?? 0
  const performanceOffsetMs = options.performanceOffsetMs ?? FAKE_PERFORMANCE_OFFSET_MS
  let current = startTime
  let ticks = 0
  let openCalls = 0
  const interruptListeners: (() => void)[] = []
  const timer = createFakeTimer()
  const extraTimers: FakeTimer[] = []

  /** The fake performance.now() time, in milliseconds, of audio time `audioTime`. */
  function performanceTimeAt(audioTime: AudioTime): number {
    return audioTime * MILLISECONDS_PER_SECOND + performanceOffsetMs
  }

  const recorded = recordAudioOutput({
    now: () => current,
    outputLatency: () => latency,
    anchor: () => ({ audioTime: current, performanceTimeMs: performanceTimeAt(current) }),
    setGain: () => {},
    openSessionBus: () =>
      silentBus(options.partSounds ?? (() => true), options.failedParts ?? (() => [])),
    onInterrupted: (listener) => interruptListeners.push(listener),
  })
  const output = recorded.output

  /** Step the clock to `target`, one wake-up interval at a time, waking after each step. */
  function advanceTo(target: AudioTime): void {
    if (!Number.isFinite(target)) throw new Error(`fake clock: target ${target} is not finite`)
    if (target < current)
      throw new Error(`fake clock: cannot move back from ${current} to ${target}`)
    while (current < target) {
      const boundary = startTime + (ticks + 1) * WAKE_INTERVAL_SECONDS
      if (boundary <= target + SAME_TIME_EPSILON) {
        ticks += 1
        current = Math.abs(boundary - target) <= SAME_TIME_EPSILON ? target : boundary
      } else {
        current = target
      }
      timer.wake()
      extraTimers.forEach((extra) => extra.wake())
    }
  }

  return {
    output,
    timer,
    openOutput: () => {
      openCalls += 1
      return output
    },
    openOutputCalls: () => openCalls,
    createWakeTimer: () => timer,
    timerRunning: () => timer.running(),
    createExtraWakeTimer: () => {
      const extra = createFakeTimer()
      extraTimers.push(extra)
      return extra
    },
    now: () => current,
    advance: (seconds) => {
      if (!(seconds >= 0)) throw new Error(`fake clock: cannot advance by ${seconds}`)
      advanceTo(current + seconds)
    },
    advanceTo,
    events: recorded.events,
    clicks: () => recorded.events().filter((e): e is FakeClickEvent => e.kind === 'click'),
    gainAt: (gain, t) => gainValueAt(recorded.events(), gain, t),
    audibleClicks: () => audibleClicksOf(recorded.events()),
    backingNotes: () =>
      recorded.events().filter((e): e is FakeBackingEvent => e.kind === 'backing'),
    audibleBacking: () => audibleBackingOf(recorded.events()),
    guideNotes: () => recorded.events().filter((e): e is FakeGuideEvent => e.kind === 'guide'),
    audibleGuide: () => audibleGuideOf(recorded.events()),
    partNotes: () => recorded.events().filter((e): e is FakePartEvent => e.kind === 'part'),
    interrupt: () => interruptListeners.forEach((listener) => listener()),
    setOutputLatency: (seconds) => {
      latency = seconds
    },
    performanceTimeAt,
  }
}
