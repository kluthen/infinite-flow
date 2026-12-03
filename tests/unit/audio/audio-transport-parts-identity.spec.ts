/**
 * The identity guard of the backing and the guides through the parts: on real corpus phrases
 * (the v3.2 replay-key corpus and the seventh-chord supplement), at several tempos, in a session
 * started with phrase 1 and in one whose phrase 1 start is handed over, every backing and guide
 * note the bus receives is exactly the one the backing and guide renderers give, placed
 * independently here through the tempo map: same pitch, same start, same end, same order per kind.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { AudioTransport } from '@/audio/audio-transport'
import { beatAt, createClickPlan, withTempoFrom, type ClickPlan } from '@/audio/click-track'
import { arrangeAccompaniment, ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import type { ArrangerPhrase } from '@/domain/backing/accompaniment-part'
import { renderBacking } from '@/domain/backing/backing-renderer'
import { renderGuide } from '@/domain/backing/guide-renderer'
import { FOUR_FOUR_METER } from '@/domain/generation/generation-request'
import { addRational, type Rational } from '@/domain/time/rational'
import {
  corpusArrangerPhrase,
  corpusCaseKeys,
  seventhChordArrangerPhrases,
} from '../domain/backing/accompaniment-corpus'
import { transportRig } from './transport-rig'

/** One backing or guide note as the bus receives it: its voice or guide, pitch and times. */
interface BusNote {
  readonly kind: string
  readonly pitch: number
  readonly at: number
  readonly until: number
}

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

/**
 * Queue phrase `n` of the running session as a session's phrase steps do: the arranger renders
 * its parts at the current version, then the transport queues them.
 */
function queue(transport: AudioTransport, n: number, phrase: ArrangerPhrase, tempo: number): void {
  transport.queuePhrase(
    n,
    arrangeAccompaniment(phrase, { arrangerVersion: ARRANGER_VERSION }),
    tempo,
  )
}

/** A whole-note position as quarter-note beats. */
function beatsOf(time: Rational): number {
  return (time.numerator * 4) / time.denominator
}

/** One rendered note placed from `firstBeat` on `plan`. */
function placed(
  plan: ClickPlan,
  firstBeat: number,
  kind: string,
  note: { readonly pitch: number; readonly start: Rational; readonly duration: Rational },
): BusNote {
  return {
    kind,
    pitch: Number(note.pitch),
    at: beatAt(plan, firstBeat + beatsOf(note.start)),
    until: beatAt(plan, firstBeat + beatsOf(addRational(note.start, note.duration))),
  }
}

/** Notes ordered by start, stably. */
function byStart(notes: readonly BusNote[]): BusNote[] {
  return [...notes].sort((a, b) => a.at - b.at)
}

/**
 * The backing and guide notes `phrases` give at `tempos` from phrase 1's first beat
 * `phraseOneBeat` on a session whose beat 0 falls at `startAt`, placed independently.
 */
function expectedNotes(
  startAt: number,
  phraseOneBeat: number,
  phrases: readonly ArrangerPhrase[],
  tempos: readonly number[],
): { readonly backing: BusNote[]; readonly guide: BusNote[] } {
  let plan = createClickPlan(startAt, tempos[0]!)
  const backing: BusNote[] = []
  const guide: BusNote[] = []
  phrases.forEach((phrase, index) => {
    const firstBeat = phraseOneBeat + 16 * index
    if (index > 0) plan = withTempoFrom(plan, firstBeat, tempos[index]!)
    const rendered = renderBacking(phrase.harmony, FOUR_FOUR_METER)
    backing.push(
      ...byStart([
        ...rendered.bass.map((note) => placed(plan, firstBeat, 'bass', note)),
        ...rendered.chords.map((note) => placed(plan, firstBeat, 'chord', note)),
      ]),
    )
    const lines = renderGuide(phrase.timeline, phrase.harmony)
    guide.push(
      ...byStart([
        ...lines.melody.map((note) => placed(plan, firstBeat, 'melody-guide', note)),
        ...lines.rhythm.map((note) => placed(plan, firstBeat, 'rhythm-guide', note)),
      ]),
    )
  })
  return { backing, guide }
}

