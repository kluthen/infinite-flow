<script setup lang="ts">
/**
 * The phrase-workspace layout root: composes the header, the score panel, the below-score control
 * sheet, and the portrait guard around one already-constructed session. Owns no session state
 * itself -- it only forwards `ControlPanel`'s typed events onto the session's own actions, exactly
 * as the parallel controls-work contract defines them. It also builds the one volume popover of the
 * audio mix, which the toolbar's and the phone's compact `Volume` share and a session's start and
 * end close. It runs the screen's side of a practice session over the session controller: the Start
 * click (popover closed, session started, the one jump), Stop, the musical controls locked while a
 * session runs, and where focus goes when it ends. A stale phrase 1 has Start, or the starting
 * note, open the stale-phrase prompt instead (./StalePhrasePrompt.vue, loaded on demand), whose
 * `Start with this phrase` takes the same start and jump. It also hosts the controller connection: the
 * header `controller-status` it feeds, the click that opens the lazily loaded connection sheet,
 * whether the sheet is open (reported to the workspace as it changes), where focus goes when
 * the sheet closes, and the sheet's confirmed `Use for my instrument` (or `Use and erase`), saved
 * and selected through the My instrument sheet's host with the kept sessions of my instrument the
 * controller counts. It also runs the last session's Review from the screen: `Close review` and
 * `Review last session`, each scrolling the page to its top and moving focus. While a session runs,
 * the read-only controls show what the controller says the phrase now sounding was generated with,
 * the preset bar's description line keeping the text of the session's start settings, and nothing
 * is announced; at the end they show the player's own choices again. The page's `Vary settings`,
 * `Tension across phrases` and `Rising tempo` choices go to the controller and, once it accepts
 * them, are saved; the Tension control never shows a phrase's step across phrases. During a
 * session the tempo control shows the exact tempo in effect, and the tempo field notes the tempo a
 * rising-tempo session reached (./use-rising-tempo-control.ts). It sets the staff's one shared
 * system-position size from the saved my instrument's written range, for the staff and the Review
 * alike. The saved review preferences and "During a session" choices it is given are where the
 * Review's export choices and the options (while the controller loads) start from. It shows the
 * notice row over the load's outcome and save policy, and the reports of the deletions of damaged
 * kept sessions it is given (./use-app-notices.ts): `Dismiss` sends focus to the first enabled
 * of the session action, the phrase action and `controller-status`; `Reload` reloads the page. It
 * ends with the page footer and hosts the Your data sheet (./use-your-data.ts), opened from the
 * footer, the session list's header and the storage-full notice, loaded on demand. It hosts the
 * preset bar's actions and the preset sheet (./use-preset-sheet.ts), loaded on demand, whose
 * refused saves the notice row tells. Its Jam host seam (./use-jam-host-seam.ts) holds the
 * workspace's mode (./use-workspace-mode.ts) and makes Jam's host (./use-jam-host.ts), which holds
 * all of Jam below, when Jam's code loads; session mode at every load: the header's mode
 * switch changes it, Jam's view takes the staff's
 * place while Jam mode shows, and while Jam mode opens the controls are read-only and both header
 * actions disabled; whether session mode is held is reported to the workspace as it changes. A
 * failed opening shows Jam's load-failure notice in the notice row, focus on its `Try again`
 * unless a sheet is open, when focus stays in the sheet.
 * Jam's view is given Jam's own written key and collection (./use-jam-settings.ts), the shared
 * instrument and the shared system-position size; the shell keeps what Jam's staff shows, for
 * the header's `Retry notation`, which has Jam's staff engraved again. Jam's view is also given
 * the prewarm port (none while the prewarm policy is off) and Jam's controls and figure levels, for
 * Jam's Idle prewarm (./use-jam-view-props.ts gives these props). While Jam mode shows, Jam's
 * controls (Jam's code) take the control panel's place, showing Jam's own settings, each change saved by Jam's code, and the shared instrument,
 * read-only as session mode's are (during the Loading of Jam's phrase 1 too); their doodle readings
 * are a running fresh Jam's once phrase 1 enters, else the kept doodle's, empty with none kept.
 * Session mode's instrument switches are held while Jam mode opens or shows: an
 * instrument changed there is applied to session mode as a switch on returning. In Jam mode the cue row holds Jam's Idle cue
 * (./use-jam-idle-cue.ts): the home note while a fresh Jam could start, or `jam-needs-controller`
 * without a connected controller, which `Start Jam` names. It holds Jam mode's kept doodle
 * (./use-kept-doodle-host.ts), which a Jam's end with a review and `Jam again on this doodle` keep,
 * and Jam's phrase 1 written from it at Idle (./use-kept-doodle-phrase.ts), with its own state and
 * staff, which the score panel and the header's phrase action show in Jam mode with a doodle kept;
 * its Loading holds the mode switch and Jam's controls read-only, as session mode's does. Jam's
 * own pre-generation queue (./use-jam-pregeneration.ts), apart from session mode's, prepares the
 * phrases a Jam on the kept doodle plays after that phrase 1. The kept doodle's bar (`jam-bar`,
 * ./use-jam-bar.ts) lets it go on `New doodle` and offers its suggestion at Idle. Jam's tap tempo
 * (./use-tap-tempo-host.ts) gives `tap-tempo` in Jam's controls its view and sets Jam's tempo from
 * its taps, as a change by hand; while it listens, Jam's Idle cue hides the starting note and the
 * controller's notes there are taps.
 */
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'

