/**
 * The workspace shell's Jam host seam over hand-made seams, in a component's setup, Jam's code a
 * stand-in whose `useJamHost` makes a hand-made host: session mode at creation, its hold reported
 * once; the controls read-only as the session holds them, while Jam opens and during the Loading of
 * Jam's phrase 1; a failed first load of Jam's code sends focus to `Try again` unless a sheet is
 * open, and its `Dismiss` clears the notice and sends focus to the fallback. Before Jam's code loads
 * every reading has its before-the-load value and no host is made; the first load, through the mode
 * switch or a Jam session's Review (the provided Jam ports' `load`), makes the host once, before the
 * mode sees the loaded code; the provided ports forward to the host's; unmounting the shell stops
 * the host's effects.
 */
import { computed, defineComponent, h, onScopeDispose, reactive, shallowRef, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AudioTransport } from '@/audio/audio-transport'
import type { InstrumentProfileId } from '@/domain/profile/instrument-profiles'
import type { JamModeModule } from '@/components/workspace/load-jam-mode'
import { injectReviewJamPorts, type ReviewJamPorts } from '@/components/workspace/review-jam-ports'
import { SAVE_SETTINGS } from '@/components/workspace/save-settings-injection'
import type { JamHost, JamHostDependencies } from '@/components/workspace/use-jam-host'
import {
  useJamHostSeam,
  type JamHostSeam,
  type JamHostSeamDependencies,
} from '@/components/workspace/use-jam-host-seam'
import type { JamStaffState } from '@/jam/jam-view-types'
import { reviewedJamPart } from './reviewed-jam-part-fixture'

/** The one load of Jam's code asked for (memoized, as the real loader is), settled by the test. */
const loader = vi.hoisted(() => ({
  calls: 0,
  promise: null as Promise<unknown> | null,
  resolve: null as ((loaded: unknown) => void) | null,
  reject: null as ((cause: unknown) => void) | null,
}))

vi.mock('@/components/workspace/load-jam-mode', () => ({
  loadJamMode: () => {
    loader.calls += 1
    loader.promise ??= new Promise((resolve, reject) => {
      loader.resolve = resolve
      loader.reject = (cause) => {
        loader.promise = null
        reject(cause)
      }
    })
    return loader.promise
  },
}))

/** Session mode's Idle state, only what the seam reads of it. */
const IDLE = {
  operation: 'idle',
  controls: {
    instrumentProfileId: 'c-keyboard' satisfies InstrumentProfileId,
    tonalCenter: 'D',
    collection: 'Dorian',
  },
  myInstrument: null,
  figureLevels: { turn: 'some' },
  noteDensityContext: { belowTabletLandscape: false },
} as unknown as ReturnType<JamHostSeamDependencies['idle']>

/** A hand-made host: what the seam reads of it, the test setting its state. */
interface FakeHost {
  readonly host: JamHost
  readonly phraseRunning: Ref<boolean>
  readonly ports: { [K in keyof JamHost['ports']]: ReturnType<typeof vi.fn> }
  readonly start: ReturnType<typeof vi.fn>
  readonly disposed: ReturnType<typeof vi.fn>
}

/** Every host the stand-in `useJamHost` made, with the mode's loaded code as each was made. */
const made: { fake: FakeHost; deps: JamHostDependencies; jamModuleAtMaking: unknown }[] = []

/** The stand-in `useJamHost`: a hand-made host, its scope's end recorded. */
function fakeUseJamHost(deps: JamHostDependencies): JamHost {
  const phraseRunning = shallowRef(false)
  const disposed = vi.fn()
  onScopeDispose(disposed)
  const start = vi.fn()
  const ports = {
    keyAndMode: vi.fn(() => ({ tonalCenter: 'G', collection: 'Major' })),
    instrument: vi.fn(() => ({ transposition: 0 })),
    useAnswer: vi.fn(),
    jamAgain: vi.fn(() => Promise.resolve()),
    declined: vi.fn(),
  }
  const host = {
    jamPhraseRunning: computed(() => phraseRunning.value),
    jamStaffState: shallowRef<JamStaffState | null>(null),
    keptDoodle: { kept: computed(() => ({ sessionKey: 's-1' })) },
    keptPhrase: { view: computed(() => ({ kept: true })) },
    freshJam: { noticeShown: shallowRef(true), cue: computed(() => ({ phase: 'capture' })) },
    keptDoodleJam: { start },
    jamTapTempo: { press: vi.fn(), end: vi.fn() },
    jamViewProps: computed(() => ({ tonalCenter: 'G' })),
    jamTempo: computed(() => 96),
    jamControls: computed(() => 'JamControls'),
    jamControlsProps: computed(() => ({ readonly: false })),
    jamIdleCue: {
      needsController: computed(() => true),
      canStart: computed(() => true),
      cue: computed(() => ({ kind: 'needs-controller' })),
      startMarker: computed(() => ({ measure: 0 })),
      meaningOf: () => 'start',
      hear: vi.fn(),
    },
    jamBar: computed(() => ({ component: 'JamBar' })),
    ports,
    handleJamSettingChange: vi.fn(),
    handleJamInstrumentChange: vi.fn(),
    handleRetryJamNotation: vi.fn(),
  } as unknown as JamHost
  const fake = { host, phraseRunning, ports, start, disposed }
  made.push({ fake, deps, jamModuleAtMaking: deps.workspaceMode.jamModule.value })
  return host
}

