/**
 * The factory of the workspace's Jam ports (./review-jam-ports.ts) over the shell's Jam settings,
 * mode and kept doodle: what a Jam session's Review reaches of the workspace's Jam. Jam's code: the
 * Jam host (./use-jam-host.ts, through ./use-jam-bar.ts) makes them once Jam's code has loaded,
 * and the shell's Jam host seam (./use-jam-host-seam.ts) forwards the ports it provides to them.
 */
import type { InstrumentProfile } from '@/domain/profile/instrument-profile'

import type { ReviewedJamSession, ReviewJamPorts } from '../review-jam-ports'
import type { ReviewedJamPart } from '@/workspace/session/session-jam-part'
import type { WorkspaceJamSettings } from './use-jam-settings'
import type { WorkspaceMode } from '../use-workspace-mode'

/**
 * The workspace's Jam ports as the Jam host makes them: all but Jam's code itself, which the
 * shell's Jam host seam gives.
 */
// @spec-link [[req_key_and_mode_suggestion]]
export type WorkspaceReviewJamPorts = Omit<ReviewJamPorts, 'loaded' | 'load'>

/** What the workspace's Jam ports are made from: the shell's Jam settings, mode and moves. */
// @spec-link [[req_key_and_mode_suggestion]]
export interface WorkspaceReviewJamDependencies {
  readonly jamSettings: Pick<WorkspaceJamSettings, 'reviewKeyAndMode' | 'changeFromReview'>
  readonly instrument: () => Pick<InstrumentProfile, 'transposition'>
  /** A change of a Jam setting made at Jam's Idle would also say so (`jam-notice` goes). */
  readonly settingChanged: () => void
  /** The mode the Review shows over. */
  readonly mode: () => WorkspaceMode
  /** A press of `Jam` in the mode switch, once the Review has closed. */
  readonly selectJam: () => void
  /** Settles once Jam mode shows, after `selectJam` (Jam's code being loaded already). */
  readonly jamShown: () => Promise<void>
  /** `Close review`, with a step between the close and the focus move. */
  readonly closeReview: (between?: () => Promise<void>) => Promise<void>
  /** The key of the session Jam's kept doodle comes from; null when none is kept. */
  readonly keptDoodleSession: () => string | null
  /** Keep the doodle of `jam`, from the session under `sessionKey`, in place of any kept one. */
  readonly keepDoodle: (jam: ReviewedJamPart, sessionKey: string) => void
  /** Decline the kept doodle's suggestion for good. */
  readonly declineKeptDoodle: () => void
}

/**
 * The workspace's Jam ports. `Jam in {answer}` changes Jam's key and mode as a change at
 * Jam's Idle does, or makes Jam's settings first, saving no first values; session mode's key and
 * mode are never touched. `Jam again on this doodle` keeps the reviewed session's doodle in place
 * of any kept one and does what `Close review` does over Jam mode; over session mode, Jam mode
 * opens between, as a press of `Jam`, session mode kept as it was, and the doodle is kept once Jam
 * mode shows (leaving Jam mode lets a kept doodle go, so none is kept outside it). On the session
 * the kept doodle comes from, it closes the review and keeps that doodle as it is. A decline in
 * the review of the session the kept doodle comes from declines the kept doodle's suggestion too.
 */
// @spec-link [[rule_suggestion_use_it]]
// @spec-link [[rule_jam_again_on_this_doodle]]
// @spec-link [[rule_suggestion_keep_mine]]
// @spec-link [[module_kept_doodle]]
export function workspaceReviewJamPorts(
  deps: WorkspaceReviewJamDependencies,
): WorkspaceReviewJamPorts {
  /** Keep `reviewed`'s doodle, unless the kept doodle already comes from its session. */
  function keep(reviewed: ReviewedJamSession): void {
    if (deps.keptDoodleSession() === reviewed.sessionKey) return
    deps.keepDoodle(reviewed.jam, reviewed.sessionKey)
  }

  return {
    keyAndMode: (jam) => deps.jamSettings.reviewKeyAndMode(jam),
    instrument: deps.instrument,
    useAnswer: (jam, answer) => {
      deps.settingChanged()
      deps.jamSettings.changeFromReview(jam, answer)
    },
    jamAgain: (reviewed) => {
      if (deps.mode() === 'jam') {
        keep(reviewed)
        return deps.closeReview()
      }
      return deps.closeReview(async () => {
        deps.selectJam()
        await deps.jamShown()
        keep(reviewed)
      })
    },
    declined: (sessionKey) => {
      if (deps.keptDoodleSession() === sessionKey) deps.declineKeptDoodle()
    },
  }
}