import type { PostPrewarm } from '@/composables/generation-session-prewarm'
import type { GenerationSession } from '@/composables/use-generation-session'
import type { WorkspaceSessionResult } from '@/composables/workspace-session-result'
import ControlPanel from '@/components/controls/ControlPanel.vue'
import type { WrittenPhrase } from '@/domain/notation/written-phrase-types'
import type { NotationError } from '@/notation/notation-error'
import type { StaffLayoutInputs } from '@/notation/staff-fit-types'
import type { AudioTransport } from '@/audio/audio-transport'
import type { SoundLibraryStatus } from '@/audio/sound-library-loader'
import type { SavedDataLoad } from '@/storage-bootstrap'
import { selectedInstrumentProfile } from '@/domain/generation/generation-intent'
import { instrumentClefOf } from '@/domain/profile/instrument-clef'
import type { MidiController } from '@/midi/midi-controller-state'
import { planSystemPositionUnits, type WrittenRangeInClef } from '@/notation/notation-layout-policy'
import { loadVexflowEngraver } from '@/notation/vexflow-engraver-loader'
import {
  DEFAULT_REVIEW_PREFERENCES,
  DEFAULT_SESSION_OPTIONS,
  type ReviewPreferences,
  type SessionOptionChoices,
} from '@/storage/records/setting-defaults'
import AppNoticeRow from './AppNoticeRow.vue'
import LayoutFooter from './LayoutFooter.vue'
import WorkspaceHeader from './WorkspaceHeader.vue'
import ScorePanel from './ScorePanel.vue'
import OrientationNotice from './OrientationNotice.vue'
import { createMixVolumePopover } from '../../workspace/mix-volume-popover'
import type { SessionJumpView } from '../../workspace/session/session-start-jump'
import { createWorkspaceStarts } from '../../workspace/session/workspace-starts'
import { createWorkspaceFocusMoves } from '../../workspace/session-end-focus'
import type { SessionController } from '@/shared/workspace-session-controller-types'
import {
  useControllerConnection,
  type RememberedControllerStore,
} from './use-controller-connection'
import { useControlPanelActions } from './use-control-panel-actions'
import { useReviewNavigation } from './use-review-navigation'
import { useSessionOptions } from './use-session-options'
import { injectSaveSettings } from '../../workspace/save-settings-injection'
import { createRefusedPresetSaves, useAppNotices } from './use-app-notices'
import type { DamagedSessionReports } from '../../workspace/session/workspace-kept-sessions-seam'
import { useShownSettings } from './use-shown-settings'
import { useWorkspaceFocus } from './use-workspace-focus'
import { useMyInstrumentSheet } from './use-my-instrument-sheet'
import { usePresetSheet, type PresetStore } from './use-preset-sheet'
import { useYourData } from './use-your-data'
import { useLexiconPage } from './use-lexicon-page'
import { useJamHostSeam } from '../../workspace/use-jam-host-seam'
import type { KeptDoodleGeneration } from '../../workspace/jam-host/use-kept-doodle-phrase'
import type { JamPregenerationLoader } from '../../workspace/jam-host/jam-pregeneration'
import type { HeldModeNoteRoute } from '../../workspace/session/workspace-session-midi'

// The stale-phrase prompt, in its own chunk: only a stale phrase 1 at a start needs it.
const StalePhrasePrompt = defineAsyncComponent(() => import('./StalePhrasePrompt.vue'))

