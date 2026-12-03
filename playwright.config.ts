import { defineConfig, devices } from '@playwright/test'

/** The workspace harness, as every spec opens it (`WORKSPACE_HARNESS_URL`). */
const WORKSPACE_HARNESS_PORT = 4175

/** The same harness build served with pre-generation on by default, for the pregeneration lane. */
export const PREGENERATION_HARNESS_PORT = 4176

/** The accessibility lane's specs, which the default lane leaves out. */
export const ACCESSIBILITY_SPECS = [
  'accessibility.spec.ts',
  'accessibility-lexicon.spec.ts',
  'accessibility-mix.spec.ts',
]

/** The measurement specs: run only by their `measure:*` scripts, never by a lane of `quality`. */
export const MEASURE_SPECS = [
  'workspace/generation-latency.spec.ts',
  'workspace/engraving-main-thread.spec.ts',
  'session/rolling-display-timing.spec.ts',
  'storage/startup-read-timing.spec.ts',
  'storage/kept-session-upgrade-timing.spec.ts',
]

/** The notation lane's folder, which the default lane leaves out. */
export const NOTATION_SPECS = 'notation/**/*.spec.ts'

/**
 * The default-lane specs that never open the workspace harness (production preview, routed pages
 * or a dead URL only): the pregeneration lane skips them, since its flag changes only that
 * harness.
 */
export const HARNESS_FREE_SPECS = [
  'startup.spec.ts',
  'harness-open.spec.ts',
  'release/offline-and-fonts.spec.ts',
  'release/optional-scope-absence.spec.ts',
  'workspace/focus-visibility.spec.ts',
  'workspace/generate-flow.spec.ts',
  'workspace/lexicon-page.spec.ts',
  'workspace/portrait-notice.spec.ts',
  'workspace/reduced-motion.spec.ts',
  'workspace/target-size.spec.ts',
  'workspace/unsupported-rhythm.spec.ts',
  'workspace/viewports.spec.ts',
]

const DEFAULT_LANE_IGNORE = [...ACCESSIBILITY_SPECS, ...MEASURE_SPECS, NOTATION_SPECS]

const chromium = devices['Desktop Chrome']

/**
 * A webServer for a harness built beforehand (`npm run build:harnesses`): preview only. Vite's
 * preview lock refuses a second preview with the same root, config and mode, so a second preview
 * of one harness takes its own `mode`.
 */
function harnessPreview(
  config: string,
  port: number,
  { env = {}, mode }: { env?: Record<string, string>; mode?: string } = {},
) {
  const modeOption = mode ? ` --mode ${mode}` : ''
  return {
    command: `npx vite preview --config ${config} --host 127.0.0.1 --port ${port} --strictPort${modeOption}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    env,
  }
}

export default defineConfig({
  testDir: './tests/e2e',
  // The notation baselines keep the name of the one Chromium project they were taken with, whatever
  // the lane's project is called.
  snapshotPathTemplate:
    '{testDir}/{testFileDir}/{testFileName}-snapshots/{arg}-chromium{-snapshotSuffix}{ext}',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // One retry; the list reporter's summary names every test that passed only on it ("flaky").
  retries: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'e2e', testIgnore: DEFAULT_LANE_IGNORE, use: chromium },
    {
      name: 'pregeneration',
      testIgnore: [...DEFAULT_LANE_IGNORE, ...HARNESS_FREE_SPECS],
      use: {
        ...chromium,
        // The specs keep opening port 4175; this lane's browser reaches the flagged server instead.
        launchOptions: {
          args: [
            `--host-resolver-rules=MAP 127.0.0.1:${WORKSPACE_HARNESS_PORT} 127.0.0.1:${PREGENERATION_HARNESS_PORT}`,
          ],
        },
      },
    },
    { name: 'a11y', testMatch: ACCESSIBILITY_SPECS, use: chromium },
    { name: 'notation', testMatch: NOTATION_SPECS, use: chromium },
    { name: 'measure', testMatch: MEASURE_SPECS, use: chromium },
  ],
  webServer: [
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
    },
    harnessPreview('vite.notation-harness.config.ts', 4174),
    harnessPreview('vite.workspace-harness.config.ts', WORKSPACE_HARNESS_PORT),
    harnessPreview('vite.workspace-harness.config.ts', PREGENERATION_HARNESS_PORT, {
      env: { HARNESS_PREGENERATION: 'on' },
      mode: 'pregeneration',
    }),
  ],
})
