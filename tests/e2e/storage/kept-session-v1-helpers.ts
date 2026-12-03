/**
 * Shared helpers for the browser checks of the kept-session upgrades (v3.1 chunk 9, v3.2 chunk
 * 22, v3.3 chunk 17), on the workspace harness (port 4175) over the browser's real IndexedDB: a
 * session (a Jazz session; from v3.2, a Jam session too) played and kept by this version, its
 * records read back and turned, in Node, into the shapes an
 * earlier version kept them in, and a held load seeded with copies of it through the harness's
 * seam for that version before the upgrading load runs. v3.1's shapes are data version 2: no Jam
 * mark, no doodle, no played-notes clock, and no rhythm lock group, steering block or carry-in
 * from no phrase in a phrase's request or intent. v3.0's are data version 1: v3.1's, with the
 * musical profile selection in the session-wide record and in each phrase's intent, no preset
 * label and no figure levels. v3.2's are data version 4: this version's, with no Seventh chords
 * level in a phrase's intent, and no seventh chord anywhere.
 */
import type { Page } from '@playwright/test'

import { WORKSPACE_HARNESS_URL } from '../release/harness-helpers'
import { choosePreset } from '../workspace/helpers'
import { sessionAt } from '../review/session-list-helpers'
import { keyedRecords } from '../review/review-tools-helpers'

/** The musical profile selection v3.0 kept with a session: Jazz, edited away from the preset. */
export const V30_SELECTION = { musicalProfile: 'Jazz', isCustom: true } as const

/** The preset label the upgrade gives `V30_SELECTION`. */
export const V30_PRESET_LABEL = 'Custom, based on Jazz'

/** A kept session's stored values, as raw records: its played notes only when stored. */
export interface StoredSession {
  readonly summary: Record<string, unknown>
  readonly body: Record<string, unknown>
  readonly playedNotes?: Record<string, unknown>
}

/** A stored intent, as a plain record. */
type StoredIntent = Record<string, unknown>

/** A stored phrase, as a plain record. */
type StoredPhrase = Record<string, unknown> & { intent: StoredIntent }

/** Select Jazz, then play a two-phrase session started at `startedAt`: the Review shows. */
export async function playJazzSession(page: Page, startedAt: number): Promise<void> {
  await choosePreset(page, 'Jazz')
  await sessionAt(page, startedAt)
}

/** The stored values of the kept session under `key`, read through the harness's seam. */
export async function storedSession(page: Page, key: string): Promise<StoredSession> {
  /** The record a store holds under `key`, if any. */
  const under = async (
    store: 'sessionSummaries' | 'sessionBodies' | 'playedNotes',
  ): Promise<Record<string, unknown> | undefined> =>
    (await keyedRecords(page, store)).find((record) => record.key === key)?.value as
      Record<string, unknown> | undefined
  const [summary, body, playedNotes] = await Promise.all([
    under('sessionSummaries'),
    under('sessionBodies'),
    under('playedNotes'),
  ])
  if (summary === undefined || body === undefined) throw new Error(`no kept session under ${key}`)
  return { summary, body, ...(playedNotes === undefined ? {} : { playedNotes }) }
}

/** The stored phrases of a stored body. */
export function storedPhrases(body: Record<string, unknown>): StoredPhrase[] {
  return body.phrases as StoredPhrase[]
}

/** The app version of the v3.1 tab the v3.1 records are written as. */
const V31_APP_VERSION = '3.1.0'

/**
 * A stored request or intent without the inputs v3.1 never held (v3.2's and v3.3's Seventh
 * chords level), as a fresh record.
 */
function withoutV32Inputs(stored: Record<string, unknown>): Record<string, unknown> {
  const { rhythmLock, steering, carryIn, chordFamilies, ...rest } = stored
  void rhythmLock
  void steering
  void chordFamilies
  const fromPhrase = typeof carryIn === 'object' && carryIn !== null && !('origin' in carryIn)
  return fromPhrase ? { ...rest, carryIn } : rest
}

