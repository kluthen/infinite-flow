/**
 * The upgrade steps' first-load boundary of scripts/verify-boundaries.mjs, over small module
 * graphs: the production migration steps load only when an upgrade is due, never in the entry
 * chunk or a chunk it imports statically.
 */
import { describe, expect, test } from 'vitest'

import { firstLoadUpgradeStepViolations } from '../../../scripts/verify-boundaries.mjs'

describe("verify-boundaries upgrade steps' first-load boundary over the build's module graph", () => {
  /** An entry chunk that imports `shared` statically and `steps` dynamically. */
  function graphWith(shared: string[], steps: string[]) {
    return {
      chunks: [
        {
          fileName: 'assets/index-a1.js',
          isEntry: true,
          imports: ['assets/shared-b2.js'],
          dynamicImports: ['assets/production-migrations-c3.js'],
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
          fileName: 'assets/production-migrations-c3.js',
          isEntry: false,
          imports: [],
          dynamicImports: [],
          modules: steps,
        },
      ],
    }
  }

  // @test-link [[module_database_upgrade_step_loading]]
  test('the steps in a chunk loaded only on demand are no violation', () => {
    const graph = graphWith(
      ['src/storage/database.ts', 'src/storage/storage-port.ts'],
      [
        'src/storage/migrations/production-migrations.ts',
        'src/storage/migrations/kept-sessions-v2.ts',
        'src/storage/migrations/settings-v3.ts',
        'src/storage/migrations/kept-sessions-v4.ts',
        'src/storage/migrations/presets-and-kept-sessions-v5.ts',
      ],
    )
    expect(firstLoadUpgradeStepViolations(graph)).toEqual([])
  })

  // @test-link [[module_database_upgrade_step_loading]]
  test('a step in a chunk the entry imports statically is a violation', () => {
    const graph = graphWith(
      ['src/storage/database.ts', 'src/storage/migrations/kept-sessions-v4.ts'],
      ['src/storage/migrations/production-migrations.ts'],
    )
    expect(firstLoadUpgradeStepViolations(graph)).toEqual([
      { chunk: 'assets/shared-b2.js', module: 'src/storage/migrations/kept-sessions-v4.ts' },
    ])
  })
})