/** Jam's code entry's stand-in: a view for Jam mode, the kept doodle's staff and the host's factory. */
const JAM_MODULE = {
  JamWorkspace: { name: 'JamWorkspaceStub', render: () => h('div') },
  KeptDoodleStaff: { name: 'KeptDoodleStaffStub', render: () => h('div') },
  useJamHost: fakeUseJamHost,
} as unknown as JamModeModule

/** The seam under test, the Jam ports a Review below the shell reaches, and the seams watched. */
interface SeamRig {
  readonly seam: JamHostSeam
  readonly ports: ReviewJamPorts
  readonly wrapper: VueWrapper
  readonly heldChanges: boolean[]
  readonly focusJamTryAgain: ReturnType<typeof vi.fn>
  readonly focusFallback: ReturnType<typeof vi.fn>
  readonly selectInstrumentProfile: ReturnType<typeof vi.fn>
  readonly sheet: { open: boolean }
  readonly controls: { readonly: boolean }
}

const wrappers: VueWrapper[] = []

afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount()
  made.splice(0)
  Object.assign(loader, { calls: 0, promise: null, resolve: null, reject: null })
})

/** Let every settled load's handlers and the focus move after them run. */
async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** The seam at Idle, in a component's setup, over seams the test reads and sets. */
function seamRig(): SeamRig {
  const heldChanges: boolean[] = []
  const focusJamTryAgain = vi.fn()
  const focusFallback = vi.fn()
  const selectInstrumentProfile = vi.fn()
  const sheet = reactive({ open: false })
  const controls = reactive({ readonly: false })
  const deps: JamHostSeamDependencies = {
    idle: () => IDLE,
    controller: () => null,
    requireController: () => {
      throw new Error('no controller in this test')
    },
    audio: {} as AudioTransport,
    prewarm: () => null,
    jamSettingsRecords: () => [],
    keptDoodleGeneration: null,
    jamPregeneration: null,
    sessionActive: () => false,
    reviewShowing: () => false,
    controlsReadonly: () => controls.readonly,
    instrumentChoice: () => ({ instrumentProfileId: 'bb-tenor', myInstrument: null }),
    systemPositionUnits: () => 42,
    anySheetOpen: () => sheet.open,
    controllerConnected: () => false,
    onHeldChange: (held) => heldChanges.push(held),
    focusJamTryAgain,
    focusFallback,
    closeReview: () => Promise.resolve(),
    header: () => ({
      sessionActionEnabled: false,
      focusSessionAction: () => {},
      focusControllerStatus: () => {},
    }),
    scorePanel: () => null,
    selectInstrumentProfile,
  }
  let seam: JamHostSeam | null = null
  let ports: ReviewJamPorts | null = null
  const review = {
    /** A Jam session's Review below the shell: it reads the Jam ports the shell provides. */
    setup() {
      ports = injectReviewJamPorts()()
      return () => h('div')
    },
  }
  const Shell = defineComponent({
    setup() {
      seam = useJamHostSeam(deps)
      return () => h(review)
    },
  })
  const wrapper = mount(Shell, { global: { provide: { [SAVE_SETTINGS]: vi.fn() } } })
  wrappers.push(wrapper)
  if (seam === null) throw new Error('the seam was not made')
  if (ports === null) throw new Error('the Review below the shell reached no Jam ports')
  return {
    seam,
    ports,
    wrapper,
    heldChanges,
    focusJamTryAgain,
    focusFallback,
    selectInstrumentProfile,
    sheet,
    controls,
  }
}

/** The one host made; there must be exactly one. */
function onlyHost(): (typeof made)[number] {
  expect(made).toHaveLength(1)
  const first = made[0]
  if (first === undefined) throw new Error('no host was made')
  return first
}

