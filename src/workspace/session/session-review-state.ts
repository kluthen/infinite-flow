/**
 * The Review's transitions, as the session controller applies them: a session end once phrase 1
 * has sounded gives the session its Review draws (named from its own data, kept as its save
 * allows) and opens it showing; `Close review` keeps it without showing it; `Review last session`
 * shows the most recent session again, only at Idle; the save's outcome settles how the session is
 * kept; its played notes are kept after its save, or deleted, from memory too (a Jam's raw doodle
 * notes with them, its doodle kept); a Jam's suggestion is declined. Each transition returns a new
 * frozen value; one asked for out of turn throws. Pure; the
 * controller holds the current Review and the most recent session in its state.
 */
import { presetLabel } from '@/domain/controls/preset-label'
import type { SessionHistory } from '@/session/session-history'
import type { SessionSaveOutcome } from '@/storage/save-policy'
import {
  declinedJamPart,
  holdsRawDoodleNote,
  withoutRawDoodleNotes,
  type ReviewedJamPart,
} from '@/workspace/session/session-jam-part'
import type { EndedSessionSave } from './workspace-session-save'
import {
  SessionControllerError,
  type MostRecentSession,
  type ReviewedSession,
  type SessionControllerPhase,
  type SessionKeeping,
  type SessionReview,
} from '@/shared/workspace-session-controller-types'

/**
 * The session a session end gives its Review: its closed history, the instrument's name
 * from phrase 1's own intent (the profile the session was played with, my instrument's included,
 * never looked up by id), the preset label of the preset selection the session started with
 * (its history's, never the current settings'), named from the presets the session knew, which
 * its save keeps, the tempo it reached (its last sounded phrase's),
 * how it is kept, and the key and played-notes fact its save was asked for with, nothing pinned,
 * chosen or commented yet, and, for a Jam, its Jam part beside the history (none for a session
 * that is no Jam); a history in which no phrase sounded gives none and throws.
 */
// @spec-link [[req_last_session_review]]
// @spec-link [[rule_adaptive_tempo_resets_after_session]]
// @spec-link [[module_kept_session_save]]
export function endedSession(
  history: Pick<
    SessionHistory,
    'phrases' | 'phraseCount' | 'startedAt' | 'tempoReached' | 'selection' | 'accompaniment'
  >,
  keeping: SessionKeeping,
  saving: EndedSessionSave,
  jam: ReviewedJamPart | null = null,
): ReviewedSession {
  const tempoReached = history.tempoReached()
  const first = history.phrases()[0]
  if (tempoReached === null || first === undefined) {
    throw new Error('session review: no phrase sounded, so no Review opens')
  }
  const instrumentName = first.intent.instrumentProfile.displayName
  const { key, playedNotesKept } = saving
  return Object.freeze({
    history,
    instrumentName,
    presetLabel: presetLabel(history.selection, saving.presets),
    tempoReached,
    keeping,
    key,
    playedNotesKept,
    pinned: false,
    favorites: Object.freeze([]),
    comment: '',
    ...(jam === null ? {} : { jam }),
  })
}

/**
 * Whether a session holds played notes to keep: a played note in a phrase of its history
 * or, in a fresh Jam, a raw doodle note.
 */
// @spec-link [[rule_played_notes_kept_only_after_opt_in]]
export function holdsPlayedNote(session: Pick<ReviewedSession, 'history' | 'jam'>): boolean {
  return (
    session.history.phrases().some((phrase) => phrase.playedNotes.length > 0) ||
    (session.jam !== undefined && holdsRawDoodleNote(session.jam))
  )
}

/**
 * Whether `Keep my played notes` turned on keeps a session's played notes after its save:
 * they are still in memory, not kept yet, and the session is kept on the device.
 */
// @spec-link [[rule_played_notes_kept_only_after_opt_in]]
// @spec-link [[module_kept_session_changes]]
export function mayKeepPlayedNotes(session: ReviewedSession): boolean {
  return !session.playedNotesKept && session.keeping !== 'not-saved' && holdsPlayedNote(session)
}

