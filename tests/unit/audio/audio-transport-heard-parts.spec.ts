/**
 * The parts' notes as heard on the audio transport, on the fake audio clock and output: the
 * transport gives the notes the bus said sounded, each with its start and end on the audio clock,
 * read against heard time (the clock's time less the output latency) as the playhead is, the notes
 * already over pruned; a part switched off has none at once; there is none before phrase 1, none
 * after Stop or an interruption, and none with no session. It also gives the parts whose sound
 * failed in the last session started.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { ScheduledPartNote } from '@/audio/audio-ports'
import { beatAt, createClickPlan } from '@/audio/click-track'
import { arrangeAccompaniment, ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import {
  PART_VOICES,
  type PartVoice,
  type RenderedAccompaniment,
} from '@/domain/backing/accompaniment-part'
import { corpusArrangerPhrase, corpusCaseKeys } from '../domain/backing/accompaniment-corpus'
import type { FakePartEvent } from './fake-audio'
import { transportRig, type TransportRig } from './transport-rig'

/** The output latency every rig here reports, in seconds. */
const LATENCY = 0.04

/** The parts of phrase 1 of a C keyboard chain from the v3.2 corpus, with notes in every part. */
const PARTS: RenderedAccompaniment = (() => {
  const cases = corpusCaseKeys(
    JSON.parse(readFileSync('tests/fixtures/replay-keys/v3.2-corpus.json', 'utf8')),
  )
  const found = cases.find((c) => c.label === 'c-keyboard-levels1-chain-p1')
  if (found === undefined) throw new Error('no corpus case c-keyboard-levels1-chain-p1')
  return arrangeAccompaniment(corpusArrangerPhrase(found).phrase, {
    arrangerVersion: ARRANGER_VERSION,
  })
})()

/**
 * An unlocked transport with every part switched on, its buses saying a part note sounded as
 * `sounds` answers (all of them by default).
 */
function rigWithEveryPart(
  sounds: (note: ScheduledPartNote<PartVoice>) => boolean = () => true,
): TransportRig {
  const setup = transportRig(LATENCY, undefined, { partSounds: sounds })
  setup.transport.unlock()
  PART_VOICES.forEach((part) => setup.transport.setPartOn(part, true))
  return setup
}

/** A note as the heard reading gives it: its part and its times. */
function timesOf(note: { voice: PartVoice; at: number; until: number }) {
  return { voice: note.voice, at: note.at, until: note.until }
}

/** The part notes the bus said sounded and that are not over at `heardAt`, as compared. */
function soundingAt(events: readonly FakePartEvent[], heardAt: number) {
  return events.filter((e) => e.sounded && e.until >= heardAt).map(timesOf)
}

/** A rig whose session runs phrase 1, its clock `into` seconds into it. */
function intoPhraseOne(setup: TransportRig, into: number): void {
  setup.transport.start({ tempo: 120 })
  setup.transport.queuePhrase(1, PARTS, 120)
  setup.rig.advanceTo(setup.transport.phraseStartsAt(1) + into)
}

