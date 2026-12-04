/**
 * The workspace shell's Jam host over hand-made seams, in a component's setup, as the Jam host seam
 * makes it once Jam's code has loaded: the header's `Retry notation` in Jam mode reaches the score
 * panel; an instrument changed from Jam's controls goes to session mode's selection; no Loading of
 * phrase 1 runs at Idle; and it provides no Jam ports itself, handing them back for the seam to
 * forward to.
 */
import { defineComponent, h, inject } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AudioTransport } from '@/audio/audio-transport'
import type { InstrumentProfileId } from '@/domain/profile/instrument-profiles'
import type { JamModeModule } from '@/components/workspace/load-jam-mode'
import { REVIEW_JAM_PORTS } from '@/components/workspace/review-jam-ports'
import {
  useJamHost,
  type JamHost,
  type JamHostDependencies,
} from '@/components/workspace/use-jam-host'
import { useWorkspaceMode } from '@/components/workspace/use-workspace-mode'

/** Session mode's Idle state, only what the host reads of it. */
const IDLE = {
  operation: 'idle',
  controls: { instrumentProfileId: 'c-keyboard' satisfies InstrumentProfileId },
  myInstrument: null,
  figureLevels: {},
  noteDensityContext: { belowTabletLandscape: false },
} as unknown as ReturnType<JamHostDependencies['idle']>

/** The host under test, and the seams the test watches. */
interface HostRig {
  readonly host: JamHost
  /** The Jam ports a component below the shell reached; null when none was provided. */
  readonly providedPorts: unknown
  readonly retryJamNotation: ReturnType<typeof vi.fn>
  readonly selectInstrumentProfile: ReturnType<typeof vi.fn>
  readonly scorePanel: { mounted: boolean }
}

const wrappers: VueWrapper[] = []

afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount()
})

/** The host at Idle, in a component's setup, over seams the test reads and sets. */
function hostRig(): HostRig {
  const retryJamNotation = vi.fn()
  const selectInstrumentProfile = vi.fn()
  const scorePanel = { mounted: true }
  let host: JamHost | null = null
  let providedPorts: unknown = null
  const below = {
    /** A component below the shell: it reads whatever Jam ports reach it. */
    setup() {
      providedPorts = inject(REVIEW_JAM_PORTS, null)
      return () => h('div')
    },
  }
  const Shell = defineComponent({
    setup() {
      const workspaceMode = useWorkspaceMode({
        operationRunning: () => false,
        sessionActive: () => false,
        reviewShowing: () => false,
        load: () => new Promise<JamModeModule>(() => {}),
        onHeldChange: () => {},
        onLoadFailed: () => {},
      })
      host = useJamHost({
        idle: () => IDLE,
        controller: () => null,
        requireController: () => {
          throw new Error('no controller in this test')
        },
        audio: { isUnlocked: () => false } as unknown as AudioTransport,
        prewarm: () => null,
        jamSettingsRecords: () => [],
        keptDoodleGeneration: null,
        jamPregeneration: null,
        sessionActive: () => false,
        reviewShowing: () => false,
        controlsReadonly: () => false,
        instrumentChoice: () => ({ instrumentProfileId: 'c-keyboard', myInstrument: null }),
        systemPositionUnits: () => 0,
        anySheetOpen: () => false,
        controllerConnected: () => false,
        closeReview: () => Promise.resolve(),
        header: () => ({
          sessionActionEnabled: false,
          focusSessionAction: () => {},
          focusControllerStatus: () => {},
        }),
        scorePanel: () => (scorePanel.mounted ? { retryJamNotation } : null),
        selectInstrumentProfile,
        workspaceMode,
        settingsReadonly: () => false,
        saveSettings: vi.fn(),
      })
      return () => h(below)
    },
  })
  const wrapper = mount(Shell)
  wrappers.push(wrapper)
  if (host === null) throw new Error('the host was not made')
  return { host, providedPorts, retryJamNotation, selectInstrumentProfile, scorePanel }
}

// @test-link [[module_workspace_mode]]
describe('useJamHost', () => {
  it("has Jam's staff engraved again on the header's `Retry notation`", () => {
    const rig = hostRig()
    rig.host.handleRetryJamNotation()
    expect(rig.retryJamNotation).toHaveBeenCalledOnce()
    rig.scorePanel.mounted = false
    expect(() => rig.host.handleRetryJamNotation()).toThrow('the score panel is not mounted')
  })

  it("selects an instrument changed from Jam's controls in session mode's controls", () => {
    const rig = hostRig()
    rig.host.handleJamInstrumentChange('bb-tenor')
    expect(rig.selectInstrumentProfile).toHaveBeenCalledWith('bb-tenor')
  })

  it('runs no Loading of phrase 1 at Idle', () => {
    expect(hostRig().host.jamPhraseRunning.value).toBe(false)
  })
})

// @test-link [[module_jam_host_seam]]
describe("useJamHost's Jam ports", () => {
  it('hands its Jam ports back, providing none itself', () => {
    const rig = hostRig()
    expect(rig.host.ports.jamAgain).toBeTypeOf('function')
    expect(rig.providedPorts).toBeNull()
  })
})