/** The session with its played notes kept on the device, its history unchanged. */
// @spec-link [[rule_played_notes_kept_only_after_opt_in]]
export function withPlayedNotesKept(session: ReviewedSession): ReviewedSession {
  return Object.freeze({ ...session, playedNotesKept: true })
}

/**
 * The session once its played notes are deleted, from memory too: a history of the same
 * phrases, each holding no played note, with the same start and parts on at its end, its played
 * notes no longer kept, and, for a Jam, its Jam part holding no raw doodle note, its quantized
 * doodle and everything else kept.
 */
// @spec-link [[rule_kept_played_notes_deletable]]
export function withoutPlayedNotes(session: ReviewedSession): ReviewedSession {
  const phrases = Object.freeze(
    session.history.phrases().map((phrase) => Object.freeze({ ...phrase, playedNotes: [] })),
  )
  const accompaniment = session.history.accompaniment()
  const history = Object.freeze({
    phrases: () => phrases,
    phraseCount: session.history.phraseCount,
    startedAt: session.history.startedAt,
    accompaniment: () => accompaniment,
  })
  const { jam } = session
  return Object.freeze({
    ...session,
    history,
    playedNotesKept: false,
    ...(jam === undefined ? {} : { jam: withoutRawDoodleNotes(jam) }),
  })
}

/**
 * A Jam session with its key and mode suggestion declined (`Keep mine`), every other fact
 * as held; a session that is no Jam has no suggestion to decline and throws.
 */
// @spec-link [[module_kept_session_changes]]
export function withSuggestionDeclined(session: ReviewedSession): ReviewedSession {
  const { jam } = session
  if (jam === undefined)
    throw new SessionControllerError(
      'session controller: a session that is no Jam declines nothing',
    )
  return Object.freeze({ ...session, jam: declinedJamPart(jam) })
}

/** The Review a session end opens over `session`, showing. */
// @spec-link [[req_last_session_review]]
export function openedReview(session: ReviewedSession): SessionReview {
  return Object.freeze({ ...session, showing: true })
}

/** The Review `Close review` leaves: kept, not showing; closing one not showing throws. */
// @spec-link [[req_last_session_review]]
// @spec-link [[rule_new_session_discards_review]]
export function closedReview(review: SessionReview | null): SessionReview {
  if (review === null || !review.showing) {
    throw new SessionControllerError('session controller: no Review shows')
  }
  return Object.freeze({ ...review, showing: false })
}

/**
 * Check that `Review last session` may show the most recent session now and give it:
 * with none, a Review already showing, a session running, or its read already under way, the
 * request is out of turn and throws.
 */
// @spec-link [[req_last_session_review]]
// @spec-link [[rule_most_recent_session_kept]]
export function assertReviewMayShow(
  mostRecent: MostRecentSession | null,
  review: SessionReview | null,
  phase: SessionControllerPhase,
  reading: boolean,
): MostRecentSession {
  if (mostRecent === null) throw new SessionControllerError('session controller: no Review exists')
  if (review?.showing === true)
    throw new SessionControllerError('session controller: the Review already shows')
  if (phase !== 'idle') {
    throw new SessionControllerError('session controller: no Review shows during a session')
  }
  if (reading) {
    throw new SessionControllerError('session controller: the most recent session is being read')
  }
  return mostRecent
}

/** The Review `Review last session` shows over the most recent session, showing. */
// @spec-link [[req_last_session_review]]
// @spec-link [[req_kept_session_review]]
export function shownReview(session: ReviewedSession): SessionReview {
  return Object.freeze({ ...session, showing: true })
}

/**
 * How the session is kept once its own save's outcome is known: still not pinned once
 * saved (the same value), not saved once the save was refused, skipped with saving off or
 * abandoned as the page went away.
 */
// @spec-link [[module_kept_session_save]]
// @spec-link [[rule_failed_save_never_disturbs_session]]
export function settledKeeping(
  session: ReviewedSession,
  outcome: SessionSaveOutcome,
): ReviewedSession {
  const keeping: SessionKeeping = outcome.status === 'saved' ? session.keeping : 'not-saved'
  return keeping === session.keeping ? session : Object.freeze({ ...session, keeping })
}
