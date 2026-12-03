/**
 * The settings records: what is written for each saved setting, and how a load reads it back.
 * Each setting is its own record, so each loads, and fails to load, on its own. Every record
 * carries the data version of its own shape and the version of the app that wrote it: 1 for the
 * settings v3.0 already saved and the records added beside them since with no step (v3.2's,
 * v3.3's Seventh chords level and v4.0's four parts in the mix), 3 for the preset selection and
 * the figure levels, introduced at data version 3.
 *
 * Reading is tolerant, setting by setting, and this codec is the one place the app's "no silent
 * fallback" rule gives way: a saved value that is unknown, of the wrong type or out of range, a
 * damaged record, a setting saved twice, or a record written by a newer data version (which this
 * version must not misread) makes that one setting take its default, silently, while every other
 * saved setting keeps its value. Each value is checked by the validator the app itself uses for
 * that setting; an error those validators do not raise for a bad value is a defect and still
 * crashes. The decoded controls then go through the strict control builder once, so the app only
 * ever runs controls that builder accepts, and the saved preset selection is read against the
 * decoded values: when they no longer match the selected preset, the values win and the selection
 * loads as Custom.
 *
 * Jam's own settings are records of a `jam` group in the same store: this codec lists their keys
 * and hands their records on undecoded (`jamSettingRecords`); Jam's code decodes them, and the
 * load here skips them.
 *
 * It also keeps a reader of v3.0's musical-profile selection record, at data version 1, for the
 * step that carries that record over to data version 3; the load itself never reads that record.
 *
 * Pure: no storage access. The caller reads the records and writes the ones this module encodes.
 */

import {
  validateBackingVolume,
  validateChannelVolume,
  validateClickVolume,
  type AudioMix,
  type AudioMixDesign,
} from '@/audio/audio-mix'
import type { MixChannel } from '@/audio/sound-roles'
import {
  CHORD_FAMILY_IDS,
  CHORD_FAMILY_LEVEL_IDS,
  type ChordFamilies,
} from '@/domain/chords/chord-families'
import {
  ACCEPTED_INSTRUMENT_PROFILE_IDS,
  ARPEGGIO_CHAOS_VALUES,
  COLLECTIONS,
  CONTOURS,
  GenerationControlError,
  HARMONIC_MOTIONS,
  LEAPINESS_VALUES,
  makeGenerationControls,
  MUSICAL_PROFILES,
  normalizeTempo,
  NOTE_DENSITIES,
  PITCH_CLASSES,
  REGISTER_CHOICES,
  RHYTHMIC_VARIETIES,
  SILENCE_DENSITIES,
  SYNCOPATIONS,
  TENSION_ARCS,
  validateControlValue,
  type GenerationControls,
  type MusicalProfile,
} from '@/domain/controls/generation-controls'
import type { ProfileSelection } from '@/domain/controls/profile-selection'
import { deepFreeze } from '@/domain/events/deep-freeze'
import { FIGURE_IDS, FIGURE_LEVEL_IDS, type FigureLevels } from '@/domain/figures/figure-levels'
import { allowsKeyAndMode } from '@/domain/presets/key-and-mode-restriction'
import {
  findPreset,
  PRESET_HELD_CONTROL_KEYS,
  type Preset,
  type PresetSelection,
} from '@/domain/presets/preset-selection'
import { MY_INSTRUMENT_ID } from '@/domain/profile/instrument-profiles'
import { RHYTHM_CHANGE_KINDS, type RhythmChangeKind } from '@/domain/generation/request-rhythm-lock'
import type { AllowedGroups } from '@/session/settings-mutation-scales'
import { readEnvelope, type RecordVersions } from '@/storage/record-envelope'

import {
  DEFAULT_SESSION_OPTIONS,
  defaultSettings,
  GENERATED_NOTES_FORMATS,
  THEME_PREFERENCES,
  type ReviewPreferences,
  type SavedSettings,
  type SessionOptionChoices,
} from './setting-defaults'

