/**
 * The workspace shell's Jam host seam (./WorkspaceShell.vue), first-load code: the line between
 * what the shell keeps of Jam in the first load and what it reaches only once Jam's code has
 * loaded. It holds the workspace's mode (./use-workspace-mode.ts), session mode at every load, with
 * its loading state and Jam's load-failure notice (`Try again`, `Dismiss`); the controls'
 * read-only; and Jam's host (./use-jam-host.ts, Jam's code), made once in a visit, inside an effect
 * scope of the shell's that stops with the shell, by the factory Jam's loaded entry hands
 * (src/jam/jam-mode.ts), the first time Jam's code loads through the seam: a first press of `Jam`,
 * or a Jam session's Review loading it through the workspace's Jam ports, which the seam provides
 * at setup (`REVIEW_JAM_PORTS`, ./review-jam-ports.ts) and forwards to the host's. The host is made
 * before the mode or the Review sees the loaded code. The shell's readings of Jam bind through
 * the seam, each with its before-the-load value until the host exists: nothing of Jam's.
 */
import { computed, effectScope, nextTick, provide, shallowRef, type ComputedRef } from 'vue'

import type { PostPrewarm } from '@/composables/generation-session-prewarm'
import type { GenerationSession } from '@/composables/use-generation-session'
import type { WorkspaceSessionResult } from '@/composables/workspace-session-result'
import type { ExpectedNoteIdentity } from '@/domain/acknowledgement/expected-note'
import type { InstrumentProfileId } from '@/domain/profile/instrument-profiles'
import type { AudioTransport } from '@/audio/audio-transport'
import type { JamNoteMeaning } from '@/jam/jam-idle-notes'
import type { JamSettingsChange } from '@/jam/jam-settings'
import type { JamControlsProps, JamStaffState, JamWorkspaceProps } from '@/jam/jam-view-types'
import type { PlayedNoteEvent } from '@/midi/played-note-tracker'
import type { JamPregenerationLoader } from './jam-host/jam-pregeneration'
import type { JamSessionCue } from './jam-host/jam-session-cue'
import { loadJamMode, type JamModeModule } from './load-jam-mode'
import { REVIEW_JAM_PORTS, type ReviewJamPorts } from './review-jam-ports'
import { injectSaveSettings } from './save-settings-injection'
import type { JamBarView, JamPortsAndBarSeams } from './jam-host/use-jam-bar'
import type { JamHost } from './jam-host/use-jam-host'
import type { JamCue } from './jam-host/use-jam-idle-cue'
import type { JamViewPropsSeams } from './jam-host/use-jam-view-props'
import type { KeptDoodleGeneration, KeptDoodlePhraseView } from './jam-host/use-kept-doodle-phrase'
import {
  useWorkspaceMode,
  type WorkspaceModeDependencies,
  type WorkspaceModeState,
} from './use-workspace-mode'
import type { SessionController } from '@/shared/workspace-session-controller-types'

/** What the Jam host seam reaches of the shell, every reading current when called. */
export interface JamHostSeamDependencies
  extends
    Pick<WorkspaceModeDependencies, 'sessionActive' | 'reviewShowing' | 'onHeldChange'>,
    Pick<JamPortsAndBarSeams, 'closeReview' | 'header'> {
  /** Session mode's Idle state: its controls, my instrument, its operation and figure levels. */
  readonly idle: () => GenerationSession<WorkspaceSessionResult>['state']
  /** The session controller; null while its lazy chunk loads. */
  readonly controller: () => SessionController | null
  /** The loaded controller; a session action reaching here before it loads is a defect. */
  readonly requireController: () => SessionController
  readonly audio: AudioTransport
  /** The generation worker's prewarm port, for Jam's Idle prewarm; null when off. */
  readonly prewarm: () => PostPrewarm | null
  /** Jam's settings records as the load handed them, undecoded. */
  readonly jamSettingsRecords: () => readonly unknown[]
  /** What Jam's phrase 1 from the kept doodle is generated with; null in a test. */
  readonly keptDoodleGeneration: KeptDoodleGeneration | null
  /** How Jam's own pre-generation queue is loaded; null in a test. */
  readonly jamPregeneration: JamPregenerationLoader | null
  /** The musical controls are read-only as a session holds them. */
  readonly controlsReadonly: () => boolean
  /** The shared instrument: the selected profile, and my instrument when one is saved. */
  readonly instrumentChoice: JamViewPropsSeams['instrument']
  /** The workspace's one shared system-position size. */
  readonly systemPositionUnits: () => number
  /** A sheet is open (the lexicon page counts as one). */
  readonly anySheetOpen: () => boolean
  /** `controller-status` shows a connected controller. */
  readonly controllerConnected: () => boolean
  /** Focus on the notice row's Jam `Try again`. */
  readonly focusJamTryAgain: () => void
  /** Focus on the workspace's fallback. */
  readonly focusFallback: () => void
  /** The mounted score panel, which engraves Jam's staff again; null once unmounted. */
  readonly scorePanel: () => { retryJamNotation: () => void } | null
  /** Session mode's instrument selection, which Jam's controls change too. */
  readonly selectInstrumentProfile: (id: InstrumentProfileId) => void
}

