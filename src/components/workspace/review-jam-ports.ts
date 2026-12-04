/**
 * How a Jam session's Review reaches what the workspace holds of Jam (master spec C6.4, C6.5; the
 * review's handoff, `review-doodle`): Jam's key and mode, which its suggestion is judged against
 * and `Jam in {answer}` sets (the workspace's Jam settings, ./use-jam-settings.ts), the selected
 * instrument the answer is named for, and `Jam again on this doodle`, which leaves the review mode
 * onto Jam mode with the reviewed session's doodle kept (Jam's kept doodle, held by
 * ./use-kept-doodle-host.ts), and a review's `Keep {key} {mode}`, which declines the kept doodle's
 * suggestion too when the kept doodle comes from the reviewed session; and Jam's code itself,
 * loaded through the workspace's one loader so that its first load makes the workspace's Jam
 * host. The shell's Jam host seam (./use-jam-host-seam.ts) provides them under `REVIEW_JAM_PORTS`,
 * forwarding to the Jam host's (./workspace-review-jam-ports.ts makes those, and its `jam-bar`
 * uses them too); the review area injects them at setup. Only a Jam session's Review uses them:
 * one shown without them is a wiring defect, and throws then.
 */
import { inject, type InjectionKey } from 'vue'

import type { InstrumentProfile } from '@/domain/profile/instrument-profile'
import type { JamKeyAndMode } from '@/jam/key-suggestion/key-suggestion'

import type { JamModeModule } from './load-jam-mode'
import type { ReviewedJamPart } from '@/workspace/session/session-jam-part'

/** The part of Jam's code that reads and makes Jam's settings. */
// @spec-link [[module_jam_settings]]
export type JamSettingsCode = Pick<JamModeModule, 'createJamSettings' | 'decodeJamSettings'>

/** The reviewed Jam session `Jam again on this doodle` keeps the doodle of: its part and key. */
// @spec-link [[rule_jam_again_on_this_doodle]]
export interface ReviewedJamSession {
  readonly jam: ReviewedJamPart
  readonly sessionKey: string
}

/** What a Jam session's Review reaches of the workspace's Jam. */
// @spec-link [[req_key_and_mode_suggestion]]
export interface ReviewJamPorts {
  /** Jam's written key and Collection now (session mode's before Jam's settings exist). */
  readonly keyAndMode: (jam: JamSettingsCode) => JamKeyAndMode
  /** The selected instrument, shared by both modes. */
  readonly instrument: () => Pick<InstrumentProfile, 'transposition'>
  /** `Jam in {answer}`: Jam's key and mode set and saved as Jam's; session mode's untouched. */
  readonly useAnswer: (jam: JamSettingsCode, answer: JamKeyAndMode) => void
  /** `Jam again on this doodle`: the review mode left onto Jam mode, `reviewed`'s doodle kept. */
  readonly jamAgain: (reviewed: ReviewedJamSession) => Promise<void>
  /** `Keep {key} {mode}` in the review of the session under `sessionKey`: its decline made. */
  readonly declined: (sessionKey: string) => void
  /** Jam's code once it has loaded through the workspace in this visit; null before. */
  readonly loaded: () => JamModeModule | null
  /** Load Jam's code through the workspace (memoized, retried after a failure). */
  readonly load: () => Promise<JamModeModule>
}

/** The injection key of the workspace's Jam ports. */
// @spec-link [[req_key_and_mode_suggestion]]
export const REVIEW_JAM_PORTS: InjectionKey<ReviewJamPorts> = Symbol('review-jam-ports')

/**
 * The workspace's Jam ports, injected at setup and read when a Jam session's Review needs
 * them; that read throws when nothing provided them.
 */
// @spec-link [[req_key_and_mode_suggestion]]
export function injectReviewJamPorts(): () => ReviewJamPorts {
  const ports = inject(REVIEW_JAM_PORTS, null)
  return () => {
    if (ports === null) {
      throw new Error('review jam ports: nothing provided REVIEW_JAM_PORTS to this component')
    }
    return ports
  }
}
