// @vitest-environment node
/**
 * The writing rule on the real lexicon's shown text: no decision, question or issue ID and no
 * source-file path in what the player reads (every field of every entry outside the Internal
 * group), with the patterns checked on made-up text so the rule neither misses a reference nor
 * flags an ordinary word.
 */
import { describe, expect, it } from 'vitest'

import { parseLexicon, shownEntries } from '@/lexicon'

import { realLexiconText } from './lexicon-test-text'

/** A decision (D), question (O) or source (S) ID, an issue ID, or the words "spec decision". */
const internalId = /\b(?:[DOS]\d{2,4}|ISS-\d+)\b|[Ss]pec decision/u

/**
 * A source-file path: a path under one of the repository's top-level directories (`src/`, `docs/`,
 * `specs/`, `tests/`, `scripts/`, `ui_ux/`, `public/`, `deploy/`), or a file name with a code or
 * document extension (`audio-ports.ts`, `lexicon.md`, `Staff.vue`).
 */
const sourcePath =
  /(?:^|[\s(`'"])(?:\.{0,2}\/)?(?:src|docs|specs|tests|scripts|ui_ux|public|deploy)\/|\b[\w-]+(?:\.[\w-]+)*\.(?:ts|vue|md|json|js|mjs|cjs|css|html|ya?ml|sh)\b/u

/** The text of one shown entry the player can read, each field on its own line. */
function shownText(entry: ReturnType<typeof shownEntries>[number]): string {
  return [entry.word, ...entry.otherNames, entry.popup, entry.definition, entry.appMeaning ?? '']
    .filter((field) => field !== '')
    .join('\n')
}

describe('the patterns of internal references', () => {
  it.each([
    'as spec decision D214 settles',
    'see O324',
    'research source S82',
    'filed as ISS-12',
    'Spec decision',
  ])('find an internal ID in %j', (text) => {
    expect(internalId.test(text)).toBe(true)
  })

  it.each([
    '(docs/music/styles/art-music.md)',
    'defined in src/audio/audio-ports.ts',
    'see `specs/decisions.md`',
    'scripts/replay-phrase.mjs',
    'the component SessionCueRow.vue',
  ])('find a source-file path in %j', (text) => {
    expect(sourcePath.test(text)).toBe(true)
  })

  it.each([
    'A D7 chord and a C major scale',
    'Dorian mode, 3/4 time, 6/8 and 12/8',
    'S/he plays the docs of a song',
    'Press Done. The session ends.',
    'Up to 200 notes, or 1000 Hz',
  ])('flag nothing in the ordinary text %j', (text) => {
    expect(internalId.test(text)).toBe(false)
    expect(sourcePath.test(text)).toBe(false)
  })
})

describe('the real lexicon shown text', () => {
  const shown = shownEntries(parseLexicon(realLexiconText(), 'docs/music/lexicon.md'))

  // @test-link [[module_lexicon_single_source]]
  it('names no decision, question or issue ID in any shown entry', () => {
    expect(shown.length).toBeGreaterThan(0)
    const offending = shown
      .filter((entry) => internalId.test(shownText(entry)))
      .map((entry) => entry.id)
    expect(offending).toEqual([])
  })

  // @test-link [[module_lexicon_single_source]]
  it('names no source-file path in any shown entry', () => {
    const offending = shown
      .filter((entry) => sourcePath.test(shownText(entry)))
      .map((entry) => entry.id)
    expect(offending).toEqual([])
  })
})
