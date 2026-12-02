/**
 * The backing timing: a phrase's rendered backing, as its bass and chords parts, placed on the
 * session's beat grid with the very arithmetic the click track uses, so a backing note on a beat
 * falls exactly on that beat's click, and handed to the bus one half-open look-ahead window at a
 * time.
 */

import { describe, expect, it } from 'vitest'

import type { ScheduledPartNote, SessionBus } from '@/audio/audio-ports'
import type { ScheduledBackingNote } from '@/audio/sound-roles'
import { phraseFirstBeat, phraseStartsAt, scheduleParts } from '@/audio/backing-track'
import {
  beatAt,
  clicksBetween,
  countInEndsAt,
  createClickPlan,
  withTempoFrom,
  type ClickPlan,
} from '@/audio/click-track'
import { planWindow } from '@/audio/transport-session'
import { backingParts } from '@/domain/backing/accompaniment-part'
import { renderBacking, type RenderedBacking } from '@/domain/backing/backing-renderer'
import { makeConcertPitch } from '@/domain/events/concert-pitch'
import { FOUR_FOUR_METER } from '@/domain/generation/generation-request'
import { makeRational } from '@/domain/time/rational'
import { renderedAttacks, twoPhraseHarmonies } from './backing-harmony'

/** Phrase `phraseNumber`'s backing placed as its bass and chords parts, as backing notes. */
function scheduleBacking(
  plan: ClickPlan,
  phraseNumber: number,
  backing: RenderedBacking,
  phraseOneBeat?: number,
): ScheduledBackingNote[] {
  return scheduleParts(plan, phraseNumber, backingParts(backing), phraseOneBeat).map(asBacking)
}

/** A placed bass or chords part note as the backing note the bus is sent. */
function asBacking(note: ScheduledPartNote): ScheduledBackingNote {
  if (note.sound.kind !== 'pitch') throw new Error('a drum note in the backing')
  const { at, until } = note
  return { voice: note.voice === 'bass' ? 'bass' : 'chord', pitch: note.sound.pitch, at, until }
}

/**
 * The backing notes `planWindow` sends a bus for the window `[from, to)` out of `queue`, and the
 * queue it leaves.
 */
function planBacking(queue: readonly ScheduledPartNote[], from: number, to: number) {
  const sent: ScheduledBackingNote[] = []
  const unexpected = (): never => {
    throw new Error('backing-track spec: the backing alone reaches the bus')
  }
  const bus: SessionBus = {
    scheduleClick: () => {},
    scheduleBackingNote: (note) => sent.push(note),
    scheduleGuideNote: unexpected,
    schedulePartNote: unexpected,
    failedParts: unexpected,
    fadeOut: unexpected,
    forceClickUntil: unexpected,
  }
  const session = {
    bus,
    phraseOneStart: 'count-in-end' as const,
    plan: createClickPlan(5.1, 120),
    phraseOneBeat: 4,
    pending: queue,
    heard: [],
    nextPhrase: 3,
    plannedUntil: from,
  }
  planWindow(session, from, to, () => false)
  return { sent, left: session.pending }
}

/** The time of every click of `plan` up to session beat `lastBeat`, indexed by beat. */
function clickTimes(plan: ClickPlan, lastBeat: number): number[] {
  const end = plan.startAt + ((lastBeat + 0.5) * 60) / plan.tempo
  return clicksBetween(plan, plan.startAt, end).map((click) => click.at)
}

/** The notes the renderer asks phrase `phraseNumber` for, on the click times given. */
function expectedNotes(
  harmonyIndex: 0 | 1,
  phraseNumber: number,
  clicks: readonly number[],
): ScheduledBackingNote[] {
  const firstBeat = 4 + (phraseNumber - 1) * 16
  const notes = renderedAttacks(twoPhraseHarmonies()[harmonyIndex]).map((attack) => ({
    voice: attack.voice,
    pitch: attack.pitch,
    at: clicks[firstBeat + attack.startBeat]!,
    until: clicks[firstBeat + attack.endBeat]!,
  }))
  return notes.sort((a, b) => a.at - b.at)
}