/** What the shell's template binds of Jam through the seam, and what its other parts read. */
export interface JamHostSeam {
  readonly workspaceMode: WorkspaceModeState
  /** The controls are read-only: a session, Jam opening, the Loading of Jam's phrase 1. */
  readonly settingsReadonly: ComputedRef<boolean>
  /** What Jam's staff shows while Jam mode shows; null otherwise (and before the host). */
  readonly jamStaffState: ComputedRef<JamStaffState | null>
  /** Jam's view reports what its staff shows. */
  readonly setJamStaffState: (state: JamStaffState | null) => void
  /** A doodle is kept in Jam mode. */
  readonly doodleKept: () => boolean
  /** `Start Jam`: a Jam on the kept doodle, else a fresh one. */
  readonly startJam: () => void
  /** Jam's phrase 1 written from the kept doodle, while Jam mode shows; null otherwise. */
  readonly keptPhraseView: ComputedRef<KeptDoodlePhraseView | null>
  /** Jam's staff for the kept doodle's phrase 1, from Jam's loaded code; null before the host. */
  readonly keptDoodleStaff: ComputedRef<JamModeModule['KeptDoodleStaff'] | null>
  /** Jam's staff shows `jam-notice`. */
  readonly jamNoticeShown: ComputedRef<boolean>
  /** The cue row's Jam parts, phase and part while a fresh Jam runs; null otherwise. */
  readonly freshJamCue: ComputedRef<JamSessionCue | null>
  /** What Jam's view is given; null before Jam's code, when no Jam view shows. */
  readonly jamViewProps: ComputedRef<JamWorkspaceProps | null>
  /** Jam's tempo while Jam mode shows, for the header's `tempo-readout`; null otherwise. */
  readonly jamTempo: ComputedRef<number | null>
  /** Jam's controls while Jam mode shows with its settings made; null otherwise. */
  readonly jamControls: ComputedRef<JamModeModule['JamControls'] | null>
  /** What Jam's controls are given; null before Jam's settings and `tap-tempo` exist. */
  readonly jamControlsProps: ComputedRef<JamControlsProps | null>
  /** `jam-needs-controller` shows, so `Start Jam` names it. */
  readonly needsController: ComputedRef<boolean>
  /** A Jam could start now. */
  readonly canStart: ComputedRef<boolean>
  /** What the cue row holds in `start-note-line`'s place in Jam mode; null otherwise. */
  readonly cue: ComputedRef<JamCue | null>
  /** The note of the kept doodle's phrase 1 the start marker points at; null with none named. */
  readonly startMarker: ComputedRef<ExpectedNoteIdentity | null>
  /** What a controller note means at Jam mode's Idle now (`ignored` before Jam's code). */
  readonly meaningOf: (concertPitch: number) => JamNoteMeaning
  /** A controller note's event at Jam mode's Idle; before Jam's code, nothing. */
  readonly hear: (event: PlayedNoteEvent) => void
  /** The kept doodle's bar; null while Jam's code is not loaded or no doodle is kept. */
  readonly jamBar: ComputedRef<JamBarView | null>
  readonly handleJamSettingChange: (change: JamSettingsChange) => void
  readonly handleJamInstrumentChange: (id: InstrumentProfileId) => void
  readonly handleRetryJamNotation: () => void
  readonly handleDismissJamFailure: () => void
  /** `tap-tempo` pressed; nothing before Jam's code. */
  readonly tapTempoPress: () => void
  /** `tap-tempo`'s listening ended; nothing before Jam's code. */
  readonly tapTempoEnd: () => void
}

/**
 * The shell's Jam host seam, called in its setup: the workspace's mode, the controls' read-only,
 * the Jam ports provided to a Jam session's Review, and Jam's host made once Jam's code loads.
 */
