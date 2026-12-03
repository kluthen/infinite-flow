/**
 * The accompaniment parts on the audio transport, on the fake audio clock and output: every part
 * of a queued phrase is queued, and each part switched on is sent the bus at its audio time through
 * the tempo map, from its phrase's first beat; a part off is sent nothing and, switched on, is sent
 * from its next planned note; a part's switch and volume set its gains at once; and no part note
 * is sent before phrase 1.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { beatAt, createClickPlan, withTempoFrom, type ClickPlan } from '@/audio/click-track'
import { LOOK_AHEAD_SECONDS } from '@/audio/look-ahead-scheduler'
import { arrangeAccompaniment, ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import {
  PART_VOICES,
  type ArrangerPhrase,
  type RenderedAccompaniment,
  type PartVoice,
} from '@/domain/backing/accompaniment-part'
import { addRational, type Rational } from '@/domain/time/rational'
import { corpusArrangerPhrase, corpusCaseKeys } from '../domain/backing/accompaniment-corpus'
import type { FakePartEvent } from './fake-audio'
import { RIG_START, transportRig, type TransportRig } from './transport-rig'

/** The v3.2 corpus's phrases, by label. */
const CORPUS = new Map(
  corpusCaseKeys(
    JSON.parse(readFileSync('tests/fixtures/replay-keys/v3.2-corpus.json', 'utf8')),
  ).map((corpusCase) => [corpusCase.label, corpusCase]),
)

/** The phrase of corpus case `label`. */
function corpusPhrase(label: string): ArrangerPhrase {
  const corpusCase = CORPUS.get(label)
  if (corpusCase === undefined) throw new Error(`no corpus case ${label}`)
  return corpusArrangerPhrase(corpusCase).phrase
}

/** Two phrases of a C keyboard chain, each with notes in every part. */
const PHRASES = [1, 2].map((p) => corpusPhrase(`c-keyboard-levels1-chain-p${p}`))

/** The parts the transport queues for `phrase`: the arranger's, at the current version. */
function partsOf(phrase: ArrangerPhrase): RenderedAccompaniment {
  return arrangeAccompaniment(phrase, { arrangerVersion: ARRANGER_VERSION })
}

/** A part note as compared: its part, sound, velocity and audio times. */
type PlacedPartNote = Omit<FakePartEvent, 'kind' | 'bus' | 'sounded' | 'scheduledAt'>

/** A whole-note position as quarter-note beats. */
function beatsOf(time: Rational): number {
  return (time.numerator * 4) / time.denominator
}

/** The four parts' notes of `phrase` placed independently from `firstBeat` on `plan`. */
function expectedParts(plan: ClickPlan, firstBeat: number, phrase: ArrangerPhrase) {
  return arrangeAccompaniment(phrase, { arrangerVersion: ARRANGER_VERSION })
    .filter((part) => (PART_VOICES as readonly string[]).includes(part.voice))
    .flatMap((part) =>
      part.notes.map((note): PlacedPartNote => ({
        voice: part.voice as PartVoice,
        sound: note.sound,
        velocity: note.velocity,
        at: beatAt(plan, firstBeat + beatsOf(note.start)),
        until: beatAt(plan, firstBeat + beatsOf(addRational(note.start, note.duration))),
        phraseAt: beatAt(plan, firstBeat),
      })),
    )
}

/** A recorded part note as compared. */
function placed(event: FakePartEvent): PlacedPartNote {
  const { voice, sound, velocity, at, until, phraseAt } = event
  return { voice, sound, velocity, at, until, phraseAt }
}

/** Part notes in a fixed order: by start, then part, then velocity. */
function sorted(notes: readonly PlacedPartNote[]): PlacedPartNote[] {
  return [...notes].sort(
    (a, b) => a.at - b.at || a.voice.localeCompare(b.voice) || a.velocity - b.velocity,
  )
}

/** A rig with its transport unlocked and the parts in `on` switched on before the session. */
function rigWithParts(on: readonly PartVoice[]): TransportRig {
  const setup = transportRig()
  setup.transport.unlock()
  on.forEach((part) => setup.transport.setPartOn(part, true))
  return setup
}

