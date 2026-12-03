// @vitest-environment node
// @lint-ignore-atd test tooling: checks which Playwright lane runs which spec; no business rule
/**
 * The Playwright lanes of `playwright.config.ts`, read from `playwright test --list` against the
 * spec files on disk: the default lane (`e2e`) runs every spec under `tests/e2e` except the ones
 * named here for the accessibility, notation and measurement projects, so a new spec can never be
 * silently left out; the pregeneration lane runs exactly the default-lane specs that reach the
 * workspace harness.
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

/** The repository root, where Playwright runs. */
const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url))

/** The end-to-end folder, Playwright's `testDir`. */
const E2E_DIR = join(REPO_ROOT, 'tests/e2e')

/** Listing loads every spec file through Playwright's transform. */
const TIMEOUT_MS = 120_000

/** The accessibility lane, by name. */
const ACCESSIBILITY = [
  'accessibility-lexicon.spec.ts',
  'accessibility-mix.spec.ts',
  'accessibility.spec.ts',
]

/** The measurement specs, by name: run by their `measure:*` scripts only. */
const MEASURE = [
  'session/rolling-display-timing.spec.ts',
  'storage/kept-session-upgrade-timing.spec.ts',
  'storage/startup-read-timing.spec.ts',
  'workspace/engraving-main-thread.spec.ts',
  'workspace/generation-latency.spec.ts',
]

/** The module that defines the workspace harness's URL: reaching it means opening that harness. */
const HARNESS_URL_MODULE = resolve(E2E_DIR, 'release/harness-helpers.ts')

/** A Playwright JSON report suite, as far as the listing needs it. */
interface ListedSuite {
  readonly file: string
  readonly specs?: readonly { readonly tests: readonly { readonly projectName: string }[] }[]
  readonly suites?: readonly ListedSuite[]
}

/** Every spec file under `dir`, relative to the end-to-end folder, sorted. */
function specFilesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.spec.ts'))
    .map((name) => relative(E2E_DIR, join(dir, name)))
    .sort()
}

/** The project names of every test in `suite` and its nested suites. */
function projectsIn(suite: ListedSuite): string[] {
  const own = (suite.specs ?? []).flatMap((spec) => spec.tests.map((test) => test.projectName))
  return [...own, ...(suite.suites ?? []).flatMap(projectsIn)]
}

/** Each project's spec files, from one `playwright test --list` over every project. */
function listedLanes(): Map<string, string[]> {
  const run = spawnSync('npx', ['playwright', 'test', '--list', '--reporter=json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  expect(run.status, run.stderr).toBe(0)
  const report = JSON.parse(run.stdout) as { suites: ListedSuite[] }
  const lanes = new Map<string, string[]>()
  for (const suite of report.suites)
    for (const project of new Set(projectsIn(suite)))
      lanes.set(project, [...(lanes.get(project) ?? []), suite.file])
  for (const files of lanes.values()) files.sort()
  return lanes
}

/** The local modules `file` imports, resolved to existing `.ts` files. */
function localImports(file: string): string[] {
  const source = readFileSync(file, 'utf8')
  return [...source.matchAll(/from\s+'(\.[^']+)'/g)]
    .map((match) => resolve(dirname(file), match[1] ?? ''))
    .flatMap((target) => [target, `${target}.ts`].filter((path) => existsSync(path)))
    .filter((path) => path.endsWith('.ts'))
}

/** Whether `file` imports, directly or through local helpers, the workspace harness's URL. */
function reachesWorkspaceHarness(file: string, seen = new Set<string>()): boolean {
  if (file === HARNESS_URL_MODULE) return true
  if (seen.has(file)) return false
  seen.add(file)
  return localImports(file).some((target) => reachesWorkspaceHarness(target, seen))
}

describe('the Playwright lanes', () => {
  const all = specFilesUnder(E2E_DIR)
  const notation = specFilesUnder(join(E2E_DIR, 'notation'))
  const named = new Set([...ACCESSIBILITY, ...MEASURE, ...notation])

  it(
    'run every spec under tests/e2e in its lane, the default lane all but the ones named',
    () => {
      const lanes = listedLanes()
      expect(lanes.get('e2e')).toEqual(all.filter((file) => !named.has(file)))
      expect(lanes.get('a11y')).toEqual(ACCESSIBILITY)
      expect(lanes.get('notation')).toEqual(notation)
      expect(lanes.get('measure')).toEqual(MEASURE)
      const pregeneration = (lanes.get('e2e') ?? []).filter((file) =>
        reachesWorkspaceHarness(join(E2E_DIR, file)),
      )
      expect(lanes.get('pregeneration')).toEqual(pregeneration)
    },
    TIMEOUT_MS,
  )
})
