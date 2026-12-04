// @vitest-environment node
/**
 * The import-direction rule and the neutral module's rule of scripts/verify-boundaries.mjs: no file
 * under src/storage/, src/jam/, src/audio/, src/midi/ or src/notation/ imports from
 * src/components/ (a Jam view only its shared pieces outside src/components/workspace/), and
 * src/shared/ imports nothing under src/components/, src/workspace/ or src/jam/ by value. Probed
 * per file, over a throwaway tree laid out like src/ made in the system temp directory, and over
 * the real src/.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import {
  directionImportViolations,
  scanDirectionBoundary,
  scanSharedBoundary,
  sharedImportViolations,
} from '../../../scripts/verify-boundaries.mjs'

const applicationSourceRoot = fileURLToPath(new URL('../../../src/', import.meta.url))

/** The import-direction label of an import that resolves to `target` (relative to `src/`). */
function underComponents(target: string): string {
  return `import direction: resolves to ${target} under components/`
}

/** The label of a Jam view's import that resolves to `target` under components/workspace/. */
function jamViewIntoWorkspace(target: string): string {
  return `import direction: a Jam view imports ${target} from components/workspace/`
}

/** The neutral module's label of a value import that resolves to `target`. */
function sharedValueImport(target: string): string {
  return `neutral module: value import of ${target}`
}

/** Every kind of import of src/components/ the check sees, one per line. */
const everyImportKind = [
  "import { useReviewArea } from '@/components/workspace/use-review-area'",
  "import type { ReviewScope } from '../components/review/review-scope'",
  "export { segment } from '@/components/controls/segmented'",
  "export const load = () => import('@/components/lexicon/LexiconPage.vue')",
  "export type Staff = import('@/components/notation/session-staff').SessionStaff",
  "export const url = new URL('../components/notation/glyphs.ts', import.meta.url)",
].join('\n')