/**
 * A stored session this version kept, as a fresh copy without what only v3.2 and later keep: no
 * Jam mark or declined suggestion in its session-wide record; no doodle, played-notes clock or
 * accompaniment (the parts on at its end, kept from v4.0 on) in its body; in each phrase's request and intent, no rhythm lock group, no steering block, no
 * Seventh chords level and no carry-in from no phrase (a carry-in from a phrase, v3.1's, stays);
 * its played notes as stored.
 * Its data versions are left as stored. Throws for a Jam session, which v3.1 never kept.
 */
function withoutV32Parts(stored: StoredSession): StoredSession {
  if (stored.summary.isJam !== false)
    throw new Error('only a session that is no Jam has a v3.1 shape')
  const { isJam, suggestionDeclined, ...summary } = structuredClone(stored.summary)
  void isJam
  void suggestionDeclined
  const { doodle, playedNotesClock, accompaniment, ...body } = structuredClone(stored.body)
  void doodle
  void playedNotesClock
  void accompaniment
  for (const phrase of storedPhrases(body)) {
    phrase.request = withoutV32Inputs(phrase.request as Record<string, unknown>)
    phrase.intent = withoutV32Inputs(phrase.intent)
  }
  return {
    summary,
    body,
    ...(stored.playedNotes === undefined ? {} : { playedNotes: stored.playedNotes }),
  }
}

/**
 * The stored values a session this version kept had when v3.1 kept them: its
 * session-wide record and body in v3.1's shapes at data version 2, written and recorded by v3.1
 * (`3.1.0`), every other field as stored; its played notes as stored (data version 1, unchanged
 * since v3.0). Throws for a Jam session.
 */
export function v31Session(stored: StoredSession): StoredSession {
  const { summary, body, playedNotes } = withoutV32Parts(stored)
  return {
    summary: {
      ...summary,
      dataVersion: 2,
      appVersion: V31_APP_VERSION,
      recordedByAppVersion: V31_APP_VERSION,
    },
    body: { ...body, dataVersion: 2, appVersion: V31_APP_VERSION },
    ...(playedNotes === undefined ? {} : { playedNotes }),
  }
}

/** A stored intent as v3.0 kept it: `V30_SELECTION` in place of its figure levels. */
function v30Intent(intent: StoredIntent): StoredIntent {
  const { figureLevels, ...rest } = intent
  void figureLevels
  return { ...rest, musicalProfile: { ...V30_SELECTION } }
}

/**
 * A stored session-wide record in v3.1's shape as v3.0 kept it: `V30_SELECTION` in place
 * of its preset label, at the same key position, at data version 1.
 */
function v30Summary(summary: Record<string, unknown>): Record<string, unknown> {
  const entries = Object.entries(structuredClone(summary)).map(
    ([key, value]): [string, unknown] => {
      if (key === 'presetLabel') return ['musicalProfile', { ...V30_SELECTION }]
      return key === 'dataVersion' ? [key, 1] : [key, value]
    },
  )
  return Object.fromEntries(entries)
}

/** A stored body in v3.1's shape as v3.0 kept it: each intent v3.0's, at data version 1. */
function v30Body(body: Record<string, unknown>): Record<string, unknown> {
  const copy = structuredClone(body)
  for (const phrase of storedPhrases(copy)) phrase.intent = v30Intent(phrase.intent)
  return { ...copy, dataVersion: 1 }
}

/**
 * The stored values a session this version kept had when v3.0 kept them: its
 * session-wide record and body at data version 1 in v3.0's shapes (v3.1's without its preset
 * label and figure levels), their app versions as stored, its played notes as stored. Throws for
 * a Jam session.
 */
export function v30Session(stored: StoredSession): StoredSession {
  const { summary, body, playedNotes } = withoutV32Parts(stored)
  return {
    summary: v30Summary(summary),
    body: v30Body(body),
    ...(playedNotes === undefined ? {} : { playedNotes }),
  }
}

