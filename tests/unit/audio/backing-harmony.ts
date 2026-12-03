/**
 * Real phrase harmony for the backing specs, taken from the harmony planner, the attacks the
 * backing renderer says each phrase plays, counted in beats from the phrase's start, a rest-only
 * concert timeline for specs whose guides play nothing, and a phrase as the arranger takes it
 * from a harmony and a timeline, with the parts the transport queues for it.
 */

import { arrangeAccompaniment, ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import type { ArrangerPhrase, RenderedAccompaniment } from '@/domain/backing/accompaniment-part'
import { renderBacking } from '@/domain/backing/backing-renderer'
import { makeHarmonyCollection } from '@/domain/harmony/collection'
import { makeRegisterWindow } from '@/domain/profile/register-window'
import { makeSeed } from '@/domain/random/seed'
import { FOUR_FOUR_METER } from '@/domain/generation/generation-request'
import { isNoLegalHarmonyPlan, makeHarmonyCandidateDomain } from '@/domain/harmony/harmony-planner'
import type { HarmonyEvent } from '@/domain/harmony/harmony-types'
import { makeMeasure } from '@/domain/events/measure'
import { makeRestEvent } from '@/domain/events/measure-event'
import { makeConcertEventTimeline, type ConcertEventTimeline } from '@/domain/events/timeline'
import { makeRational } from '@/domain/time/rational'
import type { BackingVoice } from '@/audio/sound-roles'

/** One backing attack the renderer asks for, in beats from its phrase's start. */
export interface RenderedAttack {
  readonly voice: BackingVoice
  readonly pitch: number
  readonly startBeat: number
  readonly endBeat: number
}

/** Whether a phrase's harmony changes chord on beat 3 of some measure. */
function hasTwoChordMeasure(harmony: readonly HarmonyEvent[]): boolean {
  return harmony.some((event) => event.startBeat === 2)
}

/**
 * Two different real phrases in C major with active diatonic motion, the first with a
 * two-chord measure. Throws if the planner offers no such pair.
 */
// @test-link [[req_session_backing_track]]
export function twoPhraseHarmonies(): readonly [readonly HarmonyEvent[], readonly HarmonyEvent[]] {
  const domain = makeHarmonyCandidateDomain({
    tonalCenter: 'C',
    collection: 'Major',
    harmonicMotion: 'Active diatonic',
    tensionArc: 'Settled',
  })
  if (isNoLegalHarmonyPlan(domain)) throw new Error('no harmony for C major')
  const split = domain.candidates.find((candidate) => hasTwoChordMeasure(candidate.events))
  const other = domain.candidates.find((candidate) => candidate !== split)
  if (split === undefined || other === undefined) {
    throw new Error('the planner offers no two-chord phrase and another phrase')
  }
  return [split.events, other.events]
}

/** A whole-note time as quarter-note beats; throws off a whole beat. */
function beatsOf(time: { readonly numerator: number; readonly denominator: number }): number {
  const beats = (time.numerator * 4) / time.denominator
  if (!Number.isInteger(beats)) throw new Error(`${beats} is not a whole beat`)
  return beats
}

/** Every attack the renderer gives `harmony`, bass first then chords, each in order. */
// @test-link [[req_session_backing_track]]
export function renderedAttacks(harmony: readonly HarmonyEvent[]): RenderedAttack[] {
  const rendered = renderBacking(harmony, FOUR_FOUR_METER)
  const attacks = (voice: BackingVoice, notes: typeof rendered.bass): RenderedAttack[] =>
    notes.map((note) => ({
      voice,
      pitch: Number(note.pitch),
      startBeat: beatsOf(note.start),
      endBeat: beatsOf(note.start) + beatsOf(note.duration),
    }))
  return [...attacks('bass', rendered.bass), ...attacks('chord', rendered.chords)]
}

/**
 * The phrase the arranger renders for `harmony` and `timeline`: in C major, in a middle
 * window around the treble staff, with a fixed seed. Its parts other than the backing and the
 * guides are rendered too; the specs leave them switched off.
 */
export function phraseOf(
  harmony: readonly HarmonyEvent[],
  timeline: ConcertEventTimeline,
): ArrangerPhrase {
  return {
    timeline,
    harmony,
    window: { register: 'Middle', range: makeRegisterWindow(55, 84) },
    scale: makeHarmonyCollection('C', 'Major'),
    seed: makeSeed(1),
  }
}

/**
 * The parts the transport queues for `harmony` and `timeline`: the arranger's parts of
 * `phraseOf(harmony, timeline)`, at the current arranger version, as a session's phrase steps
 * render them before queuing.
 */
export function partsOf(
  harmony: readonly HarmonyEvent[],
  timeline: ConcertEventTimeline,
): RenderedAccompaniment {
  return arrangeAccompaniment(phraseOf(harmony, timeline), { arrangerVersion: ARRANGER_VERSION })
}

/**
 * A phrase's concert timeline of four whole-rest measures, for the backing specs: the
 * guides render no note from it, so the session sounds as it did before the guides.
 */
export function restTimeline(): ConcertEventTimeline {
  return makeConcertEventTimeline(
    [0, 1, 2, 3].map((index) =>
      makeMeasure(index, [makeRestEvent({ duration: makeRational(1, 1) })]),
    ),
  )
}