describe('verify-boundaries import direction, per file', () => {
  // @test-link [[module_application_layer]]
  test('a storage file importing from components/ fails, by value and for types only, with its line and specifier', () => {
    expect(directionImportViolations('storage/probe.ts', everyImportKind)).toEqual([
      {
        line: 1,
        specifier: '@/components/workspace/use-review-area',
        boundary: underComponents('components/workspace/use-review-area'),
      },
      {
        line: 2,
        specifier: '../components/review/review-scope',
        boundary: underComponents('components/review/review-scope'),
      },
      {
        line: 3,
        specifier: '@/components/controls/segmented',
        boundary: underComponents('components/controls/segmented'),
      },
      {
        line: 4,
        specifier: '@/components/lexicon/LexiconPage.vue',
        boundary: underComponents('components/lexicon/LexiconPage.vue'),
      },
      {
        line: 5,
        specifier: '@/components/notation/session-staff',
        boundary: underComponents('components/notation/session-staff'),
      },
      {
        line: 6,
        specifier: '../components/notation/glyphs.ts',
        boundary: underComponents('components/notation/glyphs.ts'),
      },
    ])
  })

  // @test-link [[module_application_layer]]
  test.each(['jam', 'audio', 'midi', 'notation'])(
    'a .ts file under %s/ importing from components/ fails, by value and for types only',
    (directory) => {
      const probe = [
        "import { optionsFor } from '@/components/controls/control-labels'",
        "import type { ReviewScope } from '@/components/review/review-scope'",
      ].join('\n')
      expect(directionImportViolations(`${directory}/probe.ts`, probe)).toEqual([
        {
          line: 1,
          specifier: '@/components/controls/control-labels',
          boundary: underComponents('components/controls/control-labels'),
        },
        {
          line: 2,
          specifier: '@/components/review/review-scope',
          boundary: underComponents('components/review/review-scope'),
        },
      ])
    },
  )

  // @test-link [[module_application_layer]]
  test('imports outside components/, packages and the neutral module pass, and comments and strings never count', () => {
    const probe = [
      "import { ref } from 'vue'",
      "import type { GeneratedNotesFormat } from '@/shared/review-types'",
      "import { measureSeconds } from '../session/session-timing'",
      "import { jamCueIds } from '@/workspace/jam-cue-ids'",
      "// import { x } from '@/components/workspace/use-review-area'",
      "export const path = '@/components/workspace/use-review-area'",
    ].join('\n')
    expect(directionImportViolations('storage/probe.ts', probe)).toEqual([])
  })

  // @test-link [[module_application_layer]]
  test('a Jam view importing from components/workspace/ fails, with its line in the .vue file', () => {
    const view = [
      '<template>',
      '  <div />',
      '</template>',
      '',
      '<script setup lang="ts">',
      "import SegmentedControl from '@/components/controls/SegmentedControl.vue'",
      "import { useReviewArea } from '@/components/workspace/use-review-area'",
      '</script>',
    ].join('\n')
    expect(directionImportViolations('jam/JamProbe.vue', view)).toEqual([
      {
        line: 7,
        specifier: '@/components/workspace/use-review-area',
        boundary: jamViewIntoWorkspace('components/workspace/use-review-area'),
      },
    ])
  })

  // @test-link [[module_application_layer]]
  test('a Jam view importing a shared piece from components/controls/ passes, in either script block', () => {
    const view = [
      '<script lang="ts">',
      "export type { SegmentedControlOption } from '@/components/controls/segmented-control-option'",
      '</script>',
      '<script setup lang="ts">',
      "import SegmentedControl from '@/components/controls/SegmentedControl.vue'",
      '</script>',
      '<template><p>import x from "@/components/workspace/use-review-area"</p></template>',
    ].join('\n')
    expect(directionImportViolations('jam/review/JamProbe.vue', view)).toEqual([])
  })

  // @test-link [[module_application_layer]]
  test('a .vue file under storage/ or notation/ gets no Jam-view exception', () => {
    const view = [
      '<script setup lang="ts">',
      "import SegmentedControl from '@/components/controls/SegmentedControl.vue'",
      '</script>',
    ].join('\n')
    expect(directionImportViolations('notation/NotationProbe.vue', view)).toEqual([
      {
        line: 2,
        specifier: '@/components/controls/SegmentedControl.vue',
        boundary: underComponents('components/controls/SegmentedControl.vue'),
      },
    ])
  })
})

describe('verify-boundaries neutral module, per file', () => {
  // @test-link [[module_application_layer]]
  test('a value import of workspace/, components/ or jam/ fails, a dynamic import() included', () => {
    const probe = [
      "import { jamCueIds } from '@/workspace/jam-cue-ids'",
      "export { segment } from '../components/controls/segmented'",
      "export const load = () => import('@/jam/jam-mode')",
    ].join('\n')
    expect(sharedImportViolations('shared/probe.ts', probe)).toEqual([
      {
        line: 1,
        specifier: '@/workspace/jam-cue-ids',
        boundary: sharedValueImport('workspace/jam-cue-ids'),
      },
      {
        line: 2,
        specifier: '../components/controls/segmented',
        boundary: sharedValueImport('components/controls/segmented'),
      },
      { line: 3, specifier: '@/jam/jam-mode', boundary: sharedValueImport('jam/jam-mode') },
    ])
  })

  // @test-link [[module_application_layer]]
  test('type-only imports of workspace/, components/ and jam/ pass', () => {
    const probe = [
      "import type { ReviewedJamPart } from '@/workspace/session/session-jam-part'",
      "export type { KeptSessionsSeam } from '@/components/workspace/workspace-kept-sessions-seam'",
      "export type JamModeModule = typeof import('@/jam/jam-mode')",
      "import { deepFreeze } from '@/domain/events/deep-freeze'",
    ].join('\n')
    expect(sharedImportViolations('shared/probe.ts', probe)).toEqual([])
  })

  // @test-link [[module_application_layer]]
  test('an import whose every binding is marked type still loads its module, and fails', () => {
    const probe = "import { type ReviewedJamPart } from '@/workspace/session/session-jam-part'"
    expect(sharedImportViolations('shared/probe.ts', probe)).toEqual([
      {
        line: 1,
        specifier: '@/workspace/session/session-jam-part',
        boundary: sharedValueImport('workspace/session/session-jam-part'),
      },
    ])
  })
})