// @test-link [[req_session_backing_track]]
// @test-link [[rule_playhead_follows_audio_clock]]
describe('placing a phrase on the beat grid', () => {
  // @test-link [[req_session_backing_track]]
  // @test-link [[rule_playhead_follows_audio_clock]]
  it.each([60, 120, 240, 97])(
    'puts every note of phrases 1 and 3 exactly on its click at %s BPM',
    (tempo) => {
      const plan = createClickPlan(5.1, tempo)
      const clicks = clickTimes(plan, 4 + 48)
      const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
      expect(scheduleBacking(plan, 1, rendered)).toEqual(expectedNotes(0, 1, clicks))
      expect(scheduleBacking(plan, 3, rendered)).toEqual(expectedNotes(0, 3, clicks))
    },
  )

  // @test-link [[req_session_backing_track]]
  it('starts phrase 1 when the count-in ends and each next phrase four measures later', () => {
    const plan = createClickPlan(5.1, 120)
    const clicks = clickTimes(plan, 4 + 48)
    expect(phraseStartsAt(plan, 1)).toBe(countInEndsAt(plan))
    expect(phraseStartsAt(plan, 2)).toBe(clicks[20])
    expect(phraseStartsAt(plan, 4)).toBe(clicks[52])
  })

  // @test-link [[req_session_backing_track]]
  it('throws on a phrase number that is not a whole number from 1', () => {
    const plan = createClickPlan(5.1, 120)
    const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      expect(() => phraseStartsAt(plan, bad)).toThrow(/phrase/)
      expect(() => scheduleBacking(plan, bad, rendered)).toThrow(/phrase/)
    }
  })

  // @test-link [[req_session_backing_track]]
  it('places a note off a whole beat at its exact position through the tempo map', () => {
    const plan = createClickPlan(5.1, 120)
    const offBeat = (start: number, duration: number): RenderedBacking => ({
      bass: [
        {
          pitch: makeConcertPitch(36),
          start: makeRational(start, 8),
          duration: makeRational(duration, 8),
        },
      ],
      chords: [],
    })
    expect(scheduleBacking(plan, 1, offBeat(1, 2))).toEqual([
      { voice: 'bass', pitch: 36, at: beatAt(plan, 4.5), until: beatAt(plan, 5.5) },
    ])
    expect(scheduleBacking(plan, 1, offBeat(2, 4))).toEqual([
      { voice: 'bass', pitch: 36, at: beatAt(plan, 5), until: beatAt(plan, 7) },
    ])
  })
})

// @test-link [[req_session_backing_track]]
// @test-link [[module_session_transport_tempo_map]]
describe('placing a phrase at its own tempo', () => {
  // @test-link [[req_session_backing_track]]
  // @test-link [[module_session_transport_tempo_map]]
  it('starts and sizes every note of a risen phrase at that phrase tempo', () => {
    const plan = withTempoFrom(withTempoFrom(createClickPlan(5.1, 90), 20, 95), 36, 100)
    const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
    const phraseTwoAt = 5.1 + (20 * 60) / 90
    const phraseThreeAt = phraseTwoAt + (16 * 60) / 95
    expect(phraseStartsAt(plan, 2)).toBe(phraseTwoAt)
    expect(phraseStartsAt(plan, 3)).toBe(phraseThreeAt)
    expect(phraseStartsAt(plan, 4)).toBeCloseTo(phraseThreeAt + (16 * 60) / 100, 12)
    const attacks = renderedAttacks(twoPhraseHarmonies()[0])
    for (const [phraseNumber, startsAt, tempo] of [
      [2, phraseTwoAt, 95],
      [3, phraseThreeAt, 100],
    ] as const) {
      const notes = scheduleBacking(plan, phraseNumber, rendered)
      const expected = attacks
        .map((attack) => ({
          voice: attack.voice,
          pitch: attack.pitch,
          at: startsAt + (attack.startBeat * 60) / tempo,
          until: startsAt + (attack.endBeat * 60) / tempo,
        }))
        .sort((a, b) => a.at - b.at)
      expect(notes).toHaveLength(expected.length)
      notes.forEach((note, index) => {
        expect(note).toMatchObject({ voice: expected[index]!.voice, pitch: expected[index]!.pitch })
        expect(note.at).toBeCloseTo(expected[index]!.at, 12)
        expect(note.until).toBeCloseTo(expected[index]!.until, 12)
      })
    }
  })

  // @test-link [[module_session_transport_tempo_map]]
  it('throws on a phrase whose tempo changes inside it', () => {
    const plan = withTempoFrom(createClickPlan(5.1, 90), 25, 95)
    const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
    expect(() => scheduleBacking(plan, 2, rendered)).toThrow(/tempo/)
    expect(scheduleBacking(plan, 1, rendered).length).toBeGreaterThan(0)
  })
})

// @test-link [[req_session_backing_track]]
// @test-link [[rule_playhead_follows_audio_clock]]
describe('handing out the backing one window at a time', () => {
  // @test-link [[rule_playhead_follows_audio_clock]]
  it('gives every note exactly once across consecutive half-open windows', () => {
    const plan = createClickPlan(5.1, 240)
    const [first, second] = twoPhraseHarmonies()
    let queue: readonly ScheduledPartNote[] = [
      ...scheduleParts(plan, 1, backingParts(renderBacking(first, FOUR_FOUR_METER))),
      ...scheduleParts(plan, 2, backingParts(renderBacking(second, FOUR_FOUR_METER))),
    ]
    const expected = queue.map(asBacking)
    const handedOut: ScheduledBackingNote[] = []
    let from = 5
    for (let step = 1; from < 20; step += 1) {
      const to = 5 + step * 0.0625
      const { sent, left } = planBacking(queue, from, to)
      sent.forEach((note) => {
        expect(note.at).toBeGreaterThanOrEqual(from)
        expect(note.at).toBeLessThan(to)
      })
      handedOut.push(...sent)
      queue = left
      from = to
    }
    expect(handedOut).toEqual(expected)
  })

  // @test-link [[rule_playhead_follows_audio_clock]]
  it('includes a note on the window start and leaves one on its end to the next window', () => {
    const plan = createClickPlan(5.1, 120)
    const backing = backingParts(renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER))
    const queue = scheduleParts(plan, 1, backing)
    const phraseStart = phraseStartsAt(plan, 1)
    const before = planBacking(queue, phraseStart - 0.1, phraseStart)
    expect(before.sent).toEqual([])
    expect(before.left).toEqual(queue)
    const atStart = planBacking(queue, phraseStart, phraseStart + 0.1).sent
    expect(atStart.length).toBeGreaterThanOrEqual(4)
    expect(atStart.every((note) => note.at === phraseStart)).toBe(true)
    expect(() => planBacking(queue, 7, 6)).toThrow(/backwards/)
  })
})

