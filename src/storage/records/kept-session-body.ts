/**
 * The body of a kept session, stored in the sessionBodies store: for each phrase that sounded, in
 * sounding order, its number, its start in seconds from phrase 1's scheduled start, the request and
 * the generated concert timeline as shown, the harmony its chord symbols come from (its seventh
 * chords included), its generation intent with the instrument profile as data and its Seventh
 * chords level, its tempo, its repeat mark, its favorite mark and the clef the history recorded it
 * in, with the record envelope's two versions; for a Jam session only, its quantized doodle with
 * the tempo it was captured at; and, for a fresh Jam only, the clock its played notes are counted
 * on; and, for a session kept from v4.0 on, which accompaniment parts were on at its end, with the
 * arranger's version. Every field is copied by name, so the acknowledgements, the rhythm and
 * tension provenance (the rhythm lock's outcome included) and the diagnostics the history holds
 * never reach it. Read
 * back through the domain's own parsers, never rebuilding a profile from its id, each phrase's
 * request agreeing with its intent: the current and data version 4 bodies' readers, the only ones
 * that read a doodle or a played-notes clock, are in `kept-session-body-read.ts`. The data version
 * 1 and 2 readers and the data version 2 and 4 writers, whose intents hold no Seventh chords
 * level, serve only the upgrade steps that carry those bodies over. Pure: no storage access.
 */

import { isOffChordFamilies } from '@/domain/chords/chord-families'
import type { QuantizedDoodle } from '@/domain/doodle/quantized-doodle'
import { deepFreeze } from '@/domain/events/deep-freeze'
import type { ConcertEventTimeline } from '@/domain/events/timeline'
import { parseConcertEventTimeline } from '@/domain/events/timeline-parser'
import { isPhraseCarryIn, type CarryIn } from '@/domain/generation/carry-in/carry-in'
import type { GenerationIntent } from '@/domain/generation/generation-intent'
import {
  parseGenerationRequest,
  type GenerationRequest,
} from '@/domain/generation/generation-request'
import type { HarmonyCandidate } from '@/domain/harmony/harmony-types'
import { isInstrumentClef, type InstrumentClef } from '@/domain/profile/instrument-clef'
import type { SessionAccompaniment, SessionHistoryRecord } from '@/session/session-history'

import type { RecordVersions } from '../record-envelope'
import { parseKeptIntentV1, parseKeptIntentV2 } from './kept-intent-parsers'
import { parseKeptHarmony } from './kept-phrase-parsers'
import { assertKeptAppVersion, KEPT_SESSION_BODY_DATA_VERSION } from './kept-reading'
import {
  booleanValue,
  exactRecord,
  finiteAtLeast,
  integerIn,
  KeptRecordError,
  nonEmptyArray,
  positiveFinite,
} from './kept-record-shape'

/** A kept phrase's stored intent: the whole generation intent, its Seventh chords level included. */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[module_kept_session_codec]]
export type KeptIntentRecord = GenerationIntent