const props = withDefaults(
  defineProps<{
    session: GenerationSession<WorkspaceSessionResult>
    pendingPhrase: WrittenPhrase | null
    handleEngraved: () => void
    handleNotationError: (error: NotationError) => void
    /** The staff failing to show a running session; it ends the session, never reaching Idle. */
    handleSessionStaffFailed: (error: NotationError) => void
    handleLayoutInputs: (inputs: StaffLayoutInputs) => void
    audio: AudioTransport
    /** The app's one MIDI controller, which `controller-status` shows and the sheet connects. */
    midi: MidiController
    /** The session controller; null while its lazy chunk loads (no session can start then). */
    controller: SessionController | null
    /** The load's outcome and the visit's save policy, which the notice row reads. */
    savedData: Pick<SavedDataLoad, 'outcome' | 'savePolicy'>
    /** The controller remembered from an earlier visit, and its saves; reselected at setup. */
    rememberedController: RememberedControllerStore
    /** Where the player presets are kept: their saves and a new one's id source. */
    presetStore: PresetStore
    /**
     * The reports of the deletions of damaged kept sessions, which the notice row apologises for
     * or tells refused; none by default.
     */
    damagedSessionReports?: DamagedSessionReports | null
    /** Reload the page (a notice's `Reload`); the window's own by default. */
    reloadPage?: () => void
    /** How the start's jump scrolls and measures the window; the window itself by default. */
    jumpView?: SessionJumpView
    /** Scroll the page instantly to its top (leaving or reopening the Review); the window's own by default. */
    scrollToPageTop?: () => void
    /**
     * The saved my instrument's written range in its clef, or null while none is saved; none by
     * default.
     */
    savedMyInstrumentRangeInClef?: WrittenRangeInClef | null
    /**
     * The saved review preferences, loaded before the first draw, which the Review's export
     * choices and Played notes switch start from; a first visit's by default.
     */
    savedReviewPreferences?: ReviewPreferences
    /**
     * The saved "During a session" choices, loaded before the first draw, which the options show
     * while the session controller loads (it starts from the same); a first visit's by default.
     */
    savedSessionOptions?: SessionOptionChoices
    /** The generation worker's prewarm port, for Jam's Idle prewarm; none (the default) when off. */
    prewarm?: PostPrewarm | null
    /** Jam's settings records as the load handed them, undecoded; none by default. */
    jamSettingsRecords?: readonly unknown[]
    /** What Jam's phrase 1 from the kept doodle is generated with; none (the default) in a test. */
    keptDoodleGeneration?: KeptDoodleGeneration | null
    /** How Jam's own pre-generation queue is loaded; none (the default) in a test. */
    jamPregeneration?: JamPregenerationLoader | null
    /**
     * The state of the page's one sound-library loader, which the mix reads; none (the default)
     * in a test, where the parts are never shown unavailable.
     */
    soundLibrary?: SoundLibraryStatus | null
  }>(),
  {
    // Default: the window's own instant scroll, measured against the layout viewport's height.
    jumpView: () => ({
      scrollBy: (options: Parameters<SessionJumpView['scrollBy']>[0]) => window.scrollBy(options),
      viewportBlockSize: () => document.documentElement.clientHeight,
    }),
    // Default: the window's own instant scroll to its top (a function prop's default is itself).
    scrollToPageTop: () => window.scrollTo({ top: 0, behavior: 'instant' }),
    // Default: the window's own reload (a function prop's default is itself).
    reloadPage: () => window.location.reload(),
    savedMyInstrumentRangeInClef: null,
    damagedSessionReports: null,
    savedReviewPreferences: () => DEFAULT_REVIEW_PREFERENCES,
    savedSessionOptions: () => DEFAULT_SESSION_OPTIONS,
    prewarm: null,
    jamSettingsRecords: () => [],
    keptDoodleGeneration: null,
    jamPregeneration: null,
    soundLibrary: null,
  },
)

const state = computed(() => props.session.state)

/** The shared instrument: the selected profile, and my instrument when one is saved. */
const instrumentChoice = computed(() => ({
  instrumentProfileId: state.value.controls.instrumentProfileId,
  myInstrument: state.value.myInstrument,
}))

/**
 * The one shared system-position size of the workspace, for the staff and the Review: from the
 * saved my instrument's written range in its clef, so it changes only when my instrument is saved
 * or deleted, never from one phrase to the next nor with the instrument selected.
 */
