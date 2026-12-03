import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, mergeConfig } from 'vite'

import { moduleGraphPlugin } from './scripts/module-graph-plugin.mjs'
import { sharedViteConfig } from './vite.shared.ts'

// The shared base (vite.shared.ts) brings the `@` alias, the app version defines and the lexicon's
// words plugin, which reads docs/music/lexicon.md through src/lexicon/'s parser at build time and
// serves its shown entries as `virtual:lexicon-words`, emitted as the file lexicon-words-*.js; an
// empty or malformed lexicon fails the build.
export default mergeConfig(
  sharedViteConfig(),
  defineConfig({
    build: {
      // The lazy-loaded VexFlow engraver chunk (src/notation/vexflow-engraver-loader.ts) embeds the
      // Bravura/Academico fonts as data URIs and is ~726 kB minified; it is precached for offline use
      // but never part of the initial page load. Raise Vite's default 500 kB warning just above it so
      // that expected chunk stops being flagged as noise. Real per-chunk size budgets are still
      // enforced by scripts/verify-boundaries.mjs (npm run verify:boundaries).
      chunkSizeWarningLimit: 800,
    },
    plugins: [
      // Every component is `<script setup>`, none uses the Options API: turning it off drops Vue's
      // Options API code from the bundle (about 4.5 kB of the entry chunk).
      vue({ features: { optionsAPI: false } }),
      tailwindcss(),
      // Writes dist/.vite/module-graph.json (each JS chunk's modules and imports), which
      // scripts/verify-boundaries.mjs reads to keep Jam's code (src/jam/) out of the first load.
      moduleGraphPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'Infinite Flow',
          short_name: 'Infinite Flow',
          description: 'A browser-only workspace for musical phrase generation.',
          theme_color: '#f4f0e7',
          background_color: '#f4f0e7',
          display: 'standalone',
          icons: [
            {
              src: '/icons/app-icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        includeManifestIcons: false,
        workbox: {
          globPatterns: ['**/*.{html,js,css,woff2,png,svg,ico}'],
          runtimeCaching: [],
        },
      }),
    ],
  }),
)