/**
 * A kept phrase's stored intent at data version 2 or 4: exactly those versions' intent keys,
 * never the Seventh chords level, which they cannot store.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[module_presets_and_kept_sessions_upgrade_step]]
export type KeptIntentRecordV4 = Omit<GenerationIntent, 'chordFamilies'>

/**
 * One kept phrase: its number, its start in seconds from phrase 1's scheduled start, its request,
 * its concert timeline as shown, its harmony, its intent (the current shape's unless given), its
 * tempo, its repeat mark (with the number of the phrase it repeats, present only on a repeat), its
 * favorite mark and its clef.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[rule_kept_session_content]]
export interface KeptPhraseRecord<Intent extends KeptIntentRecordV4 = KeptIntentRecord> {
  readonly phraseNumber: number
  readonly startsAt: number
  readonly request: GenerationRequest
  readonly timeline: ConcertEventTimeline
  readonly harmony: HarmonyCandidate
  readonly intent: Intent
  readonly tempo: number
  readonly isRepeat: boolean
  readonly repeatOf?: number
  readonly favorite: boolean
  readonly clef: InstrumentClef
}

/**
 * A Jam session's quantized doodle as its body keeps it: the doodle, which holds no tempo, and the
 * tempo it was captured at.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[rule_kept_session_content]]
export interface KeptDoodle {
  readonly quantized: QuantizedDoodle
  readonly captureTempo: number
}

/**
 * A fresh Jam's played-notes clock: its doodle's first barline and phrase 1's start, in seconds
 * from the count-in's first beat, the moment a fresh Jam's played notes are counted from. Phrase
 * 1 starts after the first barline.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[rule_raw_doodle_notes_are_played_notes]]
export interface KeptPlayedNotesClock {
  readonly doodleFirstBarline: number
  readonly phraseOneStart: number
}

/**
 * The parts on at a session's end as its body keeps them: the arranger's version and the parts on,
 * in the arranger's part order, none when every part was off.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[rule_kept_session_content]]
export type KeptAccompaniment = SessionAccompaniment

/**
 * The stored body: the envelope's two versions, the phrases in sounding order (their intents in
 * the current shape unless given) and, for a Jam session only, its quantized doodle with its
 * capture tempo; for a fresh Jam only, its played-notes clock; for a session kept from v4.0 on,
 * the parts on at its end.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[rule_kept_session_content]]
export interface KeptSessionBodyRecord<
  Intent extends KeptIntentRecordV4 = KeptIntentRecord,
> extends RecordVersions {
  readonly phrases: readonly KeptPhraseRecord<Intent>[]
  readonly doodle?: KeptDoodle
  readonly playedNotesClock?: KeptPlayedNotesClock
  readonly accompaniment?: KeptAccompaniment
}

/** A body as data versions 2 and 4 store it: its intents without the Seventh chords level. */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[module_presets_and_kept_sessions_upgrade_step]]
export type KeptSessionBodyRecordV4 = KeptSessionBodyRecord<KeptIntentRecordV4>

/**
 * Every key the body always holds (`doodle` too, for a Jam session only, `playedNotesClock` for
 * a fresh Jam only, and `accompaniment` for a session kept from v4.0 on), and no other.
 */
// @spec-link [[entity_kept_session_record]]
export const KEPT_SESSION_BODY_KEYS = Object.freeze([
  'dataVersion',
  'appVersion',
  'phrases',
] as const)

/** The data version of v3.1's body shape, which only the upgrade steps read or write. */
const BODY_V2_DATA_VERSION = 2

/** The data version of v3.2's body shape, which only the upgrade steps read or write. */
const BODY_V4_DATA_VERSION = 4

/**
 * Every key a kept phrase always holds (`repeatOf` too, on a repeat only), and no other: no
 * acknowledgements, provenance beyond the harmony, or diagnostics.
 */
// @spec-link [[entity_kept_session_record]]
// @spec-link [[rule_kept_session_content]]
// @spec-link [[rule_kept_session_holds_no_acknowledgements]]
export const KEPT_PHRASE_KEYS = Object.freeze([
  'phraseNumber',
  'startsAt',
  'request',
  'timeline',
  'harmony',
  'intent',
  'tempo',
  'isRepeat',
  'favorite',
  'clef',
] as const)

/** A kept phrase read back, before the played notes are placed in it. */
export interface ParsedKeptPhrase {
  readonly phraseNumber: number
  readonly startedAt: number
  readonly request: GenerationRequest
  readonly timeline: ConcertEventTimeline
  readonly harmony: HarmonyCandidate
  readonly intent: GenerationIntent
  readonly tempo: number
  readonly isRepeat: boolean
  readonly repeatOf?: number
  readonly favorite: boolean
  readonly clef: InstrumentClef
}

/**
 * A current body read back: its phrases in sounding order, its doodle, null for no Jam, its
 * played-notes clock, null unless a fresh Jam, and the parts on at its end, null for a session
 * kept before v4.0.
 */
// @spec-link [[module_kept_session_codec]]
export interface ParsedKeptBody {
  readonly phrases: readonly ParsedKeptPhrase[]
  readonly doodle: KeptDoodle | null
  readonly playedNotesClock: KeptPlayedNotesClock | null
  readonly accompaniment: KeptAccompaniment | null
}

/** A body as the data version 4 writer reads it: no accompaniment, which v3.2 never kept. */
type ParsedKeptBodyV4 = Pick<ParsedKeptBody, 'phrases' | 'doodle' | 'playedNotesClock'>

/** A body's Jam parts: its doodle, null for no Jam, and its clock, null unless a fresh Jam. */
// @spec-link [[module_kept_session_codec]]
export type KeptBodyJamParts = Pick<ParsedKeptBody, 'doodle' | 'playedNotesClock'>

