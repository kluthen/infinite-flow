/**
 * The parts on at a session's end, kept in the session history with the arranger's version:
 * recorded once before the end closes the history, read back frozen, refused when invalid; and a
 * reviewed phrase gathered as the arranger renders its parts from it.
 */
import { describe, expect, it } from 'vitest'

import { ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import { makeHarmonyCollection } from '@/domain/harmony/collection'
import {
  SessionHistoryError,
  arrangerPhraseOf,
  createSessionHistory,
  type SessionAccompaniment,
  type SessionHistory,
} from '@/session/session-history'
import { recordedRecords } from '../components/review/review-fixtures'
import { DEFAULT_SESSION_SEED, fixedWallClock, sessionSettings } from './session-harness'

/** A fresh history, nothing recorded yet. */
function freshHistory(): SessionHistory {
  return createSessionHistory(sessionSettings(), fixedWallClock, DEFAULT_SESSION_SEED, 'treble')
}

/** An end in the count-in, which closes a history holding no phrase. */
function endInCountIn(history: SessionHistory): void {
  history.record({ kind: 'ended', at: 1, cause: 'stop', phase: 'count-in', soundedPhraseCount: 0 })
}

/** Thirds and Drums on, the two others off. */
const THIRDS_AND_DRUMS: SessionAccompaniment = {
  arrangerVersion: ARRANGER_VERSION,
  partsOn: ['thirds', 'drums'],
}

// @test-link [[module_session_end_parts]]
describe('the parts on at the session end, in the session history', () => {
  // @test-link [[module_session_end_parts]]
  it('holds none until recorded, then keeps them with the arranger version, frozen', () => {
    const history = freshHistory()
    expect(history.accompaniment()).toBeNull()
    history.recordAccompaniment(THIRDS_AND_DRUMS)
    endInCountIn(history)
    expect(history.accompaniment()).toEqual({ arrangerVersion: 1, partsOn: ['thirds', 'drums'] })
    expect(Object.isFrozen(history.accompaniment())).toBe(true)
    expect(Object.isFrozen(history.accompaniment()?.partsOn)).toBe(true)
  })

  // @test-link [[module_session_end_parts]]
  it('keeps every part off as no part on', () => {
    const history = freshHistory()
    history.recordAccompaniment({ arrangerVersion: ARRANGER_VERSION, partsOn: [] })
    expect(history.accompaniment()).toEqual({ arrangerVersion: 1, partsOn: [] })
  })

  // @test-link [[module_session_end_parts]]
  it('keeps a copy, unchanged by a later change to what it was given', () => {
    const history = freshHistory()
    const partsOn: SessionAccompaniment['partsOn'][number][] = ['thirds']
    history.recordAccompaniment({ arrangerVersion: ARRANGER_VERSION, partsOn })
    partsOn.push('drums')
    expect(history.accompaniment()?.partsOn).toEqual(['thirds'])
  })

  // @test-link [[module_session_end_parts]]
  it.each([
    ['another arranger version', { arrangerVersion: 2, partsOn: [] }],
    ['an unknown part', { arrangerVersion: 1, partsOn: ['bass'] }],
    ['a part twice', { arrangerVersion: 1, partsOn: ['thirds', 'thirds'] }],
    ['parts out of order', { arrangerVersion: 1, partsOn: ['drums', 'thirds'] }],
  ])('refuses %s', (_label, invalid) => {
    const history = freshHistory()
    expect(() => history.recordAccompaniment(invalid as unknown as SessionAccompaniment)).toThrow(
      SessionHistoryError,
    )
    expect(history.accompaniment()).toBeNull()
  })

  // @test-link [[module_session_end_parts]]
  it('refuses a second record, and a record after the end', () => {
    const twice = freshHistory()
    twice.recordAccompaniment(THIRDS_AND_DRUMS)
    expect(() => twice.recordAccompaniment(THIRDS_AND_DRUMS)).toThrow(SessionHistoryError)
    const ended = freshHistory()
    endInCountIn(ended)
    expect(() => ended.recordAccompaniment(THIRDS_AND_DRUMS)).toThrow(SessionHistoryError)
    expect(ended.accompaniment()).toBeNull()
  })
})

// @test-link [[module_session_end_parts]]
describe('arrangerPhraseOf', () => {
  // @test-link [[module_session_end_parts]]
  it("gathers a reviewed phrase's timeline, harmony, resolved window, concert scale and seed", () => {
    for (const record of recordedRecords()) {
      const { outcome, intent } = record
      expect(arrangerPhraseOf(record)).toEqual({
        timeline: outcome.result.timeline,
        harmony: outcome.provenance.harmony.events,
        window: { register: outcome.request.register, range: outcome.request.registerWindow },
        scale: makeHarmonyCollection(intent.controls.tonalCenter, intent.controls.collection),
        seed: outcome.result.seed,
      })
    }
  })
})