// @test-link [[module_accompaniment_part_playback]]
// @test-link [[rule_parts_play_from_phrase_one]]
describe("a queued phrase's parts", () => {
  it('sends every note of each part switched on, at its time through the tempo map', () => {
    const { rig, transport } = rigWithParts(PART_VOICES)
    const { startAt } = transport.start({ tempo: 120 })
    transport.queuePhrase(1, partsOf(PHRASES[0]!), 120)
    transport.queuePhrase(2, partsOf(PHRASES[1]!), 90)
    rig.advanceTo(transport.phraseStartsAt(3) + 1)

    const plan = withTempoFrom(createClickPlan(startAt, 120), 20, 90)
    const expected = [
      ...expectedParts(plan, 4, PHRASES[0]!),
      ...expectedParts(plan, 20, PHRASES[1]!),
    ]
    for (const part of PART_VOICES) {
      expect(expected.some((note) => note.voice === part)).toBe(true)
    }
    expect(sorted(rig.partNotes().map(placed))).toEqual(sorted(expected))
  })

  it('sends each note within the look-ahead window before it starts', () => {
    const { rig, transport } = rigWithParts(PART_VOICES)
    transport.start({ tempo: 120 })
    transport.queuePhrase(1, partsOf(PHRASES[0]!), 120)
    rig.advanceTo(transport.phraseStartsAt(2) + 1)

    for (const note of rig.partNotes()) {
      expect(note.scheduledAt).toBeLessThanOrEqual(note.at)
      expect(note.at - note.scheduledAt).toBeLessThanOrEqual(LOOK_AHEAD_SECONDS + 0.03)
    }
  })

  it('sends nothing of a part switched off, and only the parts switched on', () => {
    const { rig, transport } = rigWithParts(['drums'])
    transport.start({ tempo: 120 })
    transport.queuePhrase(1, partsOf(PHRASES[0]!), 120)
    rig.advanceTo(transport.phraseStartsAt(2) + 1)

    const voices = new Set(rig.partNotes().map((note) => note.voice))
    expect([...voices]).toEqual(['drums'])
  })

  // @test-link [[rule_part_switch_takes_effect]]
  it('sends a part switched on mid-session from its next planned note, never one started', () => {
    const { rig, transport } = rigWithParts([])
    const { startAt } = transport.start({ tempo: 120 })
    transport.queuePhrase(1, partsOf(PHRASES[0]!), 120)
    const switchAt = transport.phraseStartsAt(1) + 3
    rig.advanceTo(switchAt)
    expect(rig.partNotes()).toEqual([])

    transport.setPartOn('counter-melody', true)
    rig.advanceTo(transport.phraseStartsAt(2) + 1)

    const plannedUntil = switchAt + LOOK_AHEAD_SECONDS
    const expected = expectedParts(createClickPlan(startAt, 120), 4, PHRASES[0]!).filter(
      (note) => note.voice === 'counter-melody' && note.at >= plannedUntil,
    )
    expect(expected.length).toBeGreaterThan(0)
    expect(sorted(rig.partNotes().map(placed))).toEqual(sorted(expected))
  })

  // @test-link [[rule_part_switch_takes_effect]]
  it('stops sending a part switched off mid-session', () => {
    const { rig, transport } = rigWithParts(['fills', 'thirds'])
    transport.start({ tempo: 120 })
    transport.queuePhrase(1, partsOf(PHRASES[0]!), 120)
    rig.advanceTo(transport.phraseStartsAt(1) + 2)
    transport.setPartOn('thirds', false)
    const offAt = rig.now()
    rig.advanceTo(transport.phraseStartsAt(2) + 1)

    const thirdsAfter = rig
      .partNotes()
      .filter((note) => note.voice === 'thirds' && note.scheduledAt > offAt)
    expect(thirdsAfter).toEqual([])
    expect(rig.partNotes().some((note) => note.voice === 'fills' && note.scheduledAt > offAt)).toBe(
      true,
    )
  })

  // @test-link [[rule_parts_play_from_phrase_one]]
  // @test-link [[module_session_start_without_phrase_one]]
  it('sends no part note before phrase 1, in a session whose phrase 1 start is handed over', () => {
    const { rig, transport } = rigWithParts(PART_VOICES)
    const { startAt } = transport.start({ tempo: 120, phraseOneStart: 'handed-over' })
    rig.advanceTo(startAt + 6)
    expect(rig.partNotes()).toEqual([])

    const phraseOneAt = beatAt(createClickPlan(startAt, 120), 16)
    transport.startPhraseOneAt(phraseOneAt)
    transport.queuePhrase(1, partsOf(PHRASES[0]!), 120)
    rig.advanceTo(transport.phraseStartsAt(2) + 1)

    expect(rig.partNotes().length).toBeGreaterThan(0)
    expect(rig.partNotes().every((note) => note.at >= phraseOneAt)).toBe(true)
    expect(rig.partNotes().every((note) => note.phraseAt === phraseOneAt)).toBe(true)
  })
})

// @test-link [[rule_part_switch_takes_effect]]
// @test-link [[req_session_audio_mix]]
describe("a part's switch and volume", () => {
  it("sets the part's on/off gain at once, mid-session", () => {
    const { rig, transport } = rigWithParts([])
    transport.start({ tempo: 120 })
    rig.advanceTo(RIG_START + 1)

    transport.setPartOn('drums', true)
    expect(rig.gainAt('drums-enable', rig.now())).toBe(1)
    transport.setPartOn('drums', false)
    expect(rig.gainAt('drums-enable', rig.now())).toBe(0)
    expect(transport.mix().drumsOn).toBe(false)
  })

  it("sets the part's volume at once, and refuses a level outside its range", () => {
    const { rig, transport } = rigWithParts([])
    transport.setPartVolume('fills', 0.3)
    expect(rig.gainAt('fills-volume', rig.now())).toBe(0.3)
    expect(transport.mix().fillsVolume).toBe(0.3)
    expect(() => transport.setPartVolume('fills', 7)).toThrow()
    expect(() => transport.setPartOn('click' as PartVoice, true)).toThrow()
  })
})