/**
 * An intent as a current (data version 5) kept phrase stores it, each key copied by name
 * in the order every intent holds them: the fields every intent holds, its Seventh chords level at
 * any level right after its figure levels, as the intent factory places it, then the carry-in, the
 * rhythm lock group and the steering block, each only when the intent holds it.
 */
// @spec-link [[module_kept_session_codec]]
// @spec-link [[entity_kept_session_record]]
function keptIntentRecord(intent: GenerationIntent): KeptIntentRecord {
  return {
    requestId: intent.requestId,
    seed: intent.seed,
    measureCount: intent.measureCount,
    meter: intent.meter,
    controls: intent.controls,
    writtenTonalCenter: intent.writtenTonalCenter,
    figureLevels: intent.figureLevels,
    chordFamilies: intent.chordFamilies,
    instrumentProfile: intent.instrumentProfile,
    registerIntent: intent.registerIntent,
    ...(intent.carryIn === undefined ? {} : { carryIn: intent.carryIn }),
    ...(intent.rhythmLock === undefined ? {} : { rhythmLock: intent.rhythmLock }),
    ...(intent.steering === undefined ? {} : { steering: intent.steering }),
  }
}

/**
 * An intent as a data version 2 or 4 kept phrase stores it: the current shape's keys in
 * the same order without the Seventh chords level, which those versions read at Off. A level
 * above Off throws, as a caller defect, rather than being stored as Off: the upgrade steps that
 * write these versions only ever carry intents read at Off.
 */
// @spec-link [[module_presets_and_kept_sessions_upgrade_step]]
// @spec-link [[module_kept_session_jam_upgrade_step]]
function keptIntentRecordV4(intent: GenerationIntent): KeptIntentRecordV4 {
  if (!isOffChordFamilies(intent.chordFamilies))
    throw new Error(
      `kept session record: an intent's Seventh chords level ${JSON.stringify(intent.chordFamilies)} is above Off, which data versions 2 and 4 cannot store`,
    )
  const { chordFamilies, ...earlier } = keptIntentRecord(intent)
  void chordFamilies
  return earlier
}

/**
 * One recorded phrase as kept, every field copied by name from the history record (the
 * clef too, as the history recorded it, never looked up from the instrument as it is now), its
 * start rebased to seconds from `origin` (phrase 1's scheduled start on the audio clock).
 */
// @spec-link [[module_kept_session_codec]]
// @spec-link [[rule_kept_session_holds_no_acknowledgements]]
function keptPhraseRecord(
  record: SessionHistoryRecord,
  origin: number,
  favorite: boolean,
): KeptPhraseRecord {
  return {
    phraseNumber: record.phraseNumber,
    startsAt: record.startedAt - origin,
    request: record.outcome.request,
    timeline: record.outcome.result.timeline,
    harmony: record.outcome.provenance.harmony,
    intent: keptIntentRecord(record.intent),
    tempo: record.tempo,
    isRepeat: record.isRepeat,
    ...(record.repeatOf === undefined ? {} : { repeatOf: record.repeatOf }),
    favorite,
    clef: record.clef,
  }
}

/**
 * The Jam entries of a body: its doodle for a Jam session, its played-notes clock beside
 * it for a fresh Jam, none for a session that is not a Jam. Throws, as a caller defect, on a clock
 * without a doodle.
 */
function jamEntries({
  doodle,
  playedNotesClock,
}: KeptBodyJamParts): Pick<KeptSessionBodyRecord, 'doodle' | 'playedNotesClock'> {
  if (doodle === null) {
    if (playedNotesClock !== null)
      throw new Error('kept session record: a played-notes clock is kept only beside a doodle')
    return {}
  }
  return playedNotesClock === null ? { doodle } : { doodle, playedNotesClock }
}

/**
 * The accompaniment entry of a body: the parts on at the session's end, copied by name, or
 * none for a session that holds no such record (one kept before v4.0).
 */
// @spec-link [[rule_kept_session_content]]
function accompanimentEntry(
  accompaniment: KeptAccompaniment | null,
): Pick<KeptSessionBodyRecord, 'accompaniment'> {
  if (accompaniment === null) return {}
  const { arrangerVersion, partsOn } = accompaniment
  return { accompaniment: { arrangerVersion, partsOn } }
}

