// @lint-ignore-atd app bootstrap: starts the engraver import and the saved-data read, mounts the Vue app with the saved data, and registers the asset-caching service worker once the first staff is drawn or the page is idle; no business rule

import { createApp } from 'vue'
import { registerSW } from 'virtual:pwa-register'

import App from './App.vue'
import { whenFirstStaffDrawn } from './notation/first-staff-drawn'
import { loadVexflowEngraver } from './notation/vexflow-engraver-loader'
import { browserPageIdle, scheduleServiceWorkerRegistration } from './service-worker-registration'
import { browserSavedDataLoad, loadSavedData } from './storage-bootstrap'
import './styles/index.css'

const engraverLoad = loadVexflowEngraver()
// A speculative warm-up: PhraseScore retries the memoized load and reports any real failure.
void engraverLoad.catch(() => {})

// The page shows only its background until the load ends; the workspace is then drawn once, with
// the loaded settings. A rejection is a defect, left unhandled.
void loadSavedData(browserSavedDataLoad()).then((savedData) => {
  createApp(App, { savedData }).mount('#app')
})

scheduleServiceWorkerRegistration({
  register: () => {
    registerSW({ immediate: true })
  },
  firstStaffDrawn: whenFirstStaffDrawn(),
  pageIdle: browserPageIdle(engraverLoad),
  startTimer: (callback, ms) => {
    setTimeout(callback, ms)
  },
})