/**
 * A session with both guides on, `phrases` queued at `tempos` as soon as each may be, its phrase 1
 * at the count-in's end or handed over on beat 8, run past its last phrase: the backing and guide
 * notes its bus received, and the ones expected.
 */
function run(
  phrases: readonly ArrangerPhrase[],
  tempos: readonly number[],
  phraseOneStart: 'count-in-end' | 'handed-over',
) {
  const { rig, transport } = transportRig()
  transport.unlock()
  transport.setGuideOn('melody-guide', true)
  transport.setGuideOn('rhythm-guide', true)
  const { startAt } = transport.start({ tempo: tempos[0]!, phraseOneStart })
  const phraseOneBeat = phraseOneStart === 'handed-over' ? 8 : 4
  if (phraseOneStart === 'handed-over') {
    transport.startPhraseOneAt(beatAt(createClickPlan(startAt, tempos[0]!), 8))
  }
  phrases.forEach((phrase, index) => queue(transport, index + 1, phrase, tempos[index]!))
  rig.advanceTo(transport.phraseStartsAt(phrases.length + 1) + 3)
  const received = rig.events().flatMap((event): BusNote[] => {
    if (event.kind === 'backing') return [{ kind: event.voice, ...times(event) }]
    if (event.kind === 'guide') return [{ kind: event.role, ...times(event) }]
    return []
  })
  return {
    backing: received.filter((note) => note.kind === 'bass' || note.kind === 'chord'),
    guide: received.filter((note) => note.kind.endsWith('-guide')),
    expected: expectedNotes(startAt, phraseOneBeat, phrases, tempos),
  }
}

/** A recorded note's pitch and times. */
function times(note: BusNote): Omit<BusNote, 'kind'> {
  return { pitch: note.pitch, at: note.at, until: note.until }
}

/** The sessions the guard runs: their phrases, tempos and phrase 1 start. */
const SESSIONS = [
  {
    name: 'a C keyboard chain at 120, 96 and 180 BPM',
    labels: [1, 2, 3].map((p) => `c-keyboard-levels1-chain-p${p}`),
    tempos: [120, 96, 180],
    phraseOneStart: 'count-in-end',
  },
  {
    name: "a baritone's rhythm lock at 70, 70, 140 and 240 BPM",
    labels: [
      'my-baritone-lock-p1',
      'my-baritone-lock-p2-locked',
      'my-baritone-lock-p3-changed',
      'my-baritone-lock-p4-forced-bend',
    ],
    tempos: [70, 70, 140, 240],
    phraseOneStart: 'count-in-end',
  },
  {
    name: 'a Jam handed over at 110, then 150 and 60 BPM',
    labels: [
      'c-keyboard-jam-eighth-offbeats-close-rung1-p1',
      'c-keyboard-jam-eighth-offbeats-close-p2-locked',
      'c-keyboard-jam-eighth-offbeats-close-p3-locked',
    ],
    tempos: [110, 150, 60],
    phraseOneStart: 'handed-over',
  },
] as const

// @test-link [[module_accompaniment_part_playback]]
// @test-link [[req_session_backing_track]]
// @test-link [[req_guide_playback]]
describe('the backing and the guides, queued from the parts', () => {
  for (const session of SESSIONS) {
    it(`sends the bus the very backing and guide notes of ${session.name}`, () => {
      const { backing, guide, expected } = run(
        session.labels.map(corpusPhrase),
        session.tempos,
        session.phraseOneStart,
      )
      expect(backing.length).toBeGreaterThan(0)
      expect(guide.length).toBeGreaterThan(0)
      expect(backing).toEqual(expected.backing)
      expect(guide).toEqual(expected.guide)
    })
  }

  it('sends the very notes of seventh-chord phrases, a handed-over phrase 1 at 200 BPM', () => {
    const phrases = seventhChordArrangerPhrases()
      .slice(0, 4)
      .map((corpusPhrase) => corpusPhrase.phrase)
    const { backing, guide, expected } = run(phrases, [200, 200, 84, 132], 'handed-over')
    expect(backing).toEqual(expected.backing)
    expect(guide).toEqual(expected.guide)
  })
})