/**
 * The body of a session's recorded phrases, written at the body's data version (5), each
 * marked a favorite when its number is in `favorites`, with every start rebased to seconds from
 * phrase 1's scheduled start, each intent with its Seventh chords level whatever it is and each
 * harmony, request and carry-in as the outcome and the intent hold them (seventh chords
 * included), the session's doodle with its capture tempo when it is a Jam (null otherwise), its
 * played-notes clock when it is a fresh Jam (null otherwise) and the parts on at its end when the
 * history recorded them (null otherwise). Throws for an empty app version or a clock without a
 * doodle.
 */
// @spec-link [[module_kept_session_codec]]
// @spec-link [[rule_kept_session_content]]
export function keptSessionBodyRecord(
  records: readonly SessionHistoryRecord[],
  favorites: ReadonlySet<number>,
  jam: KeptBodyJamParts,
  accompaniment: KeptAccompaniment | null,
  appVersion: string,
): KeptSessionBodyRecord {
  assertKeptAppVersion(appVersion)
  const origin = records[0]!.startedAt
  return {
    dataVersion: KEPT_SESSION_BODY_DATA_VERSION,
    appVersion,
    phrases: records.map((record) =>
      keptPhraseRecord(record, origin, favorites.has(record.phraseNumber)),
    ),
    ...jamEntries(jam),
    ...accompanimentEntry(accompaniment),
  }
}

/**
 * Phrases read back, each copied by name (its start as `startsAt`, its intent through
 * `intentRecord`) with its new mark.
 */
function rewrittenPhrases<Intent extends KeptIntentRecordV4>(
  phrases: readonly ParsedKeptPhrase[],
  favorite: (phraseNumber: number) => boolean,
  intentRecord: (intent: GenerationIntent) => Intent,
): readonly KeptPhraseRecord<Intent>[] {
  return phrases.map((phrase) => ({
    phraseNumber: phrase.phraseNumber,
    startsAt: phrase.startedAt,
    request: phrase.request,
    timeline: phrase.timeline,
    harmony: phrase.harmony,
    intent: intentRecord(phrase.intent),
    tempo: phrase.tempo,
    isRepeat: phrase.isRepeat,
    ...(phrase.repeatOf === undefined ? {} : { repeatOf: phrase.repeatOf }),
    favorite: favorite(phrase.phraseNumber),
    clef: phrase.clef,
  }))
}

/**
 * A body read back, encoded again at the body's data version (5) by `appVersion`: its
 * phrases each copied by name as read (its start as `startsAt`, its intent with its Seventh chords
 * level), with the favorite mark `favorite` gives it by its number, and its doodle, played-notes
 * clock and accompaniment as read, none when it has none: a stored body encoded again after the
 * session's save, or a data version 4 body the upgrade step to data version 5 read. Throws for an
 * empty app version or a clock without a doodle.
 */
// @spec-link [[module_kept_session_codec]]
// @spec-link [[module_kept_session_changes]]
export function rewrittenKeptBodyRecord(
  body: ParsedKeptBody,
  favorite: (phraseNumber: number) => boolean,
  appVersion: string,
): KeptSessionBodyRecord {
  assertKeptAppVersion(appVersion)
  return {
    dataVersion: KEPT_SESSION_BODY_DATA_VERSION,
    appVersion,
    phrases: rewrittenPhrases(body.phrases, favorite, keptIntentRecord),
    ...jamEntries(body),
    ...accompanimentEntry(body.accompaniment),
  }
}

/**
 * A data version 2 body read back, encoded as v3.2's body at data version 4 by
 * `appVersion`: its phrases each copied by name as read, their intents without the Seventh chords
 * level, with the favorite mark `favorite` gives it, and its doodle and played-notes clock as
 * read, none when it has none: the body the upgrade step to data version 4 writes, which the step
 * to data version 5 then carries on. Throws for an empty app version, a clock without a doodle or
 * an intent whose Seventh chords level is above Off.
 */
// @spec-link [[module_kept_session_jam_upgrade_step]]
export function rewrittenKeptBodyRecordV4(
  body: ParsedKeptBodyV4,
  favorite: (phraseNumber: number) => boolean,
  appVersion: string,
): KeptSessionBodyRecordV4 {
  assertKeptAppVersion(appVersion)
  return {
    dataVersion: BODY_V4_DATA_VERSION,
    appVersion,
    phrases: rewrittenPhrases(body.phrases, favorite, keptIntentRecordV4),
    ...jamEntries(body),
  }
}

/**
 * Phrases read back, encoded as v3.1's body at data version 2 by `appVersion`, each copied
 * by name with the favorite mark `favorite` gives it, their intents without the Seventh chords
 * level, and no doodle: the body the upgrade step to data version 2 writes for a data version 1
 * body it read, which the step to data version 4 then carries on. Throws for an empty app version
 * or an intent whose Seventh chords level is above Off.
 */
