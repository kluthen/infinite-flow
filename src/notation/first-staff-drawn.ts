// @lint-ignore-atd boot plumbing: tells the boot code the first staff is drawn; no business rule

/**
 * A one-shot signal: the notation reports each staff it draws, and the boot code waits for the
 * first one (to hold back work, such as the service worker's precache download, that would
 * otherwise compete with it). Every caller gets the same promise; later reports do nothing.
 */
let markDrawn: () => void = () => {}
const firstStaffDrawn = new Promise<void>((resolve) => {
  markDrawn = resolve
})

/** Report that a staff was drawn. Only the first report matters; the rest are no-ops. */
export function reportStaffDrawn(): void {
  markDrawn()
}

/** The promise that resolves once the first staff is drawn; the same promise for every caller. */
export function whenFirstStaffDrawn(): Promise<void> {
  return firstStaffDrawn
}