/** Open the harness with its load held, at the desktop size, and wait for the hold. */
export async function gotoHeldLoad(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${WORKSPACE_HARNESS_URL}?storageLoad=held`)
  await page.waitForFunction(() => window.__workspaceHarnessHeldLoad !== undefined)
}

/**
 * While the load is held, seed `count` copies of the v3.0 session `template` through the
 * harness's v3.0 port (copy `i` started `i` minutes after the template, its session seed `i`).
 */
export function seedVersionOne(page: Page, template: StoredSession, count: number): Promise<void> {
  return page.evaluate(
    ([seeded, copies]) => {
      const held = window.__workspaceHarnessHeldLoad
      if (held === undefined) throw new Error('the load is not held')
      return held.seedVersionOneSessions(seeded, copies)
    },
    [template, count] as const,
  )
}

/**
 * While the load is held, seed `count` copies of the v3.1 session `template` through the
 * harness's v3.1 port, at data version 3 (copies keyed and started as `seedVersionOne`'s).
 */
export function seedVersionThree(
  page: Page,
  template: StoredSession,
  count: number,
): Promise<void> {
  return page.evaluate(
    ([seeded, copies]) => {
      const held = window.__workspaceHarnessHeldLoad
      if (held === undefined) throw new Error('the load is not held')
      return held.seedVersionThreeSessions(seeded, copies)
    },
    [template, count] as const,
  )
}

/** Release the held load. */
export async function releaseHeldLoad(page: Page): Promise<void> {
  await page.evaluate(() => {
    const held = window.__workspaceHarnessHeldLoad
    if (held === undefined) throw new Error('the load is not held')
    held.release()
  })
}

/** The app version of the v3.2 tab the v3.2 records are written as. */
const V32_APP_VERSION = '3.2.0'

/**
 * A stored intent as v3.2 kept it: the same fields in the same order without the Seventh
 * chords level. Throws for a level above Off, which v3.2 never kept.
 */
function v32Intent(intent: StoredIntent): StoredIntent {
  const { chordFamilies, ...rest } = intent
  const level = (chordFamilies as Record<string, unknown> | undefined)?.['seventh-chords']
  if (level !== undefined && level !== 'off') {
    throw new Error('v3.2 never kept a Seventh chords level above Off')
  }
  return rest
}

/**
 * The stored values a session this version kept had when v3.2 kept them: its session-wide
 * record as stored (data version 4 since v3.2), its body at data version 4, written by v3.2
 * (`3.2.0`), every field in the same order but the accompaniment (the parts on at its end, kept
 * from v4.0 on), which it does not hold, each phrase's intent without the Seventh chords level;
 * its played notes as stored. Throws for a body holding a seventh chord or a level above Off,
 * which no v3.2 body held; the harness's v3.2 seam checks the same.
 */
export function v32Session(stored: StoredSession): StoredSession {
  if (JSON.stringify(stored.body).includes('"seventh"')) {
    throw new Error('v3.2 never kept a seventh chord')
  }
  const { accompaniment, ...body } = structuredClone(stored.body)
  void accompaniment
  for (const phrase of storedPhrases(body)) phrase.intent = v32Intent(phrase.intent)
  const entries = Object.entries(body).map(([key, value]): [string, unknown] => {
    if (key === 'dataVersion') return [key, 4]
    return key === 'appVersion' ? [key, V32_APP_VERSION] : [key, value]
  })
  return {
    summary: structuredClone(stored.summary),
    body: Object.fromEntries(entries),
    ...(stored.playedNotes === undefined ? {} : { playedNotes: stored.playedNotes }),
  }
}

/**
 * While the load is held, seed `count` copies of the v3.2 session `template` through the
 * harness's v3.2 port, at data version 4 (copies keyed and started as `seedVersionOne`'s).
 */
export function seedVersionFour(page: Page, template: StoredSession, count: number): Promise<void> {
  return page.evaluate(
    ([seeded, copies]) => {
      const held = window.__workspaceHarnessHeldLoad
      if (held === undefined) throw new Error('the load is not held')
      return held.seedVersionFourSessions(seeded, copies)
    },
    [template, count] as const,
  )
}

/**
 * While the load is held, seed v3.2's settings (`values`, by record key) and player
 * presets through the harness's v3.2 port, as v3.2 wrote them.
 */
export async function seedVersionFourSettingsAndPresets(
  page: Page,
  values: Readonly<Record<string, unknown>>,
  presets: readonly WorkspaceHarnessPresetInput[],
): Promise<void> {
  await page.evaluate(
    async ([settings, players]) => {
      const held = window.__workspaceHarnessHeldLoad
      if (held === undefined) throw new Error('the load is not held')
      await held.seedVersionFourSettings(settings)
      await held.seedVersionFourPresets(players)
    },
    [values, presets] as const,
  )
}
