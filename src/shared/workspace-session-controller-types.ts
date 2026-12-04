/**
 * The session controller's contract with the screen that binds to it and with the workspace that
 * builds it: the reactive state it exposes, its actions, and the error it throws at a caller that
 * breaks the contract. The seams it is built from live in `workspace-session-controller-seams.ts`
 * and are re-exported here; the controller itself is `workspace-session-controller.ts`.
 */
import type { MyInstrumentSessions } from '@/composables/use-generation-session'
import type { ExpectedNoteIdentity } from '@/domain/acknowledgement/expected-note'
import type { CountInDisplay } from '@/components/workspace/count-in-display'
import type { ExportableHistory } from '@/export/export-file'
import type { SessionHistory } from '@/session/session-history'
import type { SessionTransportEvent } from '@/session/session-runner'
import type { SessionStartBlocker } from '@/session/session-start-conditions'
import type { StartingNote } from '@/session/starting-note'
import type { SessionEndCause, SessionSettings } from '@/session/session-types'
import type {
  SessionWithoutPhraseOne,
  StartWithoutPhraseOne,
} from '@/components/workspace/workspace-session-without-phrase-one'
import type { StaffLayout } from '@/domain/notation/staff-layout'
import type { SessionStaff } from '@/components/notation/session-staff'
import type { KeptSessionRow } from '@/components/workspace/use-kept-sessions'
import type { ControllerLostCountdown } from '@/components/workspace/workspace-session-midi'
import type { StalePhrasePrompt } from '@/components/workspace/workspace-stale-phrase'
import type { RhythmChangeKind } from '@/domain/generation/request-rhythm-lock'
import type { AllowedGroups } from '@/session/settings-mutation-scales'
import type { ReviewedJamPart } from '@/workspace/session/session-jam-part'
import type { StartOnKeptDoodle } from '@/components/workspace/workspace-session-on-kept-doodle'

export type { KeptSessionsSeam } from '@/components/workspace/workspace-kept-sessions-seam'
export type {
  SessionWithoutPhraseOne,
  StartWithoutPhraseOne,
} from '@/components/workspace/workspace-session-without-phrase-one'
export type { StartOnKeptDoodle } from '@/components/workspace/workspace-session-on-kept-doodle'
export type {
  FramePort,
  SessionControllerClock,
  SessionControllerDependencies,
  StaffFitPlanner,
} from '@/components/workspace/workspace-session-controller-seams'

/** Where the session stands: no session, its count-in, or its phrases sounding. */
// @spec-link [[service_session_controller]]
export type SessionControllerPhase = 'idle' | 'count-in' | 'running'

/** A transport event without its time, which the controller raises to the engine's time floor. */
// @spec-link [[service_session_controller]]
export type UntimedEvent<E = SessionTransportEvent> = E extends unknown ? Omit<E, 'at'> : never

/** The count-in row while the count-in runs: one state per beat. */
// @spec-link [[rule_count_in_shown_on_screen]]
export type RunningCountIn = Extract<CountInDisplay, { over: false }>

/**
 * The Jam part an ended Jam hands Jam's code at its end with a review: the very Jam part its
 * Review shows, and the key its session is kept under.
 */
export interface EndedJam {
  readonly part: ReviewedJamPart
  readonly sessionKey: string
}

/**
 * How the last session ended: why, in which phase, how many phrases had started sounding and, for
 * a Jam that ended with a review, its Jam part (absent for an end before phrase 1 and for a session
 * that is no Jam).
 */
// @spec-link [[rule_stop_ends_session]]
export interface SessionEndSummary {
  readonly cause: SessionEndCause
  readonly phase: 'count-in' | 'running'
  readonly soundedPhraseCount: number
  readonly jam?: EndedJam
}

/**
 * What a Review draws a session from, read from the session's own data: its phrases in the order
 * they started sounding, how many, and its start (epoch milliseconds). The session that just ended
 * gives its closed history; a kept session read back from the device gives its decoded phrases.
 */
// @spec-link [[req_last_session_review]]
// @spec-link [[req_kept_session_review]]
export interface ReviewedHistory extends ExportableHistory {
  readonly phraseCount: number
}

/**
 * How a reviewed session is kept on the device: pinned; not pinned, so deleted when the next
 * session is saved; or not saved (its save failed, or saving is off), held in memory only.
 */
// @spec-link [[module_kept_session_save]]
export type SessionKeeping = 'pinned' | 'not-pinned' | 'not-saved'

