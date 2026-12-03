// @lint-ignore-atd build tooling run by `npm run verify:boundaries`: it checks the arranger stays out of the first load; no business rule
/**
 * The arranger's first-load boundary of scripts/verify-boundaries.mjs, over small module graphs:
 * the accompaniment arranger loads with the session controller, on demand, never in the entry
 * chunk or a chunk it imports statically.
 */
import { describe, expect, test } from 'vitest'

import { firstLoadArrangerViolations } from '../../../scripts/verify-boundaries.mjs'

describe("verify-boundaries arranger's first-load boundary over the build's module graph", () => {
  /** An entry chunk that imports `shared` statically and `session` dynamically. */
  function graphWith(shared: string[], session: string[]) {
    return {
      chunks: [
        {
          fileName: 'assets/index-a1.js',
          isEntry: true,
          imports: ['assets/shared-b2.js'],
          dynamicImports: ['assets/session-c3.js'],
          modules: ['src/main.ts'],
        },
        {
          fileName: 'assets/shared-b2.js',
          isEntry: false,
          imports: [],
          dynamicImports: [],
          modules: shared,
        },
        {
          fileName: 'assets/session-c3.js',
          isEntry: false,
          imports: [],
          dynamicImports: [],
          modules: session,
        },
      ],
    }
  }

  test('the arranger in a chunk loaded only on demand is no violation', () => {
    const graph = graphWith(
      ['src/domain/backing/arranger-version.ts'],
      ['src/domain/backing/accompaniment-arranger.ts', 'src/session/phrase-parts.ts'],
    )
    expect(firstLoadArrangerViolations(graph)).toEqual([])
  })

  test('the arranger in a chunk the entry imports statically is a violation', () => {
    const graph = graphWith(['src/domain/backing/accompaniment-arranger.ts'], [])
    expect(firstLoadArrangerViolations(graph)).toEqual([
      { chunk: 'assets/shared-b2.js', module: 'src/domain/backing/accompaniment-arranger.ts' },
    ])
  })
})
