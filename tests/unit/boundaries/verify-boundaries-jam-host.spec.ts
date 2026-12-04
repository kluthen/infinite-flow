/**
 * Jam's host's first-load boundary of scripts/verify-boundaries.mjs, over small module graphs: the
 * modules of Jam's host outside src/jam/ load with Jam's code, never in the entry chunk or a chunk
 * it imports statically.
 */
import { describe, expect, test } from 'vitest'

import { firstLoadJamHostViolations } from '../../../scripts/verify-boundaries.mjs'

describe("verify-boundaries Jam's host's first-load boundary over the build's module graph", () => {
  /** An entry chunk that imports `shared` statically and `jam` dynamically. */
  function graphWith(shared: string[], jam: string[]) {
    return {
      chunks: [
        {
          fileName: 'assets/index-a1.js',
          isEntry: true,
          imports: ['assets/shared-b2.js'],
          dynamicImports: ['assets/jam-mode-c3.js'],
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
          fileName: 'assets/jam-mode-c3.js',
          isEntry: false,
          imports: [],
          dynamicImports: [],
          modules: jam,
        },
      ],
    }
  }

  // @test-link [[module_jam_host_seam]]
  test("the host's modules in a chunk loaded only with Jam's code are no violation", () => {
    const graph = graphWith(
      [
        'src/components/workspace/WorkspaceShell.vue',
        'src/workspace/use-jam-host-seam.ts',
        'src/workspace/review-jam-ports.ts',
        'src/workspace/jam-cue-ids.ts',
      ],
      [
        'src/jam/jam-mode.ts',
        'src/workspace/jam-host/use-jam-host.ts',
        'src/workspace/jam-host/use-kept-doodle-phrase.ts',
        'src/workspace/jam-host/jam-pregeneration.ts',
        'src/workspace/jam-host/workspace-review-jam-ports.ts',
        'src/workspace/jam-host/jam-session-cue.ts',
      ],
    )
    expect(firstLoadJamHostViolations(graph)).toEqual([])
  })

  // @test-link [[module_jam_host_seam]]
  // @test-link [[module_application_layer]]
  test('any module under src/workspace/jam-host/ in a chunk the entry imports statically is a violation', () => {
    const graph = graphWith(
      [
        'src/components/workspace/WorkspaceShell.vue',
        'src/workspace/use-jam-host-seam.ts',
        'src/workspace/jam-host/use-jam-bar.ts',
        'src/workspace/jam-host/workspace-review-jam-ports.ts',
        'src/workspace/jam-host/jam-host-new-part.ts',
      ],
      ['src/jam/jam-mode.ts', 'src/workspace/jam-host/use-jam-host.ts'],
    )
    expect(firstLoadJamHostViolations(graph)).toEqual([
      { chunk: 'assets/shared-b2.js', module: 'src/workspace/jam-host/use-jam-bar.ts' },
      {
        chunk: 'assets/shared-b2.js',
        module: 'src/workspace/jam-host/workspace-review-jam-ports.ts',
      },
      { chunk: 'assets/shared-b2.js', module: 'src/workspace/jam-host/jam-host-new-part.ts' },
    ])
  })
})