/**
 * A session as a Review draws it: its history, its instrument's name as the session holds it (never
 * looked up by id), the tempo it reached (its last sounded phrase's), how it is kept, the key it is
 * kept under and whether its played notes are kept. Frozen; each change replaces it.
 */
// @spec-link [[req_last_session_review]]
// @spec-link [[req_kept_session_review]]
// @spec-link [[module_kept_session_save]]
export interface ReviewedSession {
  readonly history: ReviewedHistory
  readonly instrumentName: string
  /**
   * The preset label the session recorded at its start, as the session list writes it ("Neutral",
   * "Jazz", "Custom, based on Jazz"); a snapshot, never rebuilt from the current settings.
   */
  readonly presetLabel: string
  /** The last sounded phrase's tempo, in BPM: the highest the session reached. */
  readonly tempoReached: number
  readonly keeping: SessionKeeping
  /**
   * The key the session is kept under: the one its own save minted, or the one it was read by;
   * every change after its save names it by this key, never by one rebuilt from its facts.
   */
  readonly key: string
  /** Its played notes are kept with it on the device (and are in its history). */
  readonly playedNotesKept: boolean
  /**
   * It is pinned: kept until the player unpins or deletes it. Held apart from `keeping`, which says
   * "not saved" for a session held in memory only, whose pin still shows and is saved by a retry.
   */
  readonly pinned: boolean
  /** The numbers of its favorite phrases, in increasing order. */
  readonly favorites: readonly number[]
  /** Its comment, trimmed, at most 500 characters; empty when it has none. */
  readonly comment: string
  /**
   * The Jam part of a Jam session (./session-jam-part.ts), the review's doodle section, raw doodle
   * notes and suggestion drawn from it; absent for a session that is no Jam.
   */
  readonly jam?: ReviewedJamPart
}

/**
 * What became of turning `Keep my played notes`: nothing more to do, or, turned off while played
 * notes are kept with `sessionCount` sessions as read at the switch, the deletion to confirm.
 */
// @spec-link [[module_kept_session_save]]
export type KeepPlayedNotesSwitch =
  { readonly kind: 'done' } | { readonly kind: 'confirm-deletion'; readonly sessionCount: number }

/**
 * What became of a deletion of played notes: deleted (also when there was nothing left to
 * delete), refused by the device (nothing changed), or not made because saving turned off.
 */
// @spec-link [[module_kept_session_save]]
export type PlayedNotesDeletion = 'deleted' | 'refused' | 'saving-off'

/**
 * What became of `Delete session`, or of `Delete every session`: deleted, from the device and from
 * memory (also when it was held in memory only, or was gone already); refused by the device,
 * nothing changed; or not made because saving turned off.
 */
// @spec-link [[module_kept_session_save]]
export type SessionDeletion = 'deleted' | 'refused' | 'saving-off'

/**
 * The player's last deletion of kept sessions in the visit, which lets Jam's kept doodle go when
 * it takes the session the doodle comes from: one session (`Delete session`), by its key; every
 * session (`Delete every session`); or my instrument's sessions, by their keys, erased with its
 * deletion or a change of its range or transposition (spec D503). Recorded once the deletion is
 * made, a new object each time; a refused one, one erasing no session, a session's own save
 * deleting the earlier unpinned sessions and the clean-up of damaged ones record nothing.
 */
export type PlayerSessionDeletion =
  | { readonly kind: 'session'; readonly key: string }
  | { readonly kind: 'every-session' }
  | { readonly kind: 'my-instrument-sessions'; readonly keys: readonly string[] }

/**
 * What became of opening a session's Review, from `Review last session` or a list row: shown;
 * failed, its read not giving the session (its row says so); damaged, the session found damaged
 * and deleted (or its deletion refused), its row gone and the list showing; or superseded by a
 * later opening, the mode left or a session started meanwhile, so nothing shows.
 */
// @spec-link [[req_kept_session_review]]
export type SessionOpening = 'shown' | 'failed' | 'damaged' | 'superseded'

/**
 * The Review: the session it draws and whether the player is in it. It exists from a session end
 * once phrase 1 has sounded, or from `Review last session`, until the next session starts; each
 * change replaces the frozen object, never mutates it.
 */
// @spec-link [[req_last_session_review]]
// @spec-link [[rule_new_session_discards_review]]
export interface SessionReview extends ReviewedSession {
  /** The Review shows, in place of the staff; false once closed, while it is kept. */
  readonly showing: boolean
}

