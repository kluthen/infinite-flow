/**
 * The parts on at a session's end in its kept body: written as the body's optional
 * `accompaniment` entry whenever the history recorded them, read back strictly, absent for a
 * session kept before v4.0 (read as none, its phrases otherwise unchanged), and carried through a
 * favorite rewrite as stored, absent staying absent.
 */
import { beforeAll, describe, expect, it } from 'vitest'

import { ARRANGER_VERSION } from '@/domain/backing/accompaniment-arranger'
import { BUILT_IN_PRESETS } from '@/domain/presets/built-in-presets'
import {
  arrangerPhraseOf,
  type SessionAccompaniment,
  type SessionHistory,
} from '@/session/session-history'
import {
  decodeKeptSession,
  encodeKeptSession,
  rewriteKeptBodyFavorite,
  type KeptSession,
  type KeptSessionFacts,
  type StoredKeptSession,
} from '@/storage/records/kept-session-record'
import { KeptRecordError } from '@/storage/records/kept-record-shape'
import { parseKeptSessionBodyV4 } from '@/storage/records/kept-session-body-read'
import { sessionSettings } from '../session/session-harness'
import {
  APP_VERSION,
  REMOVE,
  edited,
  historyOf,
  recordedKeptSession,
  storedRecords,
} from './kept-session-fixtures'
import { v4Body } from './kept-sessions-v4-fixtures'

/** The facts a session is saved with: phrase 2 a favorite, nothing else. */
const FACTS: KeptSessionFacts = {
  pinned: false,
  favorites: [2],
  comment: '',
  playedNotesKept: false,
  presets: BUILT_IN_PRESETS,
}

/** Thirds and Drums on at the session's end. */
const THIRDS_AND_DRUMS: SessionAccompaniment = {
  arrangerVersion: ARRANGER_VERSION,
  partsOn: ['thirds', 'drums'],
}

/** The app version that rewrites a body after the save. */
const LATER_VERSION = '4.0.1-test'

/** The stored records of the recorded session, with the parts on at its end given. */
function storedWith(
  recorded: SessionHistory,
  accompaniment: SessionAccompaniment | null,
): StoredKeptSession {
  const history = historyOf(
    recorded.phrases(),
    recorded.instrumentProfileId,
    sessionSettings().selection,
    accompaniment,
  )
  return storedRecords(encodeKeptSession(history, FACTS, APP_VERSION))
}

/** A decoded session, failing the test unless the stored values read as current. */
function decoded(stored: StoredKeptSession): KeptSession {
  const reading = decodeKeptSession(stored)
  if (reading.reading !== 'current')
    throw new Error(`Expected a current session, got ${reading.reading}.`)
  return reading.value
}

/** The stored session with its body's accompaniment replaced by `accompaniment`. */
function withStoredAccompaniment(stored: StoredKeptSession, accompaniment: unknown) {
  return { ...stored, body: edited(stored.body, ['accompaniment'], accompaniment) }
}

