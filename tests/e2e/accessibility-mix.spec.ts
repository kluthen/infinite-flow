/**
 * The audio mix's part switches and playing lights under axe (v4.0 chunk 9), in both themes, as
 * accessibility.spec.ts scans the rest of the workspace: mid-session on the workspace harness's
 * fake audio clock at bp-tablet-landscape, two parts on and the Drums light lit. Beside the scan,
 * the group's and the switches' accessible names, their pressed state, the lights hidden from
 * assistive technology and no live region around them, so a light's change is never announced.
 * Then at Idle with the sound library failed (`?soundLibrary=failed`): the four switches disabled
 * and described by `mix-parts-note`.
 */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import {
  gotoSessionHarness,
  readyToStart,
  startSession,
  toRunning,
} from './session/session-helpers'
import { radio } from './workspace/helpers'

/** A tablet in landscape, at bp-tablet-landscape (64rem = 1024 px). */
const TABLET = { width: 1024, height: 768 } as const

/** Format axe violations into a readable failure message rather than a raw object dump. */
function describeViolations(violations: readonly { id: string; help: string }[]): string {
  return violations.map((violation) => `${violation.id}: ${violation.help}`).join('\n')
}

for (const theme of ['Light', 'Dark'] as const) {
  // @test-link [[req_part_playing_lights]]
  // @test-link [[rule_playing_light_not_colour_alone]]
  // @test-link [[req_session_audio_mix]]
  test(`has no detectable axe violations with the part switches on and a light lit mid-session, ${theme} theme`, async ({
    page,
  }) => {
    await gotoSessionHarness(page, TABLET)
    await radio(page, 'Presentation theme', theme).click()
    await readyToStart(page)
    const group = page.getByRole('group', { name: 'Accompaniment parts', exact: true })
    for (const name of ['Thirds', 'Drums'] as const) {
      await group.getByRole('button', { name, exact: true }).click()
    }
    await startSession(page)
    await toRunning(page)
    const drums = group.getByRole('button', { name: 'Drums', exact: true })
    await expect(drums.locator('.part-light')).toHaveClass(/is-lit/)

    await expect(group.getByRole('button')).toHaveCount(4)
    for (const [name, pressed] of [
      ['Thirds', 'true'],
      ['Counter-melody', 'false'],
      ['Fills', 'false'],
      ['Drums', 'true'],
    ] as const) {
      const button = group.getByRole('button', { name, exact: true })
      await expect(button).toHaveAccessibleName(name)
      await expect(button).toHaveAttribute('aria-pressed', pressed)
      await expect(button.locator('.part-light')).toHaveAttribute('aria-hidden', 'true')
    }
    // Nothing announces a light: no switch, nor anything around it, is a live region.
    const announced = await group
      .locator('.part-light')
      .evaluateAll((lights) =>
        lights.some(
          (light) =>
            light.closest('[aria-live], [role="status"], [role="alert"], [role="log"]') !== null,
        ),
      )
    expect(announced).toBe(false)
    await page.waitForFunction(() =>
      document.getAnimations().every((animation) => !(animation instanceof CSSTransition)),
    )

    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations, describeViolations(results.violations)).toEqual([])
  })

  // @test-link [[rule_parts_unavailable_without_sound_library]]
  test(`has no detectable axe violations with the parts' sounds unavailable, ${theme} theme`, async ({
    page,
  }) => {
    await gotoSessionHarness(page, TABLET, '?soundLibrary=failed')
    await radio(page, 'Presentation theme', theme).click()
    const note = page.locator('.mix-controls > .mix-parts-note')
    await expect(note).toBeVisible()
    const group = page.getByRole('group', { name: 'Accompaniment parts', exact: true })
    for (const name of ['Thirds', 'Counter-melody', 'Fills', 'Drums'] as const) {
      const button = group.getByRole('button', { name, exact: true })
      await expect(button).toBeDisabled()
      await expect(button).toHaveAttribute('aria-pressed', 'false')
      await expect(button).toHaveAccessibleDescription(await note.innerText())
    }
    await page.waitForFunction(() =>
      document.getAnimations().every((animation) => !(animation instanceof CSSTransition)),
    )

    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations, describeViolations(results.violations)).toEqual([])
  })
}