/**
 * The most recent session: held in memory (the last session of the visit that ended with a review,
 * saved or not, or a kept one once read back), or kept on the device and not read yet (after a
 * reload: the readable kept session with the latest start, under its key).
 */
// @spec-link [[module_kept_session_save]]
// @spec-link [[rule_most_recent_session_kept]]
export type MostRecentSession =
  | { readonly kind: 'held'; readonly session: ReviewedSession }
  | { readonly kind: 'kept'; readonly key: string }

/**
 * The kept sessions of my instrument as the controller counts them for a warning or confirmation:
 * their number, deletes and leaving memory, whether the Review on screen draws one of them, and
 * whether erasing them is withheld because saving is off while there are some (an outdated tab).
 */
export interface MyInstrumentSessionCount extends MyInstrumentSessions {
  /** The Review on screen shows one of the counted sessions: confirming closes it. */
  readonly reviewed: boolean
  /** Saving is off while some are counted: deleting my instrument and erasing them are withheld. */
  readonly withheld: boolean
}

/** What the screen reads from the controller; every field is reactive. */
// @spec-link [[service_session_controller]]
// @spec-link [[rule_session_start_conditions]]
// @spec-link [[rule_midi_starting_note]]
export interface SessionControllerState {
  readonly phase: SessionControllerPhase
  /** The count-in row while the count-in runs, on the audio clock; null outside it. */
  readonly countIn: RunningCountIn | null
  readonly strugglingNotice: boolean
  /**
   * The exact tempo in effect in the running session, in BPM: the starting tempo until a phrase
   * at another tempo starts sounding, then that phrase's; null with no session.
   */
  readonly sessionTempo: number | null
  /** The staff layout the running session holds, chosen at its start; null with no session. */
  readonly heldLayout: StaffLayout | null
  readonly canStart: boolean
  /** The first start condition that does not hold, or null when Start may be clicked. */
  readonly startBlocker: SessionStartBlocker | null
  readonly lastEnd: SessionEndSummary | null
  /** The closed history of the last session that ended. */
  readonly lastHistory: SessionHistory | null
  /** The Review, showing or kept until the next start; null when none exists. */
  readonly review: SessionReview | null
  /**
   * The most recent session, which `Review last session` opens; a start leaves it in place, and
   * only the next session that ends with a review replaces it. Null when there is none.
   */
  // @spec-link [[module_kept_session_save]]
  // @spec-link [[rule_most_recent_session_kept]]
  readonly mostRecent: MostRecentSession | null
  /** The most recent session is being read from the device for `Review last session`. */
  // @spec-link [[req_kept_session_review]]
  readonly readingMostRecent: boolean
  /**
   * The kept sessions' rows, newest first, from the summaries the load read and kept current by
   * every save, change and deletion of the visit (use-kept-sessions.ts).
   */
  // @spec-link [[req_kept_session_review]]
  readonly keptRows: readonly KeptSessionRow[]
  /** The player's last deletion of kept sessions in the visit; null before any. */
  readonly lastDeletion: PlayerSessionDeletion | null
  /** The session list shows, in the review mode's place of a Review. */
  readonly listShowing: boolean
  /** The kept sessions could not be read in this visit (it started from the defaults). */
  readonly keptSessionsUnreadable: boolean
  /** The key of the kept session a row's opening is reading; null with none pending. */
  // @spec-link [[req_kept_session_review]]
  readonly openingKey: string | null
  /** `Keep my played notes`: from the player's saved choice, changed by `setKeepPlayedNotes`. */
  readonly keepPlayedNotes: boolean
  /**
   * Saving is off for the visit now (an outdated tab, or a visit started from the defaults): no
   * deletion is offered, and a change holds for the visit only.
   */
  readonly savingOff: boolean
  /**
   * What the staff shows while a session runs, from its start (phrase 1, the very phrase Idle
   * shows, in the held layout) to its end; null with no session, so the staff shows Idle.
   */
  readonly sessionStaff: SessionStaff | null
  /** The highest phrase number the running session has readied (1 until phrase 2); null with none. */
  readonly latestReady: number | null
  /**
   * The note that would start a session if played now: non-null exactly at Idle when Start may be
   * clicked, the MIDI controller is connected, the connection sheet is closed and the staff shows
   * Idle's phrase. The start line and the start marker are drawn from it.
   */
  readonly startingNote: StartingNote | null
  /**
   * Whether the named starting note waits for the page's first click, tap or key press (after a
   * load, the audio still locked): it starts nothing until then, and the start line says so.
   */
  // @spec-link [[rule_midi_starting_note]]
  readonly startingNoteAwaitsClick: boolean
  /**
   * Whether the page has had its first click, tap or key press since it loaded (a note played on
   * the controller never counts); Jam's starting note waits for it as session mode's does.
   */
  // @spec-link [[rule_midi_starting_note]]
  readonly pageActivated: boolean
  /**
   * Whether the rotate-device notice shows now (a portrait-shaped view below bp-desktop), from the
   * window's shape the controller reads: no session and no Jam can start then.
   */
  // @spec-link [[rule_session_start_conditions]]
  readonly orientationNoticeShown: boolean
  /** A lost controller's countdown while it runs, count-in included; null otherwise. */
  readonly controllerLost: ControllerLostCountdown | null
  /** The running session's acknowledged notes, in acknowledgement order; empty at Idle. */
  readonly acknowledged: readonly ExpectedNoteIdentity[]
  /** Whether the running session reads a controller (fixed at its start); null at Idle. */
  readonly sessionHasController: boolean | null
  /**
   * The page's adaptive-tempo flag: off at page load, kept from one session to the next, held in
   * memory only. A session runs adaptive tempo when it is on and the session has a controller at
   * its start.
   */
  readonly adaptiveTempo: boolean
  /** Whether adaptive tempo may be turned on: exactly while a controller is attached. */
  readonly adaptiveTempoAvailable: boolean
  /**
   * The tempo the last session that ran adaptive tempo reached (its last sounded phrase's), in
   * BPM, held in memory only: set by an end once phrase 1 has sounded of a session that ran it,
   * null after such an end of one that did not and before any; a start and an end during the
   * count-in leave it as it is.
   */
  readonly lastSessionReachedTempo: number | null
  /**
   * The page's `Vary settings` flag: off at page load, kept from one session to the next, held in
   * memory only. A session started with it on runs the engine's settings mutations.
   */
  readonly varySettings: boolean
  /**
   * The page's `Tension across phrases` flag: off at page load, kept from one session to the
   * next, held in memory only. A session started with it on runs the engine's multi-phrase tension
   * arc; the steps it gives the phrases never reach `shownSettings`.
   */
  readonly tensionAcrossPhrases: boolean
  /**
   * Whether `Vary settings` has a move: at Idle and while the Review shows, whether the settings a
   * session started now would take (the lock and the allowed groups among them) have a legal move;
   * during a session, as when it left Idle. While false, `On` cannot be chosen and is shown off,
   * the player's choice kept, and a session runs without it.
   */
  readonly varySettingsAvailable: boolean
  /**
   * Whether session mode's rhythm lock is on: the player's saved choice at page load (off on a
   * first visit), kept from one session to the next, held in memory; a session started with it on
   * locks phrase 1's rhythm.
   */
  readonly rhythmLockOn: boolean
  /**
   * The rhythm changes the player allows on the locked rhythm, in RHYTHM_CHANGE_KINDS order: the
   * saved choice at page load (none on a first visit), kept while the lock is off.
   */
  readonly allowedRhythmChanges: readonly RhythmChangeKind[]
  /**
   * The groups Vary settings may move: the saved choice at page load (all six on a first visit);
   * a Rhythm group on is kept as the player's choice while the lock makes it ineligible.
   */
  readonly allowedGroups: AllowedGroups
  /**
   * What the read-only controls show while a session runs: the settings phrase 1 was generated
   * with during the count-in and phrase 1 (the player's own, unless phrase 1 was stale and used as
   * it is), then the settings the phrase now sounding was generated with; null with no session,
   * when the controls show the player's own choices, which a session never writes.
   */
  readonly shownSettings: SessionSettings | null
  /**
   * The settings the session was started with: the player's own at the accepted Start, with the
   * restriction in force then frozen in `restriction`; never phrase 1's, even when a stale phrase 1
   * is used as it is. What the preset description line and the key and mode marks read during a
   * session; null with no session.
   */
  readonly startSettings: SessionSettings | null
  /**
   * The stale-phrase prompt while it shows: what opened it (Start or the starting note) and the
   * settings phrase 1 differs in; null otherwise. Never during a session.
   */
  readonly stalePhrasePrompt: StalePhrasePrompt | null
}