/** Press `Jam` and settle the load of Jam's code with `outcome`. */
async function pressJam(rig: SeamRig, outcome: 'load' | 'fail'): Promise<void> {
  rig.seam.workspaceMode.select('jam')
  if (outcome === 'load') loader.resolve?.(JAM_MODULE)
  else loader.reject?.(new Error('offline'))
  await flush()
}

// @test-link [[module_workspace_mode]]
describe("useJamHostSeam: the workspace's mode", () => {
  it('opens in session mode, its hold reported once as not held', () => {
    const rig = seamRig()
    expect(rig.seam.workspaceMode.mode.value).toBe('session')
    expect(rig.heldChanges).toEqual([false])
  })

  it('holds the controls read-only as the session holds them', () => {
    const rig = seamRig()
    expect(rig.seam.settingsReadonly.value).toBe(false)
    rig.controls.readonly = true
    expect(rig.seam.settingsReadonly.value).toBe(true)
  })

  it('holds the controls read-only while Jam opens', () => {
    const rig = seamRig()
    rig.seam.workspaceMode.select('jam')
    expect(rig.seam.settingsReadonly.value).toBe(true)
  })

  it("holds the controls and the mode switch read-only during the Loading of Jam's phrase 1", async () => {
    const rig = seamRig()
    await pressJam(rig, 'load')
    expect(rig.seam.settingsReadonly.value).toBe(false)
    onlyHost().fake.phraseRunning.value = true
    expect(rig.seam.settingsReadonly.value).toBe(true)
    expect(rig.seam.workspaceMode.readonly.value).toBe(true)
  })

  it("sends focus to `Try again` after a failed first load of Jam's code", async () => {
    const rig = seamRig()
    await pressJam(rig, 'fail')
    expect(rig.seam.workspaceMode.loadFailed.value).toBe(true)
    expect(rig.seam.workspaceMode.mode.value).toBe('session')
    expect(rig.focusJamTryAgain).toHaveBeenCalledOnce()
    expect(made).toEqual([])
  })

  it('leaves focus in an open sheet after a failed load, the notice showing', async () => {
    const rig = seamRig()
    rig.sheet.open = true
    await pressJam(rig, 'fail')
    expect(rig.seam.workspaceMode.loadFailed.value).toBe(true)
    expect(rig.focusJamTryAgain).not.toHaveBeenCalled()
  })

  it('clears the load-failure notice on its `Dismiss`, focus to the fallback', async () => {
    const rig = seamRig()
    await pressJam(rig, 'fail')
    rig.seam.handleDismissJamFailure()
    expect(rig.seam.workspaceMode.loadFailed.value).toBe(false)
    expect(rig.focusFallback).toHaveBeenCalledOnce()
  })
})

