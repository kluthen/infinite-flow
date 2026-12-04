/**
 * The production migration steps, from data version 1 up to the code's. The database imports
 * this module on demand, only when a stored database is older than the code's data version.
 */

import { CREATE_STORES, type MigrationStep } from '../database'
import { KEPT_SESSIONS_V2 } from './kept-sessions-v2'
import { KEPT_SESSIONS_V4 } from './kept-sessions-v4'
import { PRESETS_AND_KEPT_SESSIONS_V5 } from './presets-and-kept-sessions-v5'
import { SETTINGS_V3 } from './settings-v3'

/** The production migration steps, from data version 1 up to the code's. */
// @spec-link [[module_on_device_database]]
// @spec-link [[module_database_upgrade_step_loading]]
export const PRODUCTION_MIGRATIONS: readonly MigrationStep[] = Object.freeze([
  CREATE_STORES,
  KEPT_SESSIONS_V2,
  SETTINGS_V3,
  KEPT_SESSIONS_V4,
  PRESETS_AND_KEPT_SESSIONS_V5,
])