// @spec-link [[module_notation_layout_preflight]]
const systemPositionUnits = computed(() =>
  planSystemPositionUnits(props.savedMyInstrumentRangeInClef),
)

const layoutRoot = ref<HTMLElement | null>(null)
const header = ref<InstanceType<typeof WorkspaceHeader> | null>(null)
const scorePanel = ref<InstanceType<typeof ScorePanel> | null>(null)
const noticeRow = ref<InstanceType<typeof AppNoticeRow> | null>(null)
const footer = ref<InstanceType<typeof LayoutFooter> | null>(null)

// The one volume popover of the page: its id is unique, since the workspace is rendered once.
// @spec-link [[req_session_audio_mix]]
const mixPopover = createMixVolumePopover('mix-volume-popover')

/**
 * Warm the lazy VexFlow engraver chunk when the workspace mounts. main.ts already starts the import
 * before the app mounts, so this call only re-enters the memoized load; it is kept so the shell
 * also warms the chunk when mounted outside main.ts (the test harnesses, for example). A failure
 * here is not reported: `PhraseScore` retries the same memoized loader once a phrase actually needs
 * engraving, and surfaces any real failure through its own typed notation-error path at that point.
 */
onMounted(() => {
  void loadVexflowEngraver().catch(() => {})
})

/** True while a session runs, count-in included. */
// @spec-link [[service_session_controller]]
const sessionActive = computed(
  () => props.controller !== null && props.controller.state.phase !== 'idle',
)

// What the musical controls show, and the session's start settings for the preset bar.
const { controlsReadonly, shownSettings, startSettings } = useShownSettings({
  idle: () => state.value,
  controller: () => props.controller,
  sessionActive: () => sessionActive.value,
})

const emit = defineEmits<{
  /**
   * The connection sheet, the My instrument sheet, the Your data sheet or the preset sheet opened
   * or closed (also once at setup, closed): whether any is open, emitted synchronously inside the
   * change, so the workspace's flag, which keeps a MIDI note from starting a session, never lags
   * the sheets.
   */
  'connection-sheet-open-change': [open: boolean]
  /**
   * Session mode's hold began or ended (also once at setup, not held): held while Jam mode opens
   * or shows, when it prepares nothing and no note starts a session; emitted synchronously inside
   * the change, so the workspace's flag never lags the mode.
   */
  'session-mode-held-change': [held: boolean]
  /**
   * The note route of Jam mode's Idle, emitted once at setup: what a controller note means there
   * (the home note, while a fresh Jam could start) and the fresh Jam it starts.
   */
  'held-mode-notes-change': [route: HeldModeNoteRoute | null]
  /**
   * What follows a start by session mode's starting note, emitted once at setup: the start's one
   * instant jump, which the session controller makes once the note has started the session.
   */
  'after-note-start-change': [afterStart: () => void]
}>()

/** True while the review mode shows: a Review, or the session list in its place. */
const reviewShowing = computed(
  () =>
    props.controller?.state.review?.showing === true ||
    props.controller?.state.listShowing === true,
)

// The workspace's Jam through its seam (./use-jam-host-seam.ts): its mode, Jam's code loaded on
// the first press of Jam, and Jam's host made then (./use-jam-host.ts), with all the shell wires
// over it, Jam's Idle cue and the kept doodle's bar included.
const {
  workspaceMode,
  settingsReadonly,
  jamStaffState,
  setJamStaffState,
  doodleKept,
  startJam,
  keptPhraseView,
  keptDoodleStaff,
  jamNoticeShown,
  freshJamCue,
  jamViewProps,
  jamTempo,
  jamControls,
  jamControlsProps,
  needsController: jamNeedsController,
  canStart: jamCanStart,
  cue: jamCue,
  startMarker: keptStartMarker,
  meaningOf: jamNoteMeaningOf,
  hear: hearJamNote,
  jamBar,
  handleJamSettingChange,
  handleJamInstrumentChange,
  handleRetryJamNotation,
  handleDismissJamFailure,
  tapTempoPress,
  tapTempoEnd,
} = useJamHostSeam({
  idle: () => state.value,
  controller: () => props.controller,
  requireController,
  audio: props.audio,
  prewarm: () => props.prewarm,
  jamSettingsRecords: () => props.jamSettingsRecords,
  keptDoodleGeneration: props.keptDoodleGeneration,
  jamPregeneration: props.jamPregeneration,
  sessionActive: () => sessionActive.value,
  reviewShowing: () => reviewShowing.value,
  controlsReadonly: () => controlsReadonly.value,
  instrumentChoice: () => instrumentChoice.value,
  systemPositionUnits: () => systemPositionUnits.value,
  anySheetOpen: () => anySheetOpen.value,
  controllerConnected: () => controllerStatus.form.value.kind === 'connected',
  onHeldChange: (held) => {
    emit('session-mode-held-change', held)
    void props.session.actions.holdInstrumentSwitches(held)
  },
  focusJamTryAgain: () => requireNoticeRow().focusJamTryAgain(),
  focusFallback: () => focusFallback(),
  closeReview: (between) => reviewNavigation.closeReview(between),
  header: () => focusParts().header,
  scorePanel: () => scorePanel.value,
  selectInstrumentProfile: (id) => controlPanelActions.selectInstrumentProfile(id),
})