// @test-link [[module_jam_host_seam]]
describe("useJamHostSeam: Jam's host", () => {
  it("gives every reading its before-the-load value, and makes no host, before Jam's code loads", () => {
    const rig = seamRig()
    const { seam } = rig
    expect(loader.calls).toBe(0)
    expect(made).toEqual([])
    expect(seam.jamStaffState.value).toBeNull()
    seam.setJamStaffState('shown')
    expect(seam.jamStaffState.value).toBeNull()
    expect(seam.doodleKept()).toBe(false)
    expect(() => seam.startJam()).toThrow("before Jam's code loaded")
    expect(seam.keptPhraseView.value).toBeNull()
    expect(seam.keptDoodleStaff.value).toBeNull()
    expect(seam.jamNoticeShown.value).toBe(false)
    expect(seam.freshJamCue.value).toBeNull()
    expect(seam.jamViewProps.value).toBeNull()
    expect(seam.jamTempo.value).toBeNull()
    expect(seam.jamControls.value).toBeNull()
    expect(seam.jamControlsProps.value).toBeNull()
    expect(seam.needsController.value).toBe(false)
    expect(seam.canStart.value).toBe(false)
    expect(seam.cue.value).toBeNull()
    expect(seam.startMarker.value).toBeNull()
    expect(seam.meaningOf(62)).toBe('ignored')
    expect(() => seam.hear({} as Parameters<JamHostSeam['hear']>[0])).not.toThrow()
    expect(seam.jamBar.value).toBeNull()
    expect(() => seam.handleJamSettingChange({ tempo: 90 })).toThrow("before Jam's code loaded")
    seam.handleJamInstrumentChange('bb-tenor')
    expect(rig.selectInstrumentProfile).toHaveBeenCalledWith('bb-tenor')
    expect(() => seam.handleRetryJamNotation()).toThrow("before Jam's code loaded")
    expect(() => seam.tapTempoPress()).not.toThrow()
    expect(() => seam.tapTempoEnd()).not.toThrow()
    expect(made).toEqual([])
  })

  it("makes the host once on the first press of `Jam`, before the mode sees Jam's code", async () => {
    const rig = seamRig()
    await pressJam(rig, 'load')
    const first = onlyHost()
    expect(first.jamModuleAtMaking).toBeNull()
    expect(rig.seam.workspaceMode.jamModule.value).toBe(JAM_MODULE)
    expect(rig.seam.workspaceMode.mode.value).toBe('jam')
    rig.seam.workspaceMode.select('session')
    rig.seam.workspaceMode.select('jam')
    await flush()
    expect(made).toHaveLength(1)
  })

  it("makes the host as a Jam session's Review loads Jam's code, a later press of `Jam` reusing it", async () => {
    const rig = seamRig()
    expect(rig.ports.loaded()).toBeNull()
    const loading = rig.ports.load()
    loader.resolve?.(JAM_MODULE)
    await expect(loading).resolves.toBe(JAM_MODULE)
    expect(onlyHost().jamModuleAtMaking).toBeNull()
    expect(rig.ports.loaded()).toBe(JAM_MODULE)
    expect(rig.seam.workspaceMode.jamModule.value).toBeNull()
    rig.seam.workspaceMode.select('jam')
    await flush()
    expect(rig.seam.workspaceMode.mode.value).toBe('jam')
    expect(made).toHaveLength(1)
  })

  it("forwards the provided Jam ports to the host's once it is made, and none before", async () => {
    const rig = seamRig()
    expect(() => rig.ports.keyAndMode(JAM_MODULE)).toThrow("before Jam's code loaded")
    expect(() => rig.ports.instrument()).toThrow("before Jam's code loaded")
    expect(() => rig.ports.declined('s-1')).not.toThrow()
    await pressJam(rig, 'load')
    const { ports } = onlyHost().fake
    expect(rig.ports.keyAndMode(JAM_MODULE)).toEqual({ tonalCenter: 'G', collection: 'Major' })
    expect(rig.ports.instrument()).toEqual({ transposition: 0 })
    const answer = { tonalCenter: 'A', collection: 'Minor' } as const
    rig.ports.useAnswer(JAM_MODULE, answer)
    expect(ports.useAnswer).toHaveBeenCalledWith(JAM_MODULE, answer)
    const reviewed = { jam: reviewedJamPart(), sessionKey: 's-2' }
    await rig.ports.jamAgain(reviewed)
    expect(ports.jamAgain).toHaveBeenCalledWith(reviewed)
    rig.ports.declined('s-1')
    expect(ports.declined).toHaveBeenCalledWith('s-1')
  })

  it("gives the host's readings once it is made", async () => {
    const rig = seamRig()
    await pressJam(rig, 'load')
    const { seam } = rig
    const { fake } = onlyHost()
    seam.setJamStaffState('shown')
    expect(seam.jamStaffState.value).toBe('shown')
    expect(seam.doodleKept()).toBe(true)
    seam.startJam()
    expect(fake.start).toHaveBeenCalledOnce()
    expect(seam.jamTempo.value).toBe(96)
    expect(seam.needsController.value).toBe(true)
    expect(seam.meaningOf(62)).toBe('start')
    expect(seam.jamViewProps.value).toEqual({ tonalCenter: 'G' })
    expect(seam.jamBar.value).toEqual({ component: 'JamBar' })
  })

  it("hands the kept doodle's staff from Jam's loaded code once the host is made, none before", async () => {
    const rig = seamRig()
    expect(rig.seam.keptDoodleStaff.value).toBeNull()
    const loading = rig.ports.load()
    expect(rig.seam.keptDoodleStaff.value).toBeNull()
    loader.resolve?.(JAM_MODULE)
    await loading
    expect(rig.seam.keptDoodleStaff.value).toBe(JAM_MODULE.KeptDoodleStaff)
  })

  it("stops the host's effects as the shell unmounts", async () => {
    const rig = seamRig()
    await pressJam(rig, 'load')
    const { fake } = onlyHost()
    expect(fake.disposed).not.toHaveBeenCalled()
    rig.wrapper.unmount()
    wrappers.splice(wrappers.indexOf(rig.wrapper), 1)
    expect(fake.disposed).toHaveBeenCalledOnce()
  })

  it('makes no host when the load settles after the shell unmounted', async () => {
    const rig = seamRig()
    rig.seam.workspaceMode.select('jam')
    rig.wrapper.unmount()
    wrappers.splice(wrappers.indexOf(rig.wrapper), 1)
    loader.resolve?.(JAM_MODULE)
    await flush()
    expect(made).toEqual([])
    expect(rig.focusJamTryAgain).not.toHaveBeenCalled()
  })
})
