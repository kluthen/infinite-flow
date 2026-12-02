/**
 * The parts on at a session's end, as the session controller reads them for its history just
 * before the engine gets `end`: the mix's four part switches, in the arranger's part order, with
 * the arranger's version. Pure.
 */
import { channelOn, type AudioMix } from '@/audio/audio-mix'
import { ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import { PART_VOICES } from '@/domain/backing/accompaniment-part'
import type { SessionAccompaniment } from '@/session/session-accompaniment'

/**
 * The parts on at a session's end, read from `mix`'s four part switches in the arranger's part
 * order (none when every switch is off), with the arranger's version.
 */
// @spec-link [[module_session_end_parts]]
export function accompanimentAtEnd(mix: AudioMix): SessionAccompaniment {
  return {
    arrangerVersion: ARRANGER_VERSION,
    partsOn: PART_VOICES.filter((voice) => channelOn(mix, voice)),
  }
}
