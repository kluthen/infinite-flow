/**
 * The parts on at a session's end: read from the mix's part switches as the session ends, kept in
 * its history before the end closes it, and written into the kept body its save asks for, and
 * again by a retry of a refused save. On the fake audio clock at 240 BPM from 5 s: the count-in
 * runs from 5.1 s to 6.1 s, when phrase 1 starts sounding.
 */
import { describe, expect, it, vi } from 'vitest'

import type { AudioMix } from '@/audio/audio-mix'
import { PART_VOICES, type PartVoice } from '@/domain/backing/accompaniment-part'
import type { KeptSessionsSeam } from '@/shared/workspace-session-controller-types'
import type { SessionSaveOutcome } from '@/storage/save-policy'
import type { KeptSessionChanges } from '@/storage/settings-saver'
import type { StorageChange } from '@/storage/storage-port'

import { themeDesign } from '../../audio/transport-rig'
import {
  controllerRig,
  flush,
  playTo,
  type ControllerRig,
} from '../../components/workspace/session-controller-rig'

/** The design's default mix with Thirds and Drums on, Counter-melody and Fills off. */
function thirdsAndDrumsOn(): AudioMix {
  return {
    ...themeDesign().defaults,
    thirdsOn: true,
    counterMelodyOn: false,
    fillsOn: false,
    drumsOn: true,
  }
}

/** The design's default mix with every part off. */
function everyPartOff(): AudioMix {
  return {
    ...themeDesign().defaults,
    thirdsOn: false,
    counterMelodyOn: false,
    fillsOn: false,
    drumsOn: false,
  }
}

/**
 * A rig over `mix`, its saves resolving `outcomes` in turn, then saved, its sessions' buses
 * saying `failedParts` failed (none by default).
 */
function rigOver(
  mix: AudioMix,
  outcomes: (() => Promise<SessionSaveOutcome>)[] = [],
  keptSessions: Partial<KeptSessionsSeam> = {},
  failedParts: () => readonly PartVoice[] = () => [],
): ControllerRig {
  return controllerRig(undefined, undefined, {
    loadedMix: () => mix,
    keptSessions,
    sessionSaveOutcome: () => outcomes.shift()?.() ?? Promise.resolve({ status: 'saved' }),
    failedParts,
  })
}

/** A rig whose two-phrase session ended with Stop, its save asked for and resolved. */
async function afterSession(rig: ControllerRig): Promise<ControllerRig> {
  rig.controller.start()
  await playTo(rig, 10.2)
  rig.controller.stop()
  await vi.waitFor(() => expect(rig.sessionSaves).toHaveLength(1))
  await flush()
  return rig
}

/** The body the `index`th session save wrote, from no kept summary. */
function savedBody(rig: ControllerRig, index: number): unknown {
  const changes = rig.sessionSaves[index]
  if (changes === undefined) throw new Error(`no session save ${index} was asked for`)
  const write = changes([]).find(
    (change): change is Extract<StorageChange, { kind: 'write' }> =>
      change.kind === 'write' && change.store === 'sessionBodies',
  )
  if (write === undefined) throw new Error('the save wrote no body')
  return write.record
}

/** Kept-session changes that are never asked for: a retry goes through the session save. */
const NO_CHANGES: KeptSessionChanges = {
  changeKept: () => {
    throw new Error('no change to a kept session is asked for')
  },
  readKept: () => {
    throw new Error('no read at a change is asked for')
  },
}

// @test-link [[module_session_end_parts]]
describe('session controller: the parts on at the session end', () => {
  // @test-link [[module_session_end_parts]]
  it("keeps the parts the mix's switches have on, in part order, in the history and the saved body", async () => {
    const rig = await afterSession(rigOver(thirdsAndDrumsOn()))

    const expected = { arrangerVersion: 1, partsOn: ['thirds', 'drums'] }
    expect(rig.controller.state.lastHistory?.accompaniment()).toEqual(expected)
    expect(rig.controller.state.review?.history.accompaniment()).toEqual(expected)
    expect(rig.sessionSaves).toHaveLength(1)
    expect(savedBody(rig, 0)).toHaveProperty('accompaniment', expected)
  })

  // @test-link [[module_session_end_parts]]
  it('keeps every part off as no part on', async () => {
    const rig = await afterSession(rigOver(everyPartOff()))

    expect(savedBody(rig, 0)).toHaveProperty('accompaniment', { arrangerVersion: 1, partsOn: [] })
  })

  // @test-link [[module_session_end_parts]]
  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('keeps a part whose sound failed off, its switch left on', async () => {
    const rig = await afterSession(rigOver(thirdsAndDrumsOn(), [], {}, () => ['drums', 'fills']))

    const expected = { arrangerVersion: 1, partsOn: ['thirds'] }
    expect(rig.controller.state.lastHistory?.accompaniment()).toEqual(expected)
    expect(savedBody(rig, 0)).toHaveProperty('accompaniment', expected)
    expect(rig.transport.mix()).toMatchObject({ thirdsOn: true, drumsOn: true })
  })

  // @test-link [[module_session_end_parts]]
  // @test-link [[rule_parts_unavailable_without_sound_library]]
  it('keeps every part off while the sound library has failed, the switches left on', async () => {
    const rig = await afterSession(rigOver(thirdsAndDrumsOn(), [], {}, () => PART_VOICES))

    expect(savedBody(rig, 0)).toHaveProperty('accompaniment', { arrangerVersion: 1, partsOn: [] })
    expect(rig.transport.mix()).toMatchObject({ thirdsOn: true, drumsOn: true })
  })

  // @test-link [[module_session_end_parts]]
  it('records the parts at an end in the count-in too, saving nothing', async () => {
    const rig = rigOver(thirdsAndDrumsOn())
    rig.controller.start()
    await playTo(rig, 5.5)
    rig.controller.stop()
    await flush()

    expect(rig.controller.state.lastEnd?.phase).toBe('count-in')
    expect(rig.controller.state.lastHistory?.accompaniment()).toEqual({
      arrangerVersion: 1,
      partsOn: ['thirds', 'drums'],
    })
    expect(rig.sessionSaves).toHaveLength(0)
  })

  // @test-link [[module_session_end_parts]]
  // @test-link [[module_kept_session_changes]]
  it('writes the same parts again when a refused save is retried', async () => {
    const refused = (): Promise<SessionSaveOutcome> =>
      Promise.resolve({ status: 'refused', kind: 'other' })
    const rig = await afterSession(
      rigOver(thirdsAndDrumsOn(), [refused], {
        changes: NO_CHANGES,
        savingOff: () => false,
        requestProtection: () => undefined,
      }),
    )
    const key = rig.controller.state.review?.key
    if (key === undefined) throw new Error('no Review exists')

    await rig.controller.setComment(key, 'Again.')

    expect(rig.sessionSaves).toHaveLength(2)
    expect(savedBody(rig, 1)).toHaveProperty('accompaniment', {
      arrangerVersion: 1,
      partsOn: ['thirds', 'drums'],
    })
  })
})