/**
 * The data version of the shape of every setting record v3.0 already saved; a higher one was
 * written by a newer app.
 */
// @spec-link [[rule_outdated_tab_reads_what_it_can]]
export const SETTINGS_DATA_VERSION = 1

/**
 * The data version of the preset selection's and the figure levels' records, the shape introduced
 * at data version 3; a higher one was written by a newer app.
 */
// @spec-link [[rule_outdated_tab_reads_what_it_can]]
// @spec-link [[module_settings_upgrade_step]]
export const PRESET_SETTINGS_DATA_VERSION = 3

/** The key of v3.0's musical-profile selection record, read only to carry it over. */
// @spec-link [[module_settings_upgrade_step]]
export const V30_PROFILE_SELECTION_KEY = 'profileSelection'

/** My instrument's fixed id, re-exported for the settings records' readers. */
export { MY_INSTRUMENT_ID }

/** The settings stored as one record per field; the others are one record each. */
type SettingGroup =
  'controls' | 'figureLevels' | 'chordFamilies' | 'mix' | 'sessionOptions' | 'review'

/**
 * The record key of each field of a group: `controls.tempo`, `figureLevels.passingTone`,
 * `mix.clickOn` and so on.
 */
type FieldKey<G extends SettingGroup> = `${G}.${keyof SavedSettings[G] & string}`

/**
 * The fields of Jam's own settings, each one record of the `jam` group beside session mode's
 * groups, with no upgrade step and no data version of their own (master spec C5.16, C10.2). This
 * codec only lists their keys and stores their values as given: Jam's code (src/jam/) decodes
 * them, so the first load decodes nothing of Jam's. Jam's own Seventh chords level is one more
 * field, named by its chord family's capability name (`jam.seventh-chords`), with no upgrade step
 * and no change of data version either.
 */
// @spec-link [[module_jam_settings]]
export const JAM_SETTING_FIELDS = deepFreeze([
  'tempo',
  'tonalCenter',
  'collection',
  'harmonicMotion',
  'tension',
  'embellishments',
  'drift',
  'rhythmLockOn',
  'allowedRhythmChanges',
  'seventh-chords',
] as const)

/** One of Jam's settings, by its field name. */
// @spec-link [[module_jam_settings]]
export type JamSettingField = (typeof JAM_SETTING_FIELDS)[number]

/** The record key of one of Jam's settings: `jam.tempo`, `jam.drift` and so on. */
// @spec-link [[module_jam_settings]]
export type JamSettingKey = `jam.${JamSettingField}`

/** What a Jam setting's record holds: its value as Jam's code gives it, unchecked here. */
// @spec-link [[module_jam_settings]]
export type JamSettingStoredValue = string | number | boolean | readonly string[]

/** Every Jam setting's record key, in JAM_SETTING_FIELDS order. */
// @spec-link [[module_jam_settings]]
export const JAM_SETTING_KEYS: readonly JamSettingKey[] = deepFreeze(
  JAM_SETTING_FIELDS.map((field): JamSettingKey => `jam.${field}`),
)

/** The key of one setting's record. There is one record per setting, and no other. */
// @spec-link [[rule_settings_saved_on_change]]
export type SettingKey =
  | FieldKey<'controls'>
  | FieldKey<'figureLevels'>
  | FieldKey<'chordFamilies'>
  | 'presetSelection'
  | 'theme'
  | FieldKey<'mix'>
  | FieldKey<'sessionOptions'>
  | FieldKey<'review'>
  | 'keepPlayedNotes'
  | JamSettingKey

/** The value a setting's record holds, by its key; a Jam setting's as Jam's code gives it. */
// @spec-link [[rule_settings_saved_on_change]]
export type SettingValue<K extends SettingKey> = K extends JamSettingKey
  ? JamSettingStoredValue
  : K extends `${infer G}.${infer F}`
    ? G extends SettingGroup
      ? F extends keyof SavedSettings[G]
        ? SavedSettings[G][F]
        : never
      : never
    : K extends keyof SavedSettings
      ? SavedSettings[K]
      : never