// @test-link [[rule_playing_light_follows_heard_sound]]
// @test-link [[module_accompaniment_part_playback]]
describe("the parts' notes as heard", () => {
  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('gives the notes the bus sounded, against heard time, the notes already over pruned', () => {
    const setup = rigWithEveryPart()
    intoPhraseOne(setup, 3)

    const heard = setup.transport.heardPartNotes()
    expect(heard.heardAt).toBeCloseTo(setup.rig.now() - LATENCY, 12)
    expect(heard.notes.length).toBeGreaterThan(0)
    expect(heard.notes.map(timesOf)).toEqual(soundingAt(setup.rig.partNotes(), heard.heardAt))
    expect(heard.notes.every((note) => note.until >= heard.heardAt)).toBe(true)
    expect(setup.rig.partNotes().some((note) => note.until < heard.heardAt)).toBe(true)
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('keeps a note still heard though the clock has passed its end, by the output latency', () => {
    const setup = rigWithEveryPart()
    intoPhraseOne(setup, 0)
    const first = setup.rig.partNotes()[0]
    if (first === undefined) throw new Error('phrase 1 sent no part note')
    setup.rig.advanceTo(first.until + LATENCY / 2)

    const { notes } = setup.transport.heardPartNotes()
    expect(notes.map(timesOf)).toContainEqual(timesOf(first))
  })

  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('never gives a note the bus did not sound', () => {
    const setup = rigWithEveryPart((note) => note.voice !== 'thirds')
    intoPhraseOne(setup, 3)

    const { notes } = setup.transport.heardPartNotes()
    expect(setup.rig.partNotes().some((note) => note.voice === 'thirds')).toBe(true)
    expect(notes.some((note) => note.voice === 'thirds')).toBe(false)
    expect(notes.length).toBeGreaterThan(0)
  })

  // @test-link [[rule_part_switch_takes_effect]]
  // @test-link [[rule_playing_light_follows_heard_sound]]
  it('drops the notes of a part switched off at once, a ringing note included', () => {
    const setup = rigWithEveryPart()
    intoPhraseOne(setup, 3)
    const before = setup.transport.heardPartNotes().notes
    expect(before.some((note) => note.voice === 'drums')).toBe(true)

    setup.transport.setPartOn('drums', false)

    const after = setup.transport.heardPartNotes().notes
    expect(after.some((note) => note.voice === 'drums')).toBe(false)
    expect(after.map(timesOf)).toEqual(before.filter((note) => note.voice !== 'drums').map(timesOf))
  })

  // @test-link [[rule_parts_play_from_phrase_one]]
  it('gives no note before phrase 1, nor with no session', () => {
    const setup = rigWithEveryPart()
    expect(setup.transport.heardPartNotes().notes).toEqual([])

    const { startAt } = setup.transport.start({ tempo: 120, phraseOneStart: 'handed-over' })
    setup.rig.advanceTo(startAt + 5)
    expect(setup.transport.heardPartNotes()).toEqual({
      heardAt: setup.rig.now() - LATENCY,
      notes: [],
    })

    setup.transport.startPhraseOneAt(beatAt(createClickPlan(startAt, 120), 16))
    setup.transport.queuePhrase(1, PARTS, 120)
    setup.rig.advanceTo(setup.transport.phraseStartsAt(1) - 0.2)
    expect(setup.transport.heardPartNotes().notes).toEqual([])
  })

  // @test-link [[rule_stop_ends_session]]
  it('gives no note after Stop, nor after the audio is interrupted', () => {
    const stopped = rigWithEveryPart()
    intoPhraseOne(stopped, 3)
    stopped.transport.stop()
    expect(stopped.transport.heardPartNotes().notes).toEqual([])

    const interrupted = rigWithEveryPart()
    intoPhraseOne(interrupted, 3)
    interrupted.rig.interrupt()
    expect(interrupted.transport.heardPartNotes().notes).toEqual([])
  })
})

// @test-link [[module_session_end_parts]]
// @test-link [[module_accompaniment_part_playback]]
describe('the parts whose sound failed', () => {
  // @test-link [[module_session_end_parts]]
  it("gives the last session's failed parts, running, stopped or interrupted, and none before", () => {
    let failed: readonly PartVoice[] = []
    const setup = transportRig(0, undefined, { failedParts: () => failed })
    setup.transport.unlock()
    expect(setup.transport.failedParts()).toEqual([])

    setup.transport.start({ tempo: 120 })
    failed = ['fills']
    expect(setup.transport.failedParts()).toEqual(['fills'])
    setup.transport.stop()
    expect(setup.transport.failedParts()).toEqual(['fills'])

    setup.transport.start({ tempo: 120 })
    failed = PART_VOICES
    setup.rig.interrupt()
    expect(setup.transport.failedParts()).toEqual(PART_VOICES)
  })
})
