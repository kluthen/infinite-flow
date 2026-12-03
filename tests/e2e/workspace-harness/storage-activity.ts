/**
 * The workspace harness's storage activity counter: the positive signal a spec waits on before a
 * reload or a "nothing was written" check (`untilStorageIdle`, tests/e2e/storage-idle.ts).
 *
 * - every IndexedDB transaction the page opens, through `IDBDatabase.prototype.transaction`
 *   wrapped before the load opens the database, counted open until it completes or aborts (a
 *   failed one aborts; a spy a spec installed earlier, as kept-session.spec.ts does, stays in the
 *   chain);
 * - every call of the app's storage port (storage-seams.ts wraps it), counted in flight until it
 *   settles, so the gap between a save's call and its transaction is covered, as are the reads,
 *   the persistent-storage requests and Delete everything, which opens no transaction.
 *
 * The app writes on no timer: every save starts in the change handler, or the event, that asks
 * for it, so once the page has run a task past that, the save is in flight or done.
 * `window.__workspaceHarnessStorageActivity` is published at install, before the load, so a spec
 * can read it while the load is held too.
 */

let openTransactions = 0
let portCallsInFlight = 0
/** How many transactions and port calls have started since the page loaded. */
let started = 0

/** Count `transaction` open until it completes or aborts, once. */
function countOpen(transaction: IDBTransaction): void {
  openTransactions += 1
  started += 1
  let ended = false
  /** Count the transaction closed, at its first end event. */
  const end = (): void => {
    if (ended) return
    ended = true
    openTransactions -= 1
  }
  transaction.addEventListener('complete', end)
  transaction.addEventListener('abort', end)
}

/** Count the port call `call` makes in flight until its promise settles. */
export function trackPortCall<T>(call: () => Promise<T>): Promise<T> {
  portCallsInFlight += 1
  started += 1
  /** The call has settled. */
  const settle = (): void => {
    portCallsInFlight -= 1
  }
  let pending: Promise<T>
  try {
    pending = call()
  } catch (error: unknown) {
    settle()
    throw error
  }
  return pending.finally(settle)
}

/** The storage activity now. */
export function storageActivity(): WorkspaceHarnessStorageActivity {
  return { openTransactions, portCallsInFlight, started }
}

/** Wrap `IDBDatabase.prototype.transaction` to count each transaction, and publish the counts. */
export function installStorageActivity(): void {
  const original = IDBDatabase.prototype.transaction
  IDBDatabase.prototype.transaction = function (
    this: IDBDatabase,
    ...args: Parameters<IDBDatabase['transaction']>
  ): IDBTransaction {
    const transaction = original.apply(this, args)
    countOpen(transaction)
    return transaction
  }
  window.__workspaceHarnessStorageActivity = storageActivity
}
