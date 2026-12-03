/**
 * Positive idle signals for the workspace harness, waited on instead of a fixed sleep: before a
 * reload (so the load reads what the page wrote) and before a "nothing was written" or "nothing
 * was asked" check (so the check runs once whatever the action started has landed).
 *
 * The storage is idle when no IndexedDB transaction is open and no storage port call is in
 * flight, and none has started across a rendered frame and a task after it (the harness's storage
 * activity, tests/e2e/workspace-harness/storage-activity.ts). The app saves on no timer: a save
 * starts in the handler or event that asks for it, so after the action it is in flight or done,
 * and a check made once the storage is idle sees it.
 */
import { expect, type Page } from '@playwright/test'

/**
 * In the page: wait for the next rendered frame, then one task more, so whatever the page
 * scheduled for its next render (a Vue update, a resize observer) has run.
 */
async function nextFrameInPage(): Promise<void> {
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Wait until the page has rendered a frame after the action, and run a task after it: the
 * positive signal for a check that nothing showed, when the action writes and generates nothing.
 */
export async function untilNextFrame(page: Page): Promise<void> {
  await page.evaluate(nextFrameInPage)
}

/**
 * In the page: whether the storage is idle now and stays so across a frame and a task. Throws on
 * a page that publishes no storage activity (not the workspace harness), so a "nothing was
 * written" check can never pass there without having watched anything.
 */
async function storageIdleInPage(): Promise<boolean> {
  const activity = window.__workspaceHarnessStorageActivity
  if (activity === undefined) {
    throw new Error('This page publishes no storage activity: open the workspace harness.')
  }
  const before = activity()
  if (before.openTransactions + before.portCallsInFlight > 0) return false
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await new Promise((resolve) => setTimeout(resolve, 0))
  const after = activity()
  return after.openTransactions + after.portCallsInFlight === 0 && after.started === before.started
}

/** Wait until the page's storage is idle: no transaction open, no port call in flight. */
export async function untilStorageIdle(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(storageIdleInPage), {
      message: 'the page storage goes idle (no transaction open, no port call in flight)',
    })
    .toBe(true)
}

/**
 * In the page: whether every `generate` call the harness has seen has settled, but those held
 * at the background gate (which a spec reads as made, and which settle only at its release).
 */
function generationSettledInPage(): boolean {
  const harness = window.__workspaceHarness
  const pending = harness.generationRequests().filter((request) => request.settled === 'pending')
  return pending.length === harness.backgroundGeneration().held
}

/**
 * Wait until every `generate` call has settled (but those held at the background gate), then
 * until the storage is idle: the page has finished what an action started, generation and saving
 * alike, so a check that no attempt was made, or nothing written, sees one that was. Never use it
 * while a spec holds generation with `holdGeneration`: a call held there stays pending.
 */
export async function untilWorkspaceSettled(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(generationSettledInPage), {
      message: 'every generate call has settled',
    })
    .toBe(true)
  await untilStorageIdle(page)
}
