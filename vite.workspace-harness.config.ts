/**
 * Test-only build config for the workspace-session e2e harness page: mounts the real production
 * App/WorkspaceShell tree with the real worker-backed generation client and real VexFlow notation,
 * wrapped in deterministic/gated/failure-injecting seams (see tests/e2e/workspace-harness/main.ts)
 * -- never a test branch in src/ itself. No PWA plugin and no service worker: offline/precache
 * behavior is covered separately against the production preview build on port 4173.
 */
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

import { appVersionDefine } from './scripts/app-version-define.mjs'
import { lexiconWordsPlugin } from './scripts/lexicon-words-plugin.ts'

/** The built page's root tag, and the same tag with pre-generation on by default. */
const HTML_TAG = '<html lang="en">'
const PREGENERATION_HTML_TAG = '<html lang="en" data-harness-pregeneration="on">'

/**
 * One build, two pages: the build emits `pregeneration.html`, the built `index.html` with the
 * harness's pre-generation default on, and a preview started with `HARNESS_PREGENERATION=on`
 * serves it for `/` (the pregeneration lane's port), so that lane needs no build of its own.
 */
function pregenerationPage(): Plugin {
  return {
    name: 'workspace-harness-pregeneration-page',
    // After Vite's own HTML plugin, which emits the built index.html.
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset' || !String(index.source).includes(HTML_TAG))
        throw new Error(`workspace harness: index.html must open with ${HTML_TAG}`)
      this.emitFile({
        type: 'asset',
        fileName: 'pregeneration.html',
        source: String(index.source).replace(HTML_TAG, PREGENERATION_HTML_TAG),
      })
    },
    configurePreviewServer(server) {
      if (process.env.HARNESS_PREGENERATION !== 'on') return
      server.middlewares.use((request, _response, next) => {
        const url = new URL(request.url ?? '/', 'http://harness')
        if (url.pathname === '/' || url.pathname === '/index.html')
          request.url = `/pregeneration.html${url.search}`
        next()
      })
    },
  }
}

export default defineConfig({
  define: appVersionDefine(),
  root: 'tests/e2e/workspace-harness',
  plugins: [vue(), tailwindcss(), lexiconWordsPlugin(), pregenerationPage()],
  resolve: {
    alias: {
      // The harness-only substitute for the lazy engraver loader: same public shape, but can arm
      // one forced NotationError from the resolved module's engraveWrittenPhrase (see
      // vexflow-engraver-loader-seam.ts) so `failNextNotation()` exercises PhraseScore's real
      // redraw/retry path end to end. Listed before the general `@` alias below so this more
      // specific entry wins.
      '@/notation/vexflow-engraver-loader': fileURLToPath(
        new URL('./tests/e2e/workspace-harness/vexflow-engraver-loader-seam.ts', import.meta.url),
      ),
      // The harness-only substitute for the Review's lazy export loader: the real load, with the
      // loaded module's file builder counted and able to fail once when armed (see
      // export-loader-seam.ts), so `failNextExport()` shows the Review's real export error.
      '@/export/load-generated-notes-export': fileURLToPath(
        new URL('./tests/e2e/workspace-harness/export-loader-seam.ts', import.meta.url),
      ),
      // The harness-only substitute for the workspace's session runner module: the real runner,
      // the latest one kept so `session.changeSettings()` can send it an automatic settings change
      // (see session-runner-seam.ts), which no part of the app sends yet.
      '@/components/workspace/workspace-session-runner': fileURLToPath(
        new URL('./tests/e2e/workspace-harness/session-runner-seam.ts', import.meta.url),
      ),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: '../../../dist-workspace-harness',
    emptyOutDir: true,
  },
})