// The player presets' refused saves, which the preset actions tell and the notice row hears.
const refusedPresetSaves = createRefusedPresetSaves()

// The notice row's notice, held still while a session runs.
const {
  notice: appNotice,
  actionsDisabled: appNoticeActionsDisabled,
  dismiss: dismissAppNotice,
} = useAppNotices({
  source: props.savedData,
  sessionActive: () => sessionActive.value,
  ...(props.damagedSessionReports === null ? {} : { damagedSessions: props.damagedSessionReports }),
  refusedPresetSaves,
})

// The "During a session" options and the player's changes to them.
const {
  sessionOptionsReadonly,
  varySettings,
  varySettingsAvailable,
  allowedGroups,
  rhythmLockOn,
  allowedRhythmChanges,
  tensionAcrossPhrases,
  risingTempo,
  setRisingTempo: handleSetRisingTempo,
  setTensionAcrossPhrases: handleSetTensionAcrossPhrases,
  setVarySettings: handleSetVarySettings,
  setAllowedGroups: handleSetAllowedGroups,
  setRhythmLockOn: handleSetRhythmLockOn,
  setAllowedRhythmChanges: handleSetAllowedRhythmChanges,
} = useSessionOptions({
  controller: () => props.controller,
  requireController,
  controlsReadonly: () => settingsReadonly.value,
  savedSessionOptions: () => props.savedSessionOptions,
  saveSettings: injectSaveSettings(),
})

// The My instrument sheet, opened by `instrument-actions`; focus returns to that button.
// @spec-link [[req_my_instrument]]
const myInstrumentSheet = useMyInstrumentSheet({
  session: props.session,
  sessions: () => props.controller?.myInstrumentSessions() ?? null,
  focusInstrumentActions: () => {
    const button = workspacePart('.instrument-actions button')
    if (button instanceof HTMLElement) button.focus()
  },
})
// The Your data sheet, opened from the footer, the session list's header and the storage-full
// notice; it returns focus to its opener itself, else to the workspace's fallback.
// @spec-link [[req_your_data]]
const yourData = useYourData(() => sessionActive.value)
// The preset bar's actions and the preset sheet; focus returns to its opener or the preset box.
const presetSheet = usePresetSheet({
  session: props.session,
  controllerPhase: () => props.controller?.state.phase ?? null,
  savedData: props.savedData,
  store: props.presetStore,
  tellRefusedSave: refusedPresetSaves.tell,
  root: () => layoutRoot.value,
})
// The lexicon page (./use-lexicon-page.ts), opened from the footer's `Lexicon`, and its
// `#lexicon` history entry; it cannot open under a sheet, the stale-phrase prompt included.
const lexiconPage = useLexiconPage({
  sessionActive: () => sessionActive.value,
  sheetOpen: () => anySheetOpen.value || props.controller?.state.stalePhrasePrompt != null,
  workspace: () => layoutRoot.value,
  focusOpener: () => footer.value?.focusLexicon(),
  focusTryAgain: () => requireNoticeRow().focusLexiconTryAgain(),
  focusFallback: () => focusFallback(),
})
let connectionSheetShown = false
/** Tell the workspace whether any of its sheets is open now. */
// @spec-link [[module_session_starting_note]]
// @spec-link [[req_lexicon_page]]
function reportSheetsOpen(): void {
  const open =
    myInstrumentSheet.sheetOpen.value ||
    yourData.sheet.value !== null ||
    presetSheet.sheetOpen.value ||
    lexiconPage.shown.value
  emit('connection-sheet-open-change', connectionSheetShown || open)
}
watch(myInstrumentSheet.sheetOpen, reportSheetsOpen)
watch(yourData.sheet, reportSheetsOpen, { flush: 'sync' })
watch(presetSheet.sheetOpen, reportSheetsOpen, { flush: 'sync' })
watch(() => lexiconPage.shown.value, reportSheetsOpen, { flush: 'sync' })