// @spec-link [[module_kept_session_upgrade_step]]
export function rewrittenKeptBodyRecordV2(
  phrases: readonly ParsedKeptPhrase[],
  favorite: (phraseNumber: number) => boolean,
  appVersion: string,
): KeptSessionBodyRecordV4 {
  assertKeptAppVersion(appVersion)
  return {
    dataVersion: BODY_V2_DATA_VERSION,
    appVersion,
    phrases: rewrittenPhrases(phrases, favorite, keptIntentRecordV4),
  }
}

/** A stored repeat mark: `repeatOf` present exactly on a repeat, naming an earlier phrase. */
function parseRepeatMark(
  record: Record<string, unknown>,
  phraseNumber: number,
  context: string,
): Pick<ParsedKeptPhrase, 'isRepeat' | 'repeatOf'> {
  const isRepeat = booleanValue(record.isRepeat, `${context}.isRepeat`)
  if (Object.hasOwn(record, 'repeatOf') !== isRepeat)
    throw new KeptRecordError(`${context}.repeatOf must be present exactly on a repeat.`)
  if (!isRepeat) return { isRepeat }
  return {
    isRepeat,
    repeatOf: integerIn(record.repeatOf, 1, phraseNumber - 1, `${context}.repeatOf`),
  }
}

/**
 * The origin of a carry-in, for the request-intent agreement: none at all, from the phrase before,
 * or from no phrase (the doodle's join into a Jam's phrase 1).
 */
type CarryInOrigin = 'absent' | 'phrase' | 'none'

/** The origin of a carry-in a request or an intent holds, or `absent`. */
function carryInOrigin(carryIn: CarryIn | undefined): CarryInOrigin {
  if (carryIn === undefined) return 'absent'
  return isPhraseCarryIn(carryIn) ? 'phrase' : 'none'
}

/**
 * Refuse a stored request and intent that disagree on the request id or the seed, on
 * whether they hold a rhythm lock group, on whether they hold a steering block, or on the origin of
 * their carry-in. Presence only, never the groups' values: the request is the intent resolved,
 * kept for display, and the phrase replays from its intent.
 */
// @spec-link [[module_kept_session_codec]]
function assertRequestMatchesIntent(
  request: GenerationRequest,
  intent: GenerationIntent,
  context: string,
): void {
  if (request.requestId !== intent.requestId || request.seed !== intent.seed)
    throw new KeptRecordError(`${context} request and intent disagree on the request id or seed.`)
  if ((request.rhythmLock === undefined) !== (intent.rhythmLock === undefined))
    throw new KeptRecordError(`${context} request and intent disagree on the rhythm lock group.`)
  if ((request.steering === undefined) !== (intent.steering === undefined))
    throw new KeptRecordError(`${context} request and intent disagree on the steering block.`)
  if (carryInOrigin(request.carryIn) !== carryInOrigin(intent.carryIn))
    throw new KeptRecordError(`${context} request and intent disagree on the carry-in's origin.`)
}

/**
 * A stored request as v3.1's reader read it: through the generation request's parser, a
 * rhythm lock group or a steering block refused.
 */
function parseRequestV2(value: unknown, context: string): GenerationRequest {
  const request = parseGenerationRequest(value)
  if (request.rhythmLock !== undefined || request.steering !== undefined)
    throw new KeptRecordError(`${context}.request holds a group v3.1's request never held.`)
  return request
}

/** How one data version's phrases read their stored request, intent and harmony. */
export interface PhraseReaders {
  readonly request: (value: unknown, context: string) => GenerationRequest
  readonly intent: (input: unknown) => GenerationIntent
  readonly harmony: (input: unknown) => HarmonyCandidate
}

/** A stored harmony of a data version before 5: triads only, a seventh refused. */
export function parseKeptTriadHarmony(input: unknown): HarmonyCandidate {
  return parseKeptHarmony(input, 'triad')
}

/**
 * Data version 2's phrases, v3.1's: neither group in the request nor in the intent, triads only.
 */
const PHRASE_V2: PhraseReaders = {
  request: parseRequestV2,
  intent: parseKeptIntentV2,
  harmony: parseKeptTriadHarmony,
}