// @test-link [[module_session_end_parts]]
// @test-link [[rule_kept_session_content]]
describe("the parts on at a session's end in its kept body", () => {
  let recorded: SessionHistory

  beforeAll(() => {
    recorded = recordedKeptSession('bb-tenor', 3)
  })

  // @test-link [[module_session_end_parts]]
  // @test-link [[rule_kept_session_content]]
  it('writes the parts on with the arranger version, and decodes them back', () => {
    const stored = storedWith(recorded, THIRDS_AND_DRUMS)

    expect((stored.body as Record<string, unknown>).accompaniment).toEqual({
      arrangerVersion: 1,
      partsOn: ['thirds', 'drums'],
    })
    expect(decoded(stored).accompaniment).toEqual(THIRDS_AND_DRUMS)
  })

  // @test-link [[module_session_end_parts]]
  it('writes every part off as no part on', () => {
    const stored = storedWith(recorded, { arrangerVersion: ARRANGER_VERSION, partsOn: [] })

    expect((stored.body as Record<string, unknown>).accompaniment).toEqual({
      arrangerVersion: 1,
      partsOn: [],
    })
    expect(decoded(stored).accompaniment).toEqual({ arrangerVersion: 1, partsOn: [] })
  })

  // @test-link [[module_session_end_parts]]
  it('decodes each phrase so the arranger gathers it as it gathered the live one', () => {
    const session = decoded(storedWith(recorded, THIRDS_AND_DRUMS))
    const live = recorded.phrases()

    session.phrases.forEach((phrase, index) => {
      const record = live[index]!
      expect(phrase.outcome.request).toEqual(record.outcome.request)
      expect(arrangerPhraseOf(phrase)).toEqual(arrangerPhraseOf(record))
    })
  })

  // @test-link [[rule_earlier_kept_sessions_export_backing_only]]
  it('reads a body kept before v4.0, without the entry, as no record, its phrases unchanged', () => {
    const withParts = storedWith(recorded, THIRDS_AND_DRUMS)
    const earlier = storedWith(recorded, null)

    expect(Object.hasOwn(earlier.body as object, 'accompaniment')).toBe(false)
    expect(earlier.body).toEqual(edited(withParts.body, ['accompaniment'], REMOVE))
    const session = decoded(earlier)
    expect(session.accompaniment).toBeNull()
    expect(session.phrases).toEqual(decoded(withParts).phrases)
  })

  // @test-link [[module_session_end_parts]]
  it.each([
    ['another arranger version', { arrangerVersion: 2, partsOn: [] }],
    ['a version held as text', { arrangerVersion: '1', partsOn: [] }],
    ['an unknown part', { arrangerVersion: 1, partsOn: ['bass'] }],
    ['a part twice', { arrangerVersion: 1, partsOn: ['fills', 'fills'] }],
    ['parts out of order', { arrangerVersion: 1, partsOn: ['drums', 'thirds'] }],
    ['parts that are no list', { arrangerVersion: 1, partsOn: 'thirds' }],
    ['a missing key', { arrangerVersion: 1 }],
    ['an extra key', { arrangerVersion: 1, partsOn: [], volumes: [] }],
    ['no record at all', null],
  ])('reads a body holding %s as unreadable', (_label, invalid) => {
    const stored = withStoredAccompaniment(storedWith(recorded, THIRDS_AND_DRUMS), invalid)

    expect(decodeKeptSession(stored).reading).toBe('unreadable')
  })

  // @test-link [[rule_earlier_kept_sessions_export_backing_only]]
  it('reads a v3.2 body, at data version 4, with no accompaniment, and refuses one it holds', () => {
    expect(parseKeptSessionBodyV4(v4Body(storedWith(recorded, null).body)).accompaniment).toBeNull()
    expect(() =>
      parseKeptSessionBodyV4(v4Body(storedWith(recorded, THIRDS_AND_DRUMS).body)),
    ).toThrow(KeptRecordError)
  })

  // @test-link [[module_session_end_parts]]
  // @test-link [[module_kept_session_changes]]
  it('keeps the parts on through a favorite rewrite', () => {
    const stored = storedWith(recorded, THIRDS_AND_DRUMS)

    const rewritten = rewriteKeptBodyFavorite(stored.body, 3, true, LATER_VERSION)

    expect(rewritten?.body).toEqual({
      ...(stored.body as object),
      appVersion: LATER_VERSION,
      phrases: (stored.body as { phrases: readonly object[] }).phrases.map((phrase, index) => ({
        ...phrase,
        favorite: index === 1 || index === 2,
      })),
    })
    expect(rewritten?.body.accompaniment).toEqual(THIRDS_AND_DRUMS)
  })

  // @test-link [[rule_earlier_kept_sessions_export_backing_only]]
  // @test-link [[module_kept_session_changes]]
  it('leaves a body kept before v4.0 without the entry through a favorite rewrite', () => {
    const stored = storedWith(recorded, null)

    const rewritten = rewriteKeptBodyFavorite(stored.body, 2, false, LATER_VERSION)

    expect(Object.hasOwn(rewritten!.body, 'accompaniment')).toBe(false)
    expect(rewritten?.body).toEqual({
      ...(stored.body as object),
      appVersion: LATER_VERSION,
      phrases: (stored.body as { phrases: readonly object[] }).phrases.map((phrase) => ({
        ...phrase,
        favorite: false,
      })),
    })
    expect(JSON.stringify(Object.keys(rewritten!.body))).toBe(
      JSON.stringify(Object.keys(stored.body as object)),
    )
  })
})