// The header's `controller-status` and the connection sheet it opens.
const {
  controllerStatus,
  connectionSheetOpen,
  sheetComponent,
  sheetProps,
  open: openConnectionSheet,
  close: closeConnectionSheet,
} = useControllerConnection({
  midi: props.midi,
  audio: props.audio,
  profile: () =>
    selectedInstrumentProfile(state.value.controls.instrumentProfileId, state.value.myInstrument),
  clef: () => instrumentClefOf(state.value.controls.instrumentProfileId, state.value.myInstrument),
  myInstrument: () => state.value.myInstrument,
  sessionActive: () => sessionActive.value,
  controllerLost: () => props.controller !== null && props.controller.state.controllerLost !== null,
  onOpenChange: (open) => {
    connectionSheetShown = open
    reportSheetsOpen()
  },
  rememberedController: props.rememberedController,
})

/**
 * True while any sheet is open: the connection, My instrument, Your data or preset sheet, or the
 * lexicon page, which counts as one.
 */
const anySheetOpen = computed(
  () =>
    connectionSheetOpen.value ||
    myInstrumentSheet.sheetOpen.value ||
    yourData.sheet.value !== null ||
    presetSheet.sheetOpen.value ||
    lexiconPage.shown.value,
)

// The starts from the screen (./workspace-starts.ts): the Start click, Jam mode's starting note,
// what precedes a start and the start's one instant jump; and `Stop`.
const starts = createWorkspaceStarts({
  controller: requireController,
  root: () => layoutRoot.value,
  jumpView: () => props.jumpView,
  closeVolumePopover: () => mixPopover.closeForSessionStart(),
  clearLateRoomNotice: () => workspaceFocus.clearLateRoomNotice(),
  jamShowing: () => workspaceMode.jamView.value !== null,
  doodleKept,
  startJam,
})
emit('held-mode-notes-change', {
  meaningOf: jamNoteMeaningOf,
  start: starts.startByJamNote,
  hear: hearJamNote,
})
emit('after-note-start-change', starts.jumpAfterStart)

defineExpose({
  /** True while the connection sheet is open (see `ConnectionSheetHost.connectionSheetOpen`). */
  connectionSheetOpen,
})

/** The loaded controller; a session action reaching here before it loads is a defect. */
function requireController(): SessionController {
  if (props.controller === null)
    throw new Error('workspace shell: the session controller is not loaded')
  return props.controller
}

/** One element of the mounted workspace, found by its class; it must be there. */
function workspacePart(selector: string): Element {
  const element = layoutRoot.value?.querySelector(selector) ?? null
  if (element === null) throw new Error(`workspace shell: ${selector} is not mounted`)
  return element
}

/**
 * The mounted header and score panel the focus moves reach. Their refs are only null once
 * the shell unmounts, and the focus watchers stop before that (see `useWorkspaceFocus`), so a
 * missing one here is a defect.
 */
function focusParts(): {
  readonly header: InstanceType<typeof WorkspaceHeader>
  readonly scorePanel: InstanceType<typeof ScorePanel>
} {
  if (header.value === null || scorePanel.value === null)
    throw new Error('workspace shell: a focus move ran with the header or score panel unmounted')
  return { header: header.value, scorePanel: scorePanel.value }
}

// Focus moves to a focus target's element, and to the workspace's fallback.
const { focusTarget, focusFallback } = createWorkspaceFocusMoves(focusParts)

// Where focus goes at a session's end, when a late room notice lands, and when the sheet closes.
const workspaceFocus = useWorkspaceFocus({
  controller: requireController,
  idle: () => state.value,
  sessionActive: () => sessionActive.value,
  connectionSheetOpen: () => connectionSheetOpen.value,
  mixPopover,
  focusTarget,
  focusRoomNotice: () => focusParts().scorePanel.focusRoomNotice(),
  focusAfterConnectionSheet: () => focusParts().header.focusAfterConnectionSheet(),
  jamShowing: () => workspaceMode.jamView.value !== null,
  jamStaffState: () => jamStaffState.value,
})