/** One saved setting: its key, its value and the versions it was written with. */
// @spec-link [[rule_settings_saved_on_change]]
export interface SettingRecord<K extends SettingKey = SettingKey> extends RecordVersions {
  readonly key: K
  readonly value: SettingValue<K>
}

/** What decoding needs besides the records. */
// @spec-link [[rule_saved_settings_load_tolerantly]]
export interface SettingsDecodeContext {
  /** The audio mix's first-load levels and volume range, read from the design tokens. */
  readonly mixDesign: AudioMixDesign
  /** Whether my instrument itself loaded; a saved selection of it is kept only then. */
  readonly myInstrumentLoaded: boolean
  /** The presets the saved preset selection is judged against: the built-ins and the player's. */
  readonly presets: readonly Preset[]
}

/** What a value that cannot be read decodes to, before its setting takes its default. */
const UNREADABLE: unique symbol = Symbol('unreadable setting')
type Unreadable = typeof UNREADABLE

/** Reads one stored value as a setting's value, or finds it unreadable; never throws for it. */
type Parse<T> = (value: unknown, context: SettingsDecodeContext) => T | Unreadable

/** One parser per field of a group. */
type GroupParsers<T> = { readonly [F in keyof T]: Parse<T[F]> }

/**
 * Run a strict validator and turn the one refusal it raises for a bad value into
 * "unreadable". Any other error is a defect, not a bad saved value, and is rethrown.
 */
function refusedAs<T>(
  validate: () => T,
  refusal: abstract new (message: string) => Error,
): T | Unreadable {
  try {
    return validate()
  } catch (error) {
    if (error instanceof refusal) return UNREADABLE
    throw error
  }
}

/**
 * A parser accepting only a value of one control's closed catalog. Every catalog holds
 * strings only, so any other stored value, a BigInt or a circular object included (which the
 * validator's refusal could not even write), is unreadable before the validator sees it.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
function controlValue<T extends string>(catalog: readonly T[], name: string): Parse<T> {
  return (value) => {
    if (typeof value !== 'string') return UNREADABLE
    return refusedAs(() => validateControlValue(catalog, value, name), GenerationControlError)
  }
}

/** A parser accepting only a member of a closed catalog that has no domain validator. */
function oneOf<T extends string>(catalog: readonly T[]): Parse<T> {
  return (value) => (catalog.includes(value as T) ? (value as T) : UNREADABLE)
}

/** Accept only a boolean, so an on/off choice is never guessed from another type. */
const readBoolean: Parse<boolean> = (value) => (typeof value === 'boolean' ? value : UNREADABLE)

/** Accept only a tempo the tempo control offers: 60 to 240 BPM in steps of 10. */
const readTempo: Parse<number> = (value) =>
  refusedAs(() => normalizeTempo(value), GenerationControlError)

/**
 * Accept a built-in instrument, or my instrument's fixed id (never its display name) only
 * while my instrument itself loads; a selection of an instrument that did not load falls back.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
const readInstrument: Parse<GenerationControls['instrumentProfileId']> = (value, context) => {
  if (value === MY_INSTRUMENT_ID && !context.myInstrumentLoaded) return UNREADABLE
  return controlValue(ACCEPTED_INSTRUMENT_PROFILE_IDS, 'Instrument profile')(value, context)
}

/**
 * A parser accepting only a number its volume validator, which refuses with a
 * RangeError, accepts in the design's range.
 */
function volume(validate: typeof validateClickVolume): Parse<number> {
  return (value, context) => {
    if (typeof value !== 'number') return UNREADABLE
    return refusedAs(() => {
      validate(value, context.mixDesign.range)
      return value
    }, RangeError)
  }
}

/** A parser accepting only a number `channel`'s volume validator accepts in the design's range. */
function channelVolume(channel: MixChannel): Parse<number> {
  return volume((level, range) => validateChannelVolume(channel, level, range))
}