// @spec-link [[module_jam_host_seam]]
export function useJamHostSeam(deps: JamHostSeamDependencies): JamHostSeam {
  /** Stops with the shell: the host's effects run in it. */
  const scope = effectScope()
  const host = shallowRef<JamHost | null>(null)
  /** Jam's code the host was made from; null before. */
  const hostModule = shallowRef<JamModeModule | null>(null)
  const saveSettings = injectSaveSettings()

  /** The Loading of Jam's phrase 1 from the kept doodle runs (never before the host). */
  const jamPhraseRunning = (): boolean => host.value?.jamPhraseRunning.value ?? false

  /**
   * A failed opening of Jam mode sends focus to its notice's `Try again`, unless a sheet is
   * open as the wait ends: focus then stays in the sheet, the notice showing all the same.
   */
  // @spec-link [[module_workspace_mode]]
  function focusJamTryAgainOutsideSheets(): void {
    if (!deps.anySheetOpen()) deps.focusJamTryAgain()
  }

  /**
   * Jam's host, made once from Jam's loaded code inside the shell's scope; none once the shell
   * has unmounted (a load settling after it).
   */
  function makeHost(loaded: JamModeModule): void {
    if (host.value !== null || !scope.active) return
    const made = scope.run(() =>
      loaded.useJamHost({
        ...deps,
        workspaceMode,
        settingsReadonly: () => settingsReadonly.value,
        saveSettings,
      }),
    )
    if (made === undefined) throw new Error("jam host seam: the shell's scope has stopped")
    hostModule.value = loaded
    host.value = made
  }

  /** Jam's code through its one loader, the host made before anything sees the loaded code. */
  function loadJamHost(): Promise<JamModeModule> {
    return loadJamMode().then((loaded) => {
      makeHost(loaded)
      return loaded
    })
  }

  /** The made host; reaching it before Jam's code has loaded is a wiring defect. */
  function requireHost(what: string): JamHost {
    if (host.value === null) throw new Error(`jam host seam: ${what} before Jam's code loaded`)
    return host.value
  }

  // The workspace's mode: session mode at every load, Jam's code loaded on the first press of Jam.
  // @spec-link [[module_workspace_mode]]
  const workspaceMode = useWorkspaceMode({
    operationRunning: () => deps.idle().operation !== 'idle' || jamPhraseRunning(),
    sessionActive: deps.sessionActive,
    reviewShowing: deps.reviewShowing,
    load: loadJamHost,
    onHeldChange: deps.onHeldChange,
    onLoadFailed: () => void nextTick(focusJamTryAgainOutsideSheets),
  })
  /**
   * The controls are read-only: during a session, as the session holds them, while Jam opens, and
   * during the Loading of Jam's phrase 1.
   */
  const settingsReadonly = computed(
    () => deps.controlsReadonly() || workspaceMode.opening.value || jamPhraseRunning(),
  )

  // What a Jam session's Review reaches of the workspace's Jam: the host's ports once it is made,
  // and Jam's code through the seam's loader, so whichever loads it first makes the host.
  const ports: ReviewJamPorts = {
    keyAndMode: (jam) => requireHost("the Review's Jam key and mode").ports.keyAndMode(jam),
    instrument: () => requireHost("the Review's instrument").ports.instrument(),
    useAnswer: (jam, answer) => requireHost('Jam in {answer}').ports.useAnswer(jam, answer),
    jamAgain: (reviewed) => requireHost('Jam again on this doodle').ports.jamAgain(reviewed),
    // No doodle can be kept before Jam's code loads, so there is nothing to decline.
    declined: (sessionKey) => host.value?.ports.declined(sessionKey),
    loaded: () => (host.value === null ? null : hostModule.value),
    load: loadJamHost,
  }
  provide(REVIEW_JAM_PORTS, ports)

  /** Jam's load-failure notice's `Dismiss`: the notice goes, focus to the fallback. */
  // @spec-link [[module_workspace_mode]]
  function handleDismissJamFailure(): void {
    workspaceMode.dismissFailure()
    deps.focusFallback()
  }

  return {
    workspaceMode,
    settingsReadonly,
    jamStaffState: computed(() => host.value?.jamStaffState.value ?? null),
    setJamStaffState: (state) => {
      // Jam's view, the only one to report it, shows only once the host is made.
      if (host.value !== null) host.value.jamStaffState.value = state
    },
    doodleKept: () => (host.value?.keptDoodle.kept.value ?? null) !== null,
    startJam: () => requireHost('Start Jam').keptDoodleJam.start(),
    keptPhraseView: computed(() => host.value?.keptPhrase.view.value ?? null),
    keptDoodleStaff: computed(() =>
      host.value === null ? null : (hostModule.value?.KeptDoodleStaff ?? null),
    ),
    jamNoticeShown: computed(() => host.value?.freshJam.noticeShown.value ?? false),
    freshJamCue: computed(() => host.value?.freshJam.cue.value ?? null),
    jamViewProps: computed(() => host.value?.jamViewProps.value ?? null),
    jamTempo: computed(() => host.value?.jamTempo.value ?? null),
    jamControls: computed(() => host.value?.jamControls.value ?? null),
    jamControlsProps: computed(() => host.value?.jamControlsProps.value ?? null),
    needsController: computed(() => host.value?.jamIdleCue.needsController.value ?? false),
    canStart: computed(() => host.value?.jamIdleCue.canStart.value ?? false),
    cue: computed(() => host.value?.jamIdleCue.cue.value ?? null),
    startMarker: computed(() => host.value?.jamIdleCue.startMarker.value ?? null),
    meaningOf: (concertPitch) => host.value?.jamIdleCue.meaningOf(concertPitch) ?? 'ignored',
    hear: (event) => host.value?.jamIdleCue.hear(event),
    jamBar: computed(() => host.value?.jamBar.value ?? null),
    handleJamSettingChange: (change) =>
      requireHost("a change of Jam's settings").handleJamSettingChange(change),
    handleJamInstrumentChange: (id) => {
      if (host.value === null) deps.selectInstrumentProfile(id)
      else host.value.handleJamInstrumentChange(id)
    },
    handleRetryJamNotation: () =>
      requireHost('Retry notation in Jam mode').handleRetryJamNotation(),
    handleDismissJamFailure,
    tapTempoPress: () => host.value?.jamTapTempo.press(),
    tapTempoEnd: () => host.value?.jamTapTempo.end(),
  }
}
