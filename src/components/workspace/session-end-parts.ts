/**
 * The parts on at a session's end, as the session controller reads them for its history just
 * before the engine gets `end`: the mix's four part switches, less the parts whose sound failed in
 * the session, in the arranger's part order, with the arranger's version. Pure.
 */
import { channelOn, type AudioMix } from '@/audio/audio-mix'
import { ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import { PART_VOICES, type PartVoice } from '@/domain/backing/accompaniment-part'
import type { SessionAccompaniment } from '@/session/session-accompaniment'

/**
 * The parts on at a session's end, read from `mix`'s four part switches in the arranger's part
 * order, a part in `failed` (the parts whose sound failed in the session) left out whatever its
 * switch says (none when every switch is off), with the arranger's version. `mix` is only read.
 */
// @spec-link [[module_session_end_parts]]
// @spec-link [[rule_parts_unavailable_without_sound_library]]
export function accompanimentAtEnd(
  mix: AudioMix,
  failed: readonly PartVoice[],
): SessionAccompaniment {
  return {
    arrangerVersion: ARRANGER_VERSION,
    partsOn: PART_VOICES.filter((voice) => channelOn(mix, voice) && !failed.includes(voice)),
  }
}
