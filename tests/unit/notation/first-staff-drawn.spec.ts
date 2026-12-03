// @lint-ignore-atd boot plumbing test: the first-staff-drawn signal; no business rule
import { describe, expect, it, vi } from 'vitest'

/** A fresh copy of the module, since it holds the one-shot state. */
async function freshModule() {
  vi.resetModules()
  return import('@/notation/first-staff-drawn')
}

describe('first staff drawn', () => {
  it('stays pending until the first report, then resolves', async () => {
    const { reportStaffDrawn, whenFirstStaffDrawn } = await freshModule()
    let resolved = false
    void whenFirstStaffDrawn().then(() => {
      resolved = true
    })
    await Promise.resolve()
    expect(resolved).toBe(false)
    reportStaffDrawn()
    await whenFirstStaffDrawn()
    expect(resolved).toBe(true)
  })

  it('gives every caller the same promise, and repeated reports are harmless', async () => {
    const { reportStaffDrawn, whenFirstStaffDrawn } = await freshModule()
    const first = whenFirstStaffDrawn()
    reportStaffDrawn()
    reportStaffDrawn()
    expect(whenFirstStaffDrawn()).toBe(first)
    await expect(first).resolves.toBeUndefined()
  })
})