// The review mode's moves: `Close review`, `Review last session`, `All sessions` from the cue row,
// and a start from a focused cue-row link.
const reviewNavigation = useReviewNavigation({
  controller: requireController,
  idle: () => state.value,
  sessionActive: () => sessionActive.value,
  header: () => focusParts().header,
  scrollToPageTop: () => props.scrollToPageTop(),
  focusReviewTitle: () => focusParts().scorePanel.focusReviewTitle(),
  focusTarget,
})

/** The mounted notice row; asking for it while it shows no notice is a defect. */
function requireNoticeRow(): InstanceType<typeof AppNoticeRow> {
  if (noticeRow.value === null) throw new Error('workspace shell: the notice row is not shown')
  return noticeRow.value
}

/** `Dismiss`: remove the notice, and move focus to the workspace's fallback. */
// @spec-link [[rule_failed_save_never_disturbs_session]]
function handleDismissAppNotice(): void {
  dismissAppNotice()
  focusFallback()
}

/** An Idle operation starting settles the end's landing: no late notice takes focus. */
watch(
  () => state.value.operation,
  (operation) => {
    if (operation !== 'idle') workspaceFocus.clearLateRoomNotice()
  },
)

// The control panel's setting events, forwarded onto the session's own actions.
const controlPanelActions = useControlPanelActions(props.session)
</script>