/** The session controller a screen binds to. */
// @spec-link [[service_session_controller]]
export interface SessionController {
  readonly state: SessionControllerState
  /**
   * Start a session without phrase 1 (a fresh Jam's), synchronously, inside the Start click or the
   * home note's MIDI callback. Throws while a session runs, the review mode shows, or no
   * controller is connected; the code that runs it judges its own start conditions first.
   */
  readonly startWithoutPhraseOne: (request: StartWithoutPhraseOne) => SessionWithoutPhraseOne
  /**
   * Start a Jam on the kept doodle, synchronously, inside the Start click or the starting note's
   * MIDI callback: a start from phrase 1 as from Ready, on Jam's phrase 1 written from the kept
   * doodle, with no capture. Throws while a session runs or no controller is connected; Jam's side
   * judges its other start conditions first.
   */
  readonly startOnKeptDoodle: (request: StartOnKeptDoodle) => void
  /**
   * Start a session; call it synchronously inside the player's Start click. Throws when blocked.
   * With a stale phrase 1 it starts nothing and opens the stale-phrase prompt instead (`asked`).
   * Playing the starting note takes this same path.
   */
  readonly start: () => 'started' | 'asked'
  /**
   * The stale-phrase prompt's Use it, inside its click: close the prompt and start the session
   * from phrase 1 as on screen, unless a start condition no longer holds (false: nothing starts).
   * Throws when no prompt shows.
   */
  readonly useStalePhrase: () => boolean
  /** Close the stale-phrase prompt, changing and starting nothing; throws when none shows. */
  readonly dismissStalePhrase: () => void
  /**
   * End the running session (the player's Stop). Throws with no session running. A session also
   * ends on its own, like Stop: the page hidden, the staff no longer shown (the window, the
   * engraving of phrase 1, a phrase shown or waiting that no longer fits, or the session staff
   * failing), or the audio interrupted.
   */
  readonly stop: () => void
  /**
   * Whether any part of phrase `phraseNumber` is on the staff now; false with no session. Throws
   * on a phrase number that is not a positive integer.
   */
  readonly isPhraseOnScreen: (phraseNumber: number) => boolean
  /**
   * Leave the review mode (`Close review`) from either level: the Review kept without showing, the
   * list gone, a pending opening cancelled. Throws unless the Review or the list shows.
   */
  readonly closeReview: () => void
  /**
   * Show the most recent session's Review (`Review last session`): at once when it is held in
   * memory, after reading it from the device when it is kept. Resolves what became of it; a read
   * that does not give it shows the list instead, its row marked as failed to open; one that finds
   * it damaged, while saving is on, deletes it, then shows the list without its row, the readable
   * kept session that started last becoming the most recent. Throws unless a most recent session
   * exists, neither the Review nor the list shows, no session runs and no read is under way.
   */
  readonly showReview: () => Promise<SessionOpening>
  /**
   * Open the kept session under `key` from its row: at once when it is held in memory, else read
   * by its key (`openingKey`), the latest opening winning and `closeReview` cancelling it; once
   * read, held in memory and shown in the list's place; found damaged while saving is on,
   * deleted, its row leaving. Throws during a session or when no row this version can open has
   * that key.
   */
  readonly openSession: (key: string) => Promise<SessionOpening>
  /**
   * Show the session list, from idle or in a Review's place (the Review kept). Throws during a
   * session or when the list already shows.
   */
  readonly showList: () => void
  /**
   * Turn `Keep my played notes` on or off, at Idle only (else throws); the caller saves the
   * setting. Turned on, it also keeps the played notes of the most recent session when they are
   * still in memory and the session is kept. Turned off, it resolves the deletion to confirm when
   * played notes are kept with some session, read at the switch. While saving is off it changes
   * for the visit only: nothing is read, written or asked.
   */
  readonly setKeepPlayedNotes: (on: boolean) => Promise<KeepPlayedNotesSwitch>
  /**
   * Delete the played notes of the session the Review shows, from memory too once the device has.
   * Throws unless at Idle, saving on and the Review's session kept with its played notes.
   */
  readonly deletePlayedNotes: () => Promise<PlayedNotesDeletion>
  /**
   * Delete every kept played note, across sessions, and from memory those of a session that kept
   * them, once the device has. Throws unless at Idle with saving on.
   */
  readonly deleteEveryKeptPlayedNote: () => Promise<PlayedNotesDeletion>
  /**
   * Mark phrase `phraseNumber` of the session held under `key` a favorite, or remove the mark, at
   * once in memory; marking pins the session, removing the last leaves it pinned. Then saved when
   * made (a retry of its own save while that save had failed; nothing while saving is off).
   * Resolves once saved or refused. Throws unless at Idle with that session held and that phrase
   * in it.
   */
  readonly setFavorite: (key: string, phraseNumber: number, favorite: boolean) => Promise<void>
  /**
   * Pin or unpin the session under `key`, as `setFavorite` saves a change: held in memory, or any
   * kept session with a row this version reads, changed through its row without reading its body.
   * Throws during a session, or for a key neither held nor with such a row.
   */
  readonly setPinned: (key: string, pinned: boolean) => Promise<void>
  /**
   * Set the comment of the session held under `key`, trimmed (empty: none), as `setFavorite`
   * saves a change; an unchanged comment saves nothing. Throws on one over 500 characters.
   */
  readonly setComment: (key: string, comment: string) => Promise<void>
  /**
   * `Keep mine`: decline the key and mode suggestion of the Jam session held under `key`, as
   * `setFavorite` saves a change; declined already, nothing. Throws during a session, for a key
   * not held, or for a session that is no Jam.
   */
  readonly declineSuggestion: (key: string) => Promise<void>
  /**
   * Delete the session under `key`: from the device, then from memory (its row, the Review, which
   * the list replaces when it showed, and, when it is the most recent session, that too, leaving
   * none); one held in memory only because
   * its save failed, from memory alone; one not held, through its row, without reading its body.
   * Throws unless at Idle with saving on and that session held or with a row this version reads.
   */
  readonly deleteSession: (key: string) => Promise<SessionDeletion>
  /**
   * Delete every kept session (Your data), one with no row included: from the device, then, once
   * deleted or found already gone, every session from memory, the most recent one included, kept
   * or held in memory only, and every row, leaving no most recent session; a showing Review gives
   * way to the list. A refusal changes nothing. Throws unless at Idle with saving on.
   */
  readonly deleteEverySession: () => Promise<SessionDeletion>
  /**
   * The kept sessions of my instrument now, as its delete confirmation and its erase warnings count
   * them: the session list's rows naming my instrument, and the session that just ended when played
   * with it. The count holds their deletes, by their keys (a delete of nothing for one held in
   * memory only because its save failed, unless a retry of that save wrote it), no retry of their
   * saves writing while the batch applies, and their leaving memory once the batch that erases
   * them is saved: their rows, a Review of one (the list in its place when it showed) and the most
   * recent session when it is one, leaving none, and the retries of their saves; refused, they
   * stay, a retry held back running again. While saving is off it counts only the rows (a held
   * session keeps its Review). Reactive through the state it reads.
   */
  readonly myInstrumentSessions: () => MyInstrumentSessionCount
  /**
   * Turn the page's adaptive-tempo flag on or off, at Idle only: throws during the count-in or a
   * running session, and when turning it on with no controller attached.
   */
  readonly setAdaptiveTempo: (on: boolean) => void
  /**
   * Turn the page's `Vary settings` flag on or off, at Idle or while the Review shows only:
   * throws during the count-in or a running session.
   */
  readonly setVarySettings: (on: boolean) => void
  /**
   * Turn the page's `Tension across phrases` flag on or off, at Idle or while the Review shows
   * only: throws during the count-in or a running session.
   */
  readonly setTensionAcrossPhrases: (on: boolean) => void
  /**
   * Turn session mode's rhythm lock on or off, at Idle or while the Review shows only: throws
   * during the count-in or a running session. Never saves: the caller saves an accepted change.
   */
  readonly setRhythmLockOn: (on: boolean) => void
  /**
   * Set the rhythm changes the lock allows, known kinds each once in RHYTHM_CHANGE_KINDS order, at
   * Idle or while the Review shows only: throws during the count-in or a running session, and on
   * any other list.
   */
  readonly setAllowedRhythmChanges: (kinds: readonly RhythmChangeKind[]) => void
  /**
   * Set the groups Vary settings may move, exactly the six each on or off, at Idle or while the
   * Review shows only: throws during the count-in or a running session, and on any other value.
   */
  readonly setAllowedGroups: (groups: AllowedGroups) => void
  /**
   * End a running session, stop reading the window and listening to the MIDI controller, and
   * dispose of the wake-up timer (its worker). Throws if called twice.
   */
  readonly dispose: () => void
}

/**
 * A caller broke the controller's contract: a start while blocked, a Stop with no session, a
 * Review closed or shown out of turn, adaptive tempo changed during a session or turned on with
 * no controller attached, `Vary settings` changed during a session.
 */
// @spec-link [[service_session_controller]]
export class SessionControllerError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SessionControllerError'
  }
}
