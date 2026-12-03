/**
 * The parts' timing: where each phrase starts on the session's beat grid, and a phrase's rendered
 * parts placed on the audio clock. Phrases are four 4/4 measures, back to back from phrase 1's
 * first beat: the end of the count-in, unless phrase 1's start was handed over. A note may start
 * or end anywhere (off a beat, inside a triplet): each position is placed exactly through the
 * click track's own `beatAt`, so a note on a beat falls at exactly that beat's click. It is pure
 * arithmetic on audio time; it reads no clock.
 */

import type { RenderedAccompaniment } from '../domain/backing/accompaniment-part'
import {
  FOUR_FOUR_METER,
  PHRASE_MEASURE_COUNT,
} from '../domain/generation/generation-request-envelope'
import { addRational, type Rational } from '../domain/time/rational'
import type { AudioTime, ScheduledPartNote } from './audio-ports'
import { beatAt, type ClickPlan } from './click-track'

/** Throw unless `phraseNumber` counts a phrase: a whole number from 1. */
function assertPhraseNumber(phraseNumber: number): void {
  if (!Number.isInteger(phraseNumber) || phraseNumber < 1) {
    throw new Error(`backing track: phrase ${phraseNumber} is not a whole number from 1`)
  }
}

/**
 * Throw unless `phraseOneBeat` can be phrase 1's first beat: a whole session beat on a
 * barline at or after the count-in's end.
 */
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
function assertPhraseOneBeat(plan: ClickPlan, phraseOneBeat: number): void {
  if (
    !Number.isInteger(phraseOneBeat) ||
    phraseOneBeat < plan.countInBeats ||
    phraseOneBeat % plan.beatsPerMeasure !== 0
  ) {
    throw new Error(
      `backing track: phrase 1 cannot start on beat ${phraseOneBeat}, not a barline at or after the count-in's end`,
    )
  }
}

/**
 * The session beat phrase `phraseNumber` starts on: phrase 1 on `phraseOneBeat` (by
 * default just after the count-in; in a session started without phrase 1, the barline it was
 * handed over at), each next one four measures later. Throws on a phrase number that is not a
 * whole number from 1, and on a phrase 1 beat that is not a barline at or after the count-in's end.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
export function phraseFirstBeat(
  plan: ClickPlan,
  phraseNumber: number,
  phraseOneBeat = plan.countInBeats,
): number {
  assertPhraseNumber(phraseNumber)
  assertPhraseOneBeat(plan, phraseOneBeat)
  return phraseOneBeat + (phraseNumber - 1) * PHRASE_MEASURE_COUNT * plan.beatsPerMeasure
}

/**
 * When phrase `phraseNumber` (from 1) starts sounding: phrase 1 on `phraseOneBeat` (by
 * default when the count-in ends), each next one four measures later, at the tempo map's tempos, so
 * it depends only on the tempos of the phrases before it. Throws as `phraseFirstBeat` does.
 */
// @spec-link [[req_session_backing_track]]
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
export function phraseStartsAt(
  plan: ClickPlan,
  phraseNumber: number,
  phraseOneBeat = plan.countInBeats,
): AudioTime {
  return beatAt(plan, phraseFirstBeat(plan, phraseNumber, phraseOneBeat))
}

/**
 * The audio time of whole-note position `time` from `firstBeat`, through the tempo map; a
 * position on a whole beat falls at exactly that beat's click.
 */
// @spec-link [[rule_guide_notes_placed_exactly]]
function timeOf(plan: ClickPlan, firstBeat: number, time: Rational): AudioTime {
  return beatAt(plan, firstBeat + (time.numerator * FOUR_FOUR_METER.beatUnit) / time.denominator)
}

/**
 * Throw unless the tempo is constant across the phrase starting on `firstBeat`: no tempo
 * change of the plan falls after its first beat and before the next phrase's.
 */
// @spec-link [[module_session_transport_tempo_map]]
function assertOneTempoAcross(plan: ClickPlan, phraseNumber: number, firstBeat: number): void {
  const nextFirstBeat = firstBeat + PHRASE_MEASURE_COUNT * plan.beatsPerMeasure
  const inside = plan.tempoChanges.find((c) => c.beat > firstBeat && c.beat < nextFirstBeat)
  if (inside !== undefined) {
    throw new Error(
      `backing track: phrase ${phraseNumber}'s tempo changes inside it, at beat ${inside.beat}`,
    )
  }
}

/**
 * Phrase `phraseNumber`'s rendered parts as notes on the audio clock, every part's, ordered by
 * start (in the parts' order on a shared start), each with its phrase's start. Each start and end
 * is the time of its rational position through the tempo map, from the phrase's first beat, so
 * the notes start and last at the tempo in effect for the phrase; phrase 1 starts on
 * `phraseOneBeat`, as in `phraseFirstBeat`. Throws as `phraseFirstBeat` does, and on a tempo
 * change inside the phrase.
 */
// @spec-link [[module_accompaniment_part_playback]]
// @spec-link [[req_session_backing_track]]
// @spec-link [[rule_guide_notes_placed_exactly]]
// @spec-link [[module_session_transport_tempo_map]]
// @spec-link [[module_session_start_without_phrase_one]]
export function scheduleParts(
  plan: ClickPlan,
  phraseNumber: number,
  parts: RenderedAccompaniment,
  phraseOneBeat = plan.countInBeats,
): ScheduledPartNote[] {
  const firstBeat = phraseFirstBeat(plan, phraseNumber, phraseOneBeat)
  assertOneTempoAcross(plan, phraseNumber, firstBeat)
  const phraseAt = beatAt(plan, firstBeat)
  const notes = parts.flatMap(({ voice, notes }) =>
    notes.map(({ start, duration, sound, velocity }): ScheduledPartNote => ({
      voice,
      sound,
      velocity,
      at: timeOf(plan, firstBeat, start),
      until: timeOf(plan, firstBeat, addRational(start, duration)),
      phraseAt,
    })),
  )
  return notes.sort((a, b) => a.at - b.at)
}
