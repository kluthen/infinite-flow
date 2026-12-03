/**
 * The base every Vite and Vitest config of the project builds on, merged under its own settings
 * with Vite's `mergeConfig`: the `@` alias to `src/`, the `__APP_VERSION__`/`__APP_COMMIT__`
 * defines (scripts/app-version-define.mjs) and, unless turned off, the lexicon's words plugin
 * (scripts/lexicon-words-plugin.ts). The alias is an array so that a config's own, more specific
 * entries (the workspace harness's seams) come first in the merged list and win over `@`.
 */
import { fileURLToPath, URL } from 'node:url'

import type { UserConfig } from 'vite'

import { appVersionDefine } from './scripts/app-version-define.mjs'
import { lexiconWordsPlugin } from './scripts/lexicon-words-plugin.ts'

/**
 * @param options.lexiconWords whether to register the lexicon's words plugin; on by default. Off
 *   for the notation harness: the plugin emits its file in every build, imported or not.
 */
export function sharedViteConfig(options: { lexiconWords?: boolean } = {}): UserConfig {
  const { lexiconWords = true } = options
  return {
    define: appVersionDefine(),
    plugins: lexiconWords ? [lexiconWordsPlugin()] : [],
    resolve: {
      alias: [{ find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) }],
    },
  }
}