/** Whether a value is a plain object, as a stored record or object value is. */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Whether a plain object has exactly the given fields, no more and no fewer. */
function hasExactKeys(record: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(record)
  return own.length === keys.length && keys.every((key) => Object.hasOwn(record, key))
}

/**
 * The tolerant twin of the generation worker's strict musical profile parser: the same
 * shape (exactly a known profile and a boolean "customized"), read as unreadable instead of
 * rejected. Only v3.0's record of it is read, to carry it over.
 */
function readProfileSelection(value: unknown): ProfileSelection | Unreadable {
  if (!isPlainRecord(value) || !hasExactKeys(value, ['musicalProfile', 'isCustom'])) {
    return UNREADABLE
  }
  const { musicalProfile, isCustom } = value
  if (!MUSICAL_PROFILES.includes(musicalProfile as MusicalProfile)) return UNREADABLE
  if (typeof isCustom !== 'boolean') return UNREADABLE
  return { musicalProfile: musicalProfile as MusicalProfile, isCustom }
}

/** Whether a value is a non-empty string, as a preset id is. */
function isPresetId(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

/**
 * Read a saved preset selection: exactly a preset by its non-empty id, or exactly Custom
 * with a non-empty base id or none. Whether the id names a known preset is the load's to judge.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
const readPresetSelection: Parse<PresetSelection> = (value) => {
  if (!isPlainRecord(value)) return UNREADABLE
  if (value.kind === 'preset' && hasExactKeys(value, ['kind', 'presetId'])) {
    return isPresetId(value.presetId) ? { kind: 'preset', presetId: value.presetId } : UNREADABLE
  }
  if (value.kind === 'custom' && hasExactKeys(value, ['kind', 'baseId'])) {
    const { baseId } = value
    if (baseId === null || isPresetId(baseId)) return { kind: 'custom', baseId }
  }
  return UNREADABLE
}

/** Each control's parser, through the control catalog's own validators. */
const CONTROL_PARSERS: GroupParsers<GenerationControls> = {
  tempo: readTempo,
  tonalCenter: controlValue(PITCH_CLASSES, 'Written tonal center'),
  collection: controlValue(COLLECTIONS, 'Collection'),
  harmonicMotion: controlValue(HARMONIC_MOTIONS, 'Harmonic motion'),
  tension: controlValue(TENSION_ARCS, 'Tension arc'),
  noteDensity: controlValue(NOTE_DENSITIES, 'Note density'),
  rhythmicVariety: controlValue(RHYTHMIC_VARIETIES, 'Rhythmic variety'),
  syncopation: controlValue(SYNCOPATIONS, 'Syncopation'),
  silenceDensity: controlValue(SILENCE_DENSITIES, 'Silence density'),
  contour: controlValue(CONTOURS, 'Contour'),
  register: controlValue(REGISTER_CHOICES, 'Register'),
  leapiness: controlValue(LEAPINESS_VALUES, 'Leapiness'),
  arpeggioChaos: controlValue(ARPEGGIO_CHAOS_VALUES, 'Arpeggio chaos'),
  instrumentProfileId: readInstrument,
}

/** Each figure's level parser, in FIGURE_IDS order: one of the four known levels. */
const LEVEL_PARSERS: GroupParsers<FigureLevels> = Object.fromEntries(
  FIGURE_IDS.map((figure) => [figure, oneOf(FIGURE_LEVEL_IDS)]),
) as GroupParsers<FigureLevels>

/**
 * Each chord family's level parser, in CHORD_FAMILY_IDS order: one of the four known levels. The
 * Seventh chords level's record v3.3 added beside the others with no upgrade step: a store written
 * before v3.3 has none, and the level loads Off.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
const CHORD_FAMILY_PARSERS: GroupParsers<ChordFamilies> = Object.fromEntries(
  CHORD_FAMILY_IDS.map((family) => [family, oneOf(CHORD_FAMILY_LEVEL_IDS)]),
) as GroupParsers<ChordFamilies>

/**
 * Each audio mix control's parser, a switch and a volume per channel: the click's and the
 * backing's, then each guide's, records v3.2 added beside them with no upgrade step: a store
 * written before v3.2 has none, and each takes its default (the guide off, the design's level);
 * then each of the four parts', records v4.0 added the same way: a store written before v4.0 has
 * none, and each part loads off at the design's first-load level.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
const MIX_PARSERS: GroupParsers<AudioMix> = {
  clickOn: readBoolean,
  clickVolume: volume(validateClickVolume),
  backingOn: readBoolean,
  backingVolume: volume(validateBackingVolume),
  melodyGuideOn: readBoolean,
  melodyGuideVolume: channelVolume('melody-guide'),
  rhythmGuideOn: readBoolean,
  rhythmGuideVolume: channelVolume('rhythm-guide'),
  thirdsOn: readBoolean,
  thirdsVolume: channelVolume('thirds'),
  counterMelodyOn: readBoolean,
  counterMelodyVolume: channelVolume('counter-melody'),
  fillsOn: readBoolean,
  fillsVolume: channelVolume('fills'),
  drumsOn: readBoolean,
  drumsVolume: channelVolume('drums'),
}

/**
 * Accept only a list of known rhythm change kinds, each once, in RHYTHM_CHANGE_KINDS
 * order, as the app writes it; any other list is unreadable, never repaired.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
// @spec-link [[entity_session_option_records]]
const readAllowedRhythmChanges: Parse<readonly RhythmChangeKind[]> = (value) => {
  if (!Array.isArray(value)) return UNREADABLE
  const indexes = value.map((kind: unknown) =>
    RHYTHM_CHANGE_KINDS.indexOf(kind as RhythmChangeKind),
  )
  const canonical = indexes.every(
    (index, at) => index !== -1 && (at === 0 || index > indexes[at - 1]!),
  )
  return canonical ? indexes.map((index) => RHYTHM_CHANGE_KINDS[index]!) : UNREADABLE
}

/** Vary settings' six groups, in the order the defaults list them. */
const VARY_SETTINGS_GROUP_NAMES = Object.keys(
  DEFAULT_SESSION_OPTIONS.allowedGroups,
) as (keyof AllowedGroups)[]

/**
 * Accept only exactly Vary settings' six groups, each on or off. A stored Rhythm group is
 * read as stored, whatever the lock: the lock disables it without changing the player's choice.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
// @spec-link [[entity_session_option_records]]
const readAllowedGroups: Parse<AllowedGroups> = (value) => {
  if (!isPlainRecord(value) || !hasExactKeys(value, VARY_SETTINGS_GROUP_NAMES)) return UNREADABLE
  if (!VARY_SETTINGS_GROUP_NAMES.every((group) => typeof value[group] === 'boolean')) {
    return UNREADABLE
  }
  return Object.fromEntries(
    VARY_SETTINGS_GROUP_NAMES.map((group) => [group, value[group]]),
  ) as unknown as AllowedGroups
}

/**
 * Each "During a session" option's parser: the three flags, then session mode's rhythm lock, its
 * allowed rhythm changes and Vary settings' allowed groups, records v3.2 added beside them with no
 * upgrade step: a store written before v3.2 has none, and each takes its default.
 */
// @spec-link [[entity_session_option_records]]
const SESSION_OPTION_PARSERS: GroupParsers<SessionOptionChoices> = {
  varySettings: readBoolean,
  tensionAcrossPhrases: readBoolean,
  risingTempo: readBoolean,
  rhythmLockOn: readBoolean,
  allowedRhythmChanges: readAllowedRhythmChanges,
  allowedGroups: readAllowedGroups,
}

/**
 * Each review preference's parser; the accompaniment tracks' key keeps its v3.4 name
 * `backingTrack`, so a choice saved for `Backing track` carries over as `Accompaniment tracks`.
 */
const REVIEW_PARSERS: GroupParsers<ReviewPreferences> = {
  format: oneOf(GENERATED_NOTES_FORMATS),
  backingTrack: readBoolean,
  playedNotesShown: readBoolean,
}

/** The record keys of one group's fields, in the group's parser order. */
function fieldKeys<G extends SettingGroup>(group: G, parsers: object): FieldKey<G>[] {
  return Object.keys(parsers).map((field) => `${group}.${field}` as FieldKey<G>)
}

/**
 * Every session-mode setting's record key, in a fixed order; Jam's are JAM_SETTING_KEYS. The tempo
 * a Rising-tempo session reached is not among them: it belongs to that session.
 */
// @spec-link [[rule_settings_saved_on_change]]
// @spec-link [[rule_saved_setting_is_players_choice]]
export const SETTING_KEYS: readonly SettingKey[] = deepFreeze([
  ...fieldKeys('controls', CONTROL_PARSERS),
  ...fieldKeys('figureLevels', LEVEL_PARSERS),
  ...fieldKeys('chordFamilies', CHORD_FAMILY_PARSERS),
  'presetSelection',
  'theme',
  ...fieldKeys('mix', MIX_PARSERS),
  ...fieldKeys('sessionOptions', SESSION_OPTION_PARSERS),
  ...fieldKeys('review', REVIEW_PARSERS),
  'keepPlayedNotes',
] as const)

const SETTING_KEY_SET: ReadonlySet<string> = new Set(SETTING_KEYS)

const JAM_SETTING_KEY_SET: ReadonlySet<string> = new Set(JAM_SETTING_KEYS)

/**
 * The stored records of Jam's settings, as stored and undecoded, in their stored order:
 * each record naming one of Jam's keys. Their values are not read here: Jam's code decodes each
 * on its own when Jam's settings are first needed, and session mode's decoding skips them.
 */
// @spec-link [[module_jam_settings]]
export function jamSettingRecords(records: readonly unknown[]): readonly unknown[] {
  return records.filter(
    (record) =>
      isPlainRecord(record) &&
      typeof record.key === 'string' &&
      JAM_SETTING_KEY_SET.has(record.key),
  )
}

const LEVEL_KEY_PREFIX = 'figureLevels.'

/**
 * The data version of one setting's record shape: 3 for the preset selection and each
 * figure level, introduced at data version 3; 1 for every setting v3.0 already saved, and for the
 * records added beside them with no step: v3.2's (session mode's three options, Jam's group),
 * v3.3's Seventh chords level and v4.0's eight records of the four parts in the mix.
 */
// @spec-link [[module_settings_upgrade_step]]
// @spec-link [[rule_outdated_tab_reads_what_it_can]]
export function settingDataVersion(key: SettingKey): number {
  return key === 'presetSelection' || key.startsWith(LEVEL_KEY_PREFIX)
    ? PRESET_SETTINGS_DATA_VERSION
    : SETTINGS_DATA_VERSION
}

/**
 * The record of one setting, holding the value the player chose and the versions it is
 * written with. Throws on an empty app version: the record would be written unreadable.
 */
// @spec-link [[rule_settings_saved_on_change]]
// @spec-link [[rule_saved_setting_is_players_choice]]
export function encodeSettingRecord<K extends SettingKey>(
  key: K,
  value: SettingValue<K>,
  appVersion: string,
): SettingRecord<K> {
  if (appVersion === '') throw new Error('settings record: the app version must not be empty')
  return { key, dataVersion: settingDataVersion(key), appVersion, value }
}

/** The value one setting holds in a full set, read by its record key. */
function settingValueAt<K extends SettingKey>(settings: SavedSettings, key: K): SettingValue<K> {
  const [name, field] = key.split('.') as [keyof SavedSettings, string | undefined]
  const top: unknown = settings[name]
  return (field === undefined ? top : (top as Record<string, unknown>)[field]) as SettingValue<K>
}

/** One record per setting for a full set of the player's chosen settings, in key order. */
// @spec-link [[rule_settings_saved_on_change]]
// @spec-link [[rule_saved_setting_is_players_choice]]
export function encodeSettings(settings: SavedSettings, appVersion: string): SettingRecord[] {
  return SETTING_KEYS.map((key) =>
    encodeSettingRecord(key, settingValueAt(settings, key), appVersion),
  )
}

/**
 * The stored records by setting key. A record that is not an object, or names no setting,
 * is no setting's record and is skipped; a setting with two records is unreadable, since which
 * one is the player's cannot be told.
 */
function indexRecords(
  records: readonly unknown[],
): Map<string, Record<string, unknown> | Unreadable> {
  const byKey = new Map<string, Record<string, unknown> | Unreadable>()
  for (const record of records) {
    if (!isPlainRecord(record) || typeof record.key !== 'string') continue
    if (!SETTING_KEY_SET.has(record.key)) continue
    byKey.set(record.key, byKey.has(record.key) ? UNREADABLE : record)
  }
  return byKey
}

const RECORD_FIELDS = ['key', 'dataVersion', 'appVersion', 'value'] as const

/**
 * The stored value of a well-formed record at its setting's own data version. A record
 * written by a newer data version is left unread, as this version cannot know what its value
 * means; a record with a missing, extra or ill-typed field, or an older data version than its
 * setting's shape, is damaged. Both are unreadable.
 */
function storedValue(record: Record<string, unknown>, dataVersion: number): unknown {
  if (!hasExactKeys(record, RECORD_FIELDS)) return UNREADABLE
  if (readEnvelope(record, dataVersion) !== 'current') return UNREADABLE
  return record.value
}

/**
 * v3.0's musical-profile selection from its stored record, for the step that carries it
 * over to data version 3: exactly the four record fields, its key, data version 1 and a readable
 * selection; null for anything else, a newer record included. Never throws for what was stored.
 */
// @spec-link [[module_settings_upgrade_step]]
// @spec-link [[rule_saved_profile_becomes_preset]]
export function decodeV30ProfileSelectionRecord(stored: unknown): ProfileSelection | null {
  if (!isPlainRecord(stored) || stored.key !== V30_PROFILE_SELECTION_KEY) return null
  const value = storedValue(stored, SETTINGS_DATA_VERSION)
  if (value === UNREADABLE) return null
  const selection = readProfileSelection(value)
  return selection === UNREADABLE ? null : selection
}

/** Reads one setting from the indexed records, its default when it cannot. */
type ReadSetting = <T>(key: SettingKey, parse: Parse<T>, fallback: T) => T

/** Decode every field of one group, each on its own. */
function decodeGroup<G extends SettingGroup>(
  group: G,
  parsers: GroupParsers<SavedSettings[G]>,
  fallback: SavedSettings[G],
  read: ReadSetting,
): SavedSettings[G] {
  const fields = Object.keys(parsers) as (keyof SavedSettings[G] & string)[]
  const entries = fields.map((field) => [
    field,
    read(`${group}.${field}` as SettingKey, parsers[field], fallback[field]),
  ])
  return Object.fromEntries(entries) as SavedSettings[G]
}

/** The loaded values a preset selection is judged against. */
interface LoadedValues {
  readonly controls: GenerationControls
  readonly figureLevels: FigureLevels
  readonly chordFamilies: ChordFamilies
}

/**
 * Whether the loaded values still match a preset: its ten preset-held controls, its seven
 * levels, its Seventh chords level, and the loaded written key and mode inside its restriction.
 */
// @spec-link [[rule_preset_load_values_win]]
function matchesPreset(preset: Preset, loaded: LoadedValues): boolean {
  const { controls, figureLevels, chordFamilies } = loaded
  return (
    PRESET_HELD_CONTROL_KEYS.every((key) => controls[key] === preset.controls[key]) &&
    FIGURE_IDS.every((figure) => figureLevels[figure] === preset.levels[figure]) &&
    CHORD_FAMILY_IDS.every((family) => chordFamilies[family] === preset.chordFamilies[family]) &&
    allowsKeyAndMode(preset.restriction, controls.tonalCenter, controls.collection)
  )
}

/**
 * The preset selection a load gives, judged against the loaded values: the values win. A
 * selected preset that no longer exists loads as Custom with no base; one whose values (its
 * Seventh chords level included) or restriction the loaded values no longer match (a value fell
 * back, a built-in was retuned, a player preset changed in another tab) loads as Custom based on
 * it. Custom keeps its base while that preset exists, and has none otherwise. It never changes a
 * control or a level, so loading never moves the key or mode. Silent, like every fallback here.
 */
// @spec-link [[rule_preset_load_values_win]]
// @spec-link [[rule_saved_settings_load_tolerantly]]
function loadedPresetSelection(
  selection: PresetSelection,
  loaded: LoadedValues,
  presets: readonly Preset[],
): PresetSelection {
  if (selection.kind === 'custom') {
    if (selection.baseId === null || findPreset(presets, selection.baseId) !== undefined) {
      return selection
    }
    return { kind: 'custom', baseId: null }
  }
  const preset = findPreset(presets, selection.presetId)
  if (preset === undefined) return { kind: 'custom', baseId: null }
  return matchesPreset(preset, loaded) ? selection : { kind: 'custom', baseId: preset.id }
}

/**
 * Every saved setting from the stored records, each read on its own: a missing,
 * damaged, newer or invalid record gives that setting its default, silently, and never disturbs
 * another setting. Never throws for what was stored. The decoded controls are rebuilt by the
 * strict control builder, so what the app runs is still guarded by it, and the preset selection
 * is then judged against them, the decoded figure levels and the decoded Seventh chords level: a
 * preset they no longer match loads Custom.
 */
// @spec-link [[rule_saved_settings_load_tolerantly]]
// @spec-link [[rule_outdated_tab_reads_what_it_can]]
// @spec-link [[rule_played_notes_kept_only_after_opt_in]]
// @spec-link [[rule_preset_load_values_win]]
export function decodeSettings(
  records: readonly unknown[],
  context: SettingsDecodeContext,
): SavedSettings {
  const byKey = indexRecords(records)
  const defaults = defaultSettings(context.mixDesign.defaults)
  /** One setting's stored value when its record is readable and valid, else its default. */
  const read: ReadSetting = (key, parse, fallback) => {
    const record = byKey.get(key)
    if (record === undefined || record === UNREADABLE) return fallback
    const stored = storedValue(record, settingDataVersion(key))
    const parsed = stored === UNREADABLE ? UNREADABLE : parse(stored, context)
    return parsed === UNREADABLE ? fallback : parsed
  }
  const controls = makeGenerationControls(
    decodeGroup('controls', CONTROL_PARSERS, defaults.controls, read),
  )
  const figureLevels = decodeGroup('figureLevels', LEVEL_PARSERS, defaults.figureLevels, read)
  const chordFamilies = decodeGroup(
    'chordFamilies',
    CHORD_FAMILY_PARSERS,
    defaults.chordFamilies,
    read,
  )
  return deepFreeze({
    controls,
    figureLevels,
    chordFamilies,
    presetSelection: loadedPresetSelection(
      read('presetSelection', readPresetSelection, defaults.presetSelection),
      { controls, figureLevels, chordFamilies },
      context.presets,
    ),
    theme: read('theme', oneOf(THEME_PREFERENCES), defaults.theme),
    mix: decodeGroup('mix', MIX_PARSERS, defaults.mix, read),
    sessionOptions: decodeGroup(
      'sessionOptions',
      SESSION_OPTION_PARSERS,
      defaults.sessionOptions,
      read,
    ),
    review: decodeGroup('review', REVIEW_PARSERS, defaults.review, read),
    keepPlayedNotes: read('keepPlayedNotes', readBoolean, defaults.keepPlayedNotes),
  })
}
