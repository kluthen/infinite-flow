import vue from '@vitejs/plugin-vue'
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'

import { sharedViteConfig } from './vite.shared.ts'

/**
 * The project's one Vitest config, on the shared Vite base (vite.shared.ts: the `@` alias, the app
 * version defines, the lexicon's words plugin). Each suite is a project, always run by name
 * (`vitest run --project <name>`, as the npm scripts do; see docs/testing.md): a bare `vitest run`
 * runs every project, the hour-long sweeps included.
 *
 * - `unit` and `unit-dom`: `tests/unit/**`, run together by `npm run test:unit` (`--project
 *   'unit*'`) and `npm run quality`. `unit` runs in `node`; `unit-dom` runs the folders of
 *   UNIT_DOM_FOLDERS in `jsdom`. A spec elsewhere that needs the DOM opens with
 *   `// @vitest-environment jsdom`, one under those folders that does not with
 *   `// @vitest-environment node`: creating a jsdom per file was a third of the unit time.
 * - `perf`: the Step 9 latency harness (`tests/perf/**`, `npm run measure:latency`), with long
 *   timeouts since one run walks the full 324-setting rhythm control catalog including its
 *   worst-case grammar expansion.
 * - `sweep`: the full look-ahead deadline sweep (`tests/sweep/**` specs, `npm run test:sweep`),
 *   one file at a time so the attempts it times do not compete for the machine, with long timeouts
 *   since one run plays every supported rhythm setting with each seed at three tempos with the real
 *   generator. Its result depends on the machine: run it on an idle one.
 * - `my-instrument-sweep`: measurement M3, the my-instrument range sweep
 *   (`tests/sweep-my-instrument/**`, `npm run sweep:my-instrument`), one file at a time, with a
 *   long timeout since one run generates every supported rhythm setting with two seeds for each
 *   swept range.
 * - `measure-sweep`: the measurement sweeps of `tests/sweep/` (the `*.measure.ts` harnesses and the
 *   censuses' own tests; `npm run measure:figures`, `measure:cost`, `measure:jam`, `measure:lock`,
 *   `measure:sevenths`, `measure:arranger`), one file at a time so a measurement never competes
 *   with another for the machine. The `sweep` project never runs the harnesses: they are not
 *   `*.spec.ts` files.
 *
 * Every other project is manual only, never part of `npm run quality` or `npm run test:unit`.
 * Their npm scripts pass `--reporter=default` (Vitest sets reporters for the whole run, not per
 * project) so the lines a sweep prints (`SWEEP-SKIPS`, `FIGURE-CENSUS`, `COST-GUARD`,
 * `SEVENTH-CENSUS`, the M3 table) reach its log whoever runs it: an AI agent's environment
 * otherwise picks a reporter that hides the console output of passing tests.
 */
/**
 * The unit-test folders (and the one file) whose specs mount Vue components or reach the browser
 * through the application layer, run in `jsdom`.
 */
const UNIT_DOM_FOLDERS = [
  'tests/unit/components/**/*.spec.ts',
  'tests/unit/workspace/**/*.spec.ts',
  'tests/unit/App.spec.ts',
]

export default mergeConfig(
  sharedViteConfig(),
  defineConfig({
    plugins: [vue()],
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'node',
            include: ['tests/unit/**/*.spec.ts'],
            exclude: [...configDefaults.exclude, ...UNIT_DOM_FOLDERS],
          },
        },
        {
          extends: true,
          test: {
            name: 'unit-dom',
            environment: 'jsdom',
            include: UNIT_DOM_FOLDERS,
          },
        },
        {
          extends: true,
          test: {
            name: 'perf',
            environment: 'node',
            include: ['tests/perf/**/*.perf.ts'],
            testTimeout: 60_000,
            hookTimeout: 60_000,
          },
        },
        {
          extends: true,
          test: {
            name: 'sweep',
            environment: 'node',
            include: ['tests/sweep/**/*.spec.ts'],
            fileParallelism: false,
            testTimeout: 1_800_000,
          },
        },
        {
          extends: true,
          test: {
            name: 'my-instrument-sweep',
            environment: 'node',
            include: ['tests/sweep-my-instrument/**/*.spec.ts'],
            fileParallelism: false,
            testTimeout: 1_800_000,
          },
        },
        {
          extends: true,
          test: {
            name: 'measure-sweep',
            environment: 'node',
            include: [
              'tests/sweep/**/*.measure.ts',
              'tests/sweep/figure-census.spec.ts',
              'tests/sweep/seventh-census.spec.ts',
              'tests/sweep/lock-census.spec.ts',
            ],
            fileParallelism: false,
            testTimeout: 7_200_000,
          },
        },
      ],
    },
  }),
)