// @test-link [[module_session_transport_tempo_map]]
// @test-link [[module_session_start_without_phrase_one]]
describe('placing the phrases from a handed-over phrase 1 beat', () => {
  /** Phrase 1's first beat three measures after the count-in's end. */
  const PHRASE_ONE_BEAT = 4 + 3 * 4

  // @test-link [[module_session_transport_tempo_map]]
  it('keeps phrase 1 at the count-in end when no phrase 1 beat is given', () => {
    const plan = createClickPlan(5.1, 120)
    for (const n of [1, 2, 5]) {
      expect(phraseFirstBeat(plan, n)).toBe(phraseFirstBeat(plan, n, plan.countInBeats))
      expect(phraseStartsAt(plan, n)).toBe(phraseStartsAt(plan, n, plan.countInBeats))
    }
  })

  // @test-link [[module_session_transport_tempo_map]]
  // @test-link [[module_session_start_without_phrase_one]]
  it('starts phrase 1 on the given beat and each next phrase four measures after it', () => {
    const plan = createClickPlan(5.1, 120)
    const clicks = clickTimes(plan, PHRASE_ONE_BEAT + 48)
    expect(phraseFirstBeat(plan, 1, PHRASE_ONE_BEAT)).toBe(PHRASE_ONE_BEAT)
    expect(phraseFirstBeat(plan, 3, PHRASE_ONE_BEAT)).toBe(PHRASE_ONE_BEAT + 32)
    expect(phraseStartsAt(plan, 1, PHRASE_ONE_BEAT)).toBe(clicks[PHRASE_ONE_BEAT])
    expect(phraseStartsAt(plan, 2, PHRASE_ONE_BEAT)).toBe(clicks[PHRASE_ONE_BEAT + 16])
    expect(phraseStartsAt(plan, 4, PHRASE_ONE_BEAT)).toBe(clicks[PHRASE_ONE_BEAT + 48])
  })

  // @test-link [[module_session_transport_tempo_map]]
  // @test-link [[module_session_start_without_phrase_one]]
  it('puts every note of phrases 1 and 2 exactly on its click from the given beat', () => {
    const plan = createClickPlan(5.1, 97)
    const clicks = clickTimes(plan, PHRASE_ONE_BEAT + 32)
    const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
    for (const phraseNumber of [1, 2]) {
      const firstBeat = PHRASE_ONE_BEAT + (phraseNumber - 1) * 16
      const expected = renderedAttacks(twoPhraseHarmonies()[0])
        .map((attack) => ({
          voice: attack.voice,
          pitch: attack.pitch,
          at: clicks[firstBeat + attack.startBeat]!,
          until: clicks[firstBeat + attack.endBeat]!,
        }))
        .sort((a, b) => a.at - b.at)
      expect(scheduleBacking(plan, phraseNumber, rendered, PHRASE_ONE_BEAT)).toEqual(expected)
    }
  })

  // @test-link [[module_session_transport_tempo_map]]
  it('checks the one tempo across the shifted phrase, not the unshifted one', () => {
    const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
    const insideShifted = withTempoFrom(createClickPlan(5.1, 90), PHRASE_ONE_BEAT + 20, 95)
    expect(() => scheduleBacking(insideShifted, 2, rendered, PHRASE_ONE_BEAT)).toThrow(/tempo/)
    const onShifted = withTempoFrom(createClickPlan(5.1, 90), PHRASE_ONE_BEAT + 16, 95)
    const notes = scheduleBacking(onShifted, 2, rendered, PHRASE_ONE_BEAT)
    expect(notes[0]!.at).toBe(phraseStartsAt(onShifted, 2, PHRASE_ONE_BEAT))
  })

  // @test-link [[module_session_transport_tempo_map]]
  it('throws on a phrase 1 beat that is not a barline at or after the count-in end', () => {
    const plan = createClickPlan(5.1, 120)
    const rendered = renderBacking(twoPhraseHarmonies()[0], FOUR_FOUR_METER)
    for (const bad of [0, 2, PHRASE_ONE_BEAT + 1, PHRASE_ONE_BEAT + 0.5, Number.NaN, Infinity]) {
      expect(() => phraseFirstBeat(plan, 1, bad)).toThrow(/phrase 1/)
      expect(() => phraseStartsAt(plan, 2, bad)).toThrow(/phrase 1/)
      expect(() => scheduleBacking(plan, 1, rendered, bad)).toThrow(/phrase 1/)
    }
  })
})