/** Data version 1's phrases: the request as v3.1's reader read it, the intent in any v1 shape. */
const PHRASE_V1: PhraseReaders = {
  request: parseRequestV2,
  intent: parseKeptIntentV1,
  harmony: parseKeptTriadHarmony,
}

/**
 * One stored phrase read back through the domain's parsers, its request and intent
 * through `readers`, agreeing, a carry-in from no phrase only on phrase 1; or a refusal.
 */
function parsePhrase(value: unknown, context: string, readers: PhraseReaders): ParsedKeptPhrase {
  const record = exactRecord(value, KEPT_PHRASE_KEYS, context, ['repeatOf'])
  const phraseNumber = integerIn(
    record.phraseNumber,
    1,
    Number.MAX_SAFE_INTEGER,
    `${context}.phraseNumber`,
  )
  const request = readers.request(record.request, context)
  const intent = readers.intent(record.intent)
  assertRequestMatchesIntent(request, intent, context)
  if (carryInOrigin(intent.carryIn) === 'none' && phraseNumber !== 1)
    throw new KeptRecordError(
      `${context} holds a carry-in from no phrase on a phrase other than 1.`,
    )
  const { clef } = record
  if (!isInstrumentClef(clef)) throw new KeptRecordError(`${context}.clef is unknown.`)
  return {
    phraseNumber,
    startedAt: finiteAtLeast(record.startsAt, 0, `${context}.startsAt`),
    request,
    timeline: parseConcertEventTimeline(record.timeline),
    harmony: readers.harmony(record.harmony),
    intent,
    tempo: positiveFinite(record.tempo, `${context}.tempo`),
    ...parseRepeatMark(record, phraseNumber, context),
    favorite: booleanValue(record.favorite, `${context}.favorite`),
    clef,
  }
}

/** Refuse phrases whose numbers or starts do not strictly increase from phrase 1 at 0. */
function assertSoundingOrder(phrases: readonly ParsedKeptPhrase[]): void {
  if (phrases[0]!.startedAt !== 0)
    throw new KeptRecordError('Kept session body: the first phrase must start at 0.')
  phrases.forEach((phrase, index) => {
    const previous = phrases[index - 1]
    if (previous === undefined) return
    if (phrase.phraseNumber <= previous.phraseNumber || phrase.startedAt <= previous.startedAt)
      throw new KeptRecordError(`Kept session body: phrase ${index + 1} is out of sounding order.`)
  })
}

/** A stored body's phrases, read through `readers`, in sounding order, or a refusal. */
export function parseKeptPhrases(
  record: Record<string, unknown>,
  readers: PhraseReaders,
): readonly ParsedKeptPhrase[] {
  const phrases = nonEmptyArray(record.phrases, 'Kept session body.phrases').map((phrase, index) =>
    parsePhrase(phrase, `Kept session body.phrases[${index}]`, readers),
  )
  assertSoundingOrder(phrases)
  return phrases
}

/**
 * Read a data version 2 body, v3.1's, back into its phrases, as the upgrade step to data
 * version 4 reads it: exactly v3.1's keys (no doodle, no clock), each phrase read as
 * `parseKeptSessionBodyV4` reads it but with v3.1's intent, its carry-in only from a phrase, and a
 * stored request holding a rhythm lock group or a steering block refused, as v3.1's reader refused
 * it. Returns a fresh deep-frozen list; throws a refusal for anything invalid, never repairing it.
 */
// @spec-link [[module_kept_session_jam_upgrade_step]]
// @spec-link [[rule_earlier_sessions_open_without_doodle]]
// @spec-link [[module_kept_session_codec]]
export function parseKeptSessionBodyV2(value: unknown): readonly ParsedKeptPhrase[] {
  const record = exactRecord(value, KEPT_SESSION_BODY_KEYS, 'Kept session body')
  return deepFreeze(parseKeptPhrases(record, PHRASE_V2))
}

/**
 * Read a data version 1 body back into its phrases, as the upgrade step to data version 2
 * reads it: the same reading as `parseKeptSessionBodyV2`, each phrase's intent in any of data
 * version 1's three shapes. Returns a fresh deep-frozen list; throws a refusal for anything
 * invalid, never repairing it.
 */
// @spec-link [[module_kept_session_upgrade_step]]
export function parseKeptSessionBodyV1(value: unknown): readonly ParsedKeptPhrase[] {
  const record = exactRecord(value, KEPT_SESSION_BODY_KEYS, 'Kept session body')
  return deepFreeze(parseKeptPhrases(record, PHRASE_V1))
}