<template>
  <main ref="layoutRoot" class="layout-app" aria-labelledby="workspace-title">
    <WorkspaceHeader
      ref="header"
      :session="session"
      :controller="controller"
      :controller-status="controllerStatus.form.value"
      :workspace-mode="workspaceMode.view.value"
      :jam-staff-state="jamStaffState"
      :jam-needs-controller="jamNeedsController"
      :jam-can-start="jamCanStart"
      :jam-notice-shown="jamNoticeShown"
      :jam-phrase="keptPhraseView"
      :jam-tempo="jamTempo"
      @select-mode="workspaceMode.select"
      @retry-jam-notation="handleRetryJamNotation"
      @start-session="starts.startSession"
      @stop-session="starts.stopSession"
      @close-review="reviewNavigation.closeReview"
      @open-connection-sheet="openConnectionSheet"
    />
    <div class="layout-workspace">
      <AppNoticeRow
        v-if="appNotice !== null || workspaceMode.loadFailed.value || lexiconPage.loadFailed.value"
        ref="noticeRow"
        :notice="appNotice"
        :disabled="appNoticeActionsDisabled"
        :jam-load-failed="workspaceMode.loadFailed.value"
        :lexicon-load-failed="lexiconPage.loadFailed.value"
        @jam-try-again="workspaceMode.retry"
        @jam-dismiss="handleDismissJamFailure"
        @lexicon-try-again="lexiconPage.press"
        @lexicon-dismiss="lexiconPage.dismissFailure"
        @dismiss="handleDismissAppNotice"
        @reload="reloadPage"
        @your-data="yourData.open"
      />
      <ScorePanel
        ref="scorePanel"
        :session="session"
        :pending-phrase="pendingPhrase"
        :handle-engraved="handleEngraved"
        :handle-notation-error="handleNotationError"
        :handle-session-staff-failed="handleSessionStaffFailed"
        :handle-layout-inputs="handleLayoutInputs"
        :audio="audio"
        :sound-library="soundLibrary"
        :mix-popover="mixPopover"
        :controller="controller"
        :system-position-units="systemPositionUnits"
        :saved-review-preferences="savedReviewPreferences"
        :jam-view="workspaceMode.jamView.value"
        :jam-view-props="jamViewProps"
        :jam-cue="jamCue"
        :jam-session="freshJamCue"
        :kept-phrase="keptPhraseView"
        :kept-doodle-staff="keptDoodleStaff"
        :kept-start-marker="keptStartMarker"
        :jam-bar="jamBar"
        @jam-staff-state="setJamStaffState"
        @stop-session="starts.stopSession"
        @show-review="reviewNavigation.showReview"
        @show-sessions="reviewNavigation.showSessions"
        @scroll-to-top="props.scrollToPageTop()"
      />
      <component
        :is="jamControls"
        v-if="jamControls !== null && jamControlsProps !== null"
        v-bind="jamControlsProps"
        @change="handleJamSettingChange"
        @select-instrument-profile="handleJamInstrumentChange"
        @open-my-instrument="myInstrumentSheet.open"
        @tap-tempo-press="tapTempoPress"
        @tap-tempo-end="tapTempoEnd"
      />
      <ControlPanel
        v-else
        :controls="shownSettings.controls"
        :figure-levels="shownSettings.figureLevels"
        :chord-families="shownSettings.chordFamilies"
        :selection="shownSettings.selection"
        :presets="state.presets"
        :readonly="settingsReadonly"
        :note-density-context="state.noteDensityContext"
        :rising-tempo="risingTempo.on.value"
        :rising-tempo-available="risingTempo.available.value"
        :last-session-reached-tempo="risingTempo.lastSessionReachedTempo.value"
        :tension-across-phrases="tensionAcrossPhrases"
        :vary-settings="varySettings"
        :vary-settings-available="varySettingsAvailable"
        :allowed-groups="allowedGroups"
        :rhythm-lock-on="rhythmLockOn"
        :allowed-rhythm-changes="allowedRhythmChanges"
        :session-options-readonly="sessionOptionsReadonly"
        :start-settings="startSettings"
        :my-instrument="state.myInstrument"
        :instrument-actions-disabled="settingsReadonly || state.operation !== 'idle'"
        :preset-actions="presetSheet.row.value"
        :preset-actions-disabled="sessionActive || workspaceMode.opening.value"
        @open-my-instrument="myInstrumentSheet.open"
        @preset-action="presetSheet.act"
        @set-control="controlPanelActions.setControl"
        @set-figure-level="controlPanelActions.setFigureLevel"
        @set-chord-family-level="controlPanelActions.setChordFamilyLevel"
        @select-instrument-profile="controlPanelActions.selectInstrumentProfile"
        @select-preset="controlPanelActions.selectPreset"
        @set-rising-tempo="handleSetRisingTempo"
        @set-tension-across-phrases="handleSetTensionAcrossPhrases"
        @set-vary-settings="handleSetVarySettings"
        @set-allowed-groups="handleSetAllowedGroups"
        @set-rhythm-lock="handleSetRhythmLockOn"
        @set-allowed-rhythm-changes="handleSetAllowedRhythmChanges"
      />
    </div>
    <LayoutFooter
      ref="footer"
      :your-data-disabled="sessionActive || controller === null"
      :lexicon-disabled="sessionActive"
      :lexicon-loading="lexiconPage.loading.value"
      @open-your-data="yourData.open"
      @open-lexicon="lexiconPage.press"
    />
  </main>
  <component
    :is="sheetComponent"
    v-if="sheetComponent !== null && sheetProps !== null"
    v-bind="sheetProps"
    :my-instrument-sessions="myInstrumentSheet.sessions.value"
    :use-and-erase="myInstrumentSheet.useAndErase"
    @close="closeConnectionSheet"
    @use-for-my-instrument="myInstrumentSheet.useForMyInstrument"
  />
  <component
    :is="myInstrumentSheet.sheetComponent.value"
    v-if="
      myInstrumentSheet.sheetComponent.value !== null && myInstrumentSheet.sheetProps.value !== null
    "
    v-bind="myInstrumentSheet.sheetProps.value"
    @save="myInstrumentSheet.save"
    @close="myInstrumentSheet.close"
  />
  <component
    :is="yourData.sheet.value"
    v-if="yourData.sheet.value !== null && controller !== null"
    :controller="controller"
    :saved-data="savedData"
    :my-instrument="state.myInstrument"
    :presets="presetSheet.playerPresets"
    :midi="midi"
    :reload-page="reloadPage"
    :focus-fallback="focusFallback"
    @close="yourData.close"
  />
  <component
    :is="presetSheet.sheetComponent.value"
    v-if="presetSheet.sheetComponent.value !== null && presetSheet.sheetProps.value !== null"
    v-bind="presetSheet.sheetProps.value"
    @save-as-new="presetSheet.saveAsNew"
    @save-changes="presetSheet.saveChanges"
    @rename="presetSheet.rename"
    @close="presetSheet.close"
  />
  <StalePhrasePrompt
    v-if="controller?.state.stalePhrasePrompt"
    :controller="controller"
    :regenerate="session.actions.regenerate"
    :prepare-start="starts.prepareStart"
    :after-start="starts.jumpAfterStart"
    :focus-target="focusTarget"
    :focus-fallback="focusFallback"
  />
  <component :is="lexiconPage.view" />
  <OrientationNotice />
</template>