describe('verify-boundaries import direction and neutral module over a tree and the real src/', () => {
  let root: string

  /** The files of the throwaway tree, by path relative to its src/. */
  const tree: Record<string, string> = {
    'storage/records/value-import.ts':
      "import { useReviewArea } from '@/components/workspace/use-review-area'\n",
    'storage/records/type-import.ts':
      "import type { ReviewScope } from '../../components/review/review-scope'\n",
    'audio/mixer.ts': "export { segment } from '@/components/controls/segmented'\n",
    'midi/connection.ts': "export const load = () => import('@/components/controls/panel')\n",
    'notation/staff.ts':
      "export type Staff = import('@/components/notation/session-staff').SessionStaff\n",
    'jam/jam-host.ts': "import { useJamHost } from '@/components/workspace/use-jam-host'\n",
    'jam/JamWorkspaceView.vue':
      '<script setup lang="ts">\nimport { useJamBar } from \'@/components/workspace/use-jam-bar\'\n</script>\n',
    'jam/JamControlsView.vue':
      '<template><div /></template>\n<script setup lang="ts">\nimport SegmentedControl from \'@/components/controls/SegmentedControl.vue\'\n</script>\n',
    'shared/value-import.ts': "import { jamCueIds } from '@/workspace/jam-cue-ids'\n",
    'shared/type-import.ts':
      "import type { ReviewedJamPart } from '@/workspace/session/session-jam-part'\n",
    'components/workspace/use-review-area.ts':
      "import { optionsFor } from '@/components/controls/control-labels'\n",
    'workspace/session/controller.ts':
      "import { useReviewArea } from '@/components/workspace/use-review-area'\n",
  }

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'verify-boundaries-'))
    for (const [file, contents] of Object.entries(tree)) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), contents)
    }
  })

  afterAll(async () => {
    await rm(root, { recursive: true, force: true })
  })

  // @test-link [[module_application_layer]]
  test('the direction scan reads the .ts and .vue files of the five lower parts only, and fails each import of components/ but the Jam view one', async () => {
    const scan = await scanDirectionBoundary(root)
    expect(scan.files).toEqual([
      'audio/mixer.ts',
      'jam/JamControlsView.vue',
      'jam/JamWorkspaceView.vue',
      'jam/jam-host.ts',
      'midi/connection.ts',
      'notation/staff.ts',
      'storage/records/type-import.ts',
      'storage/records/value-import.ts',
    ])
    expect(scan.violations.map(({ file, line }) => `${file}:${line}`)).toEqual([
      'audio/mixer.ts:1',
      'jam/JamWorkspaceView.vue:2',
      'jam/jam-host.ts:1',
      'midi/connection.ts:1',
      'notation/staff.ts:1',
      'storage/records/type-import.ts:1',
      'storage/records/value-import.ts:1',
    ])
  })

  // @test-link [[module_application_layer]]
  test('the neutral module scan fails the value import and passes the type-only one', async () => {
    const scan = await scanSharedBoundary(root)
    expect(scan.files).toEqual(['shared/type-import.ts', 'shared/value-import.ts'])
    expect(scan.violations).toEqual([
      {
        file: 'shared/value-import.ts',
        line: 1,
        specifier: '@/workspace/jam-cue-ids',
        boundary: sharedValueImport('workspace/jam-cue-ids'),
      },
    ])
  })

  // @test-link [[module_application_layer]]
  test('the real src/ has no import-direction or neutral-module violation', async () => {
    const direction = await scanDirectionBoundary(applicationSourceRoot)
    expect(direction.files.length).toBeGreaterThan(0)
    expect(direction.files.some((file) => file.endsWith('.vue'))).toBe(true)
    expect(direction.violations).toEqual([])
    const shared = await scanSharedBoundary(applicationSourceRoot)
    expect(shared.files).toContain('shared/review-types.ts')
    expect(shared.violations).toEqual([])
  })
})
