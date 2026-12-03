/**
 * The one bounded way to open (or reload) a test harness page: navigate, then wait for a
 * caller-given readiness predicate, the whole within a bound (15 s by default) instead of the
 * test's own timeout. While it waits it logs failed requests, HTTP errors, page errors and console
 * errors; on timeout or a failed navigation it throws with the URL, the bound and that log, so a
 * harness that never boots fails fast and says why. Chromium cancels requests in flight with
 * `net::ERR_NETWORK_CHANGED` when the host's network interfaces change (a Docker bridge coming or
 * going on a shared machine); on that error, from the navigation or from the document or a script,
 * it navigates once more within a fresh bound, and fails on a second one.
 */
import type { ConsoleMessage, Page, Request, Response } from '@playwright/test'

/** How long an open (navigation plus readiness) may take before it fails. */
export const HARNESS_OPEN_BOUND_MS = 15_000

/** The error Chromium gives requests it cancels when the host's network changes. */
export const NETWORK_CHANGED = 'net::ERR_NETWORK_CHANGED'

/** A predicate run in the page; the harness is ready once it returns a truthy value. */
export type HarnessReadiness = () => unknown

export interface HarnessOpenOptions {
  /** Run in the page until truthy: the caller's own sign that the harness is ready. */
  readonly ready: HarnessReadiness
  /** The bound on one attempt's navigation plus readiness wait, in ms. */
  readonly boundMs?: number
  /**
   * The request error that earns the one retry; `NETWORK_CHANGED` unless a spec of this helper
   * needs one Playwright can inject (`route.abort` has no network-changed code).
   */
  readonly retryOn?: string
}

/** The resource types whose cancellation leaves the harness unable to boot. */
const BOOT_RESOURCES: ReadonlySet<string> = new Set(['document', 'script'])

/** What happened on the page while it opened, and whether a boot request hit the retry error. */
class OpenLog {
  readonly entries: string[] = []
  /** Settles once the current attempt sees a boot request fail with the retry error. */
  retryable: Promise<void>
  private retryableSeen = false
  private signalRetryable: () => void = () => undefined
  private readonly detach: () => void

  constructor(
    page: Page,
    private readonly retryOn: string,
  ) {
    this.retryable = this.freshSignal()
    const onRequestFailed = (request: Request): void => {
      const errorText = request.failure()?.errorText ?? 'unknown error'
      const type = request.resourceType()
      this.entries.push(
        `request failed: ${request.method()} ${request.url()} [${type}] ${errorText}`,
      )
      if (errorText.includes(this.retryOn) && BOOT_RESOURCES.has(type)) {
        this.retryableSeen = true
        this.signalRetryable()
      }
    }
    const onResponse = (response: Response): void => {
      if (response.status() >= 400) {
        this.entries.push(
          `HTTP ${response.status()}: ${response.request().method()} ${response.url()}`,
        )
      }
    }
    const onPageError = (error: Error): void => {
      this.entries.push(`page error: ${error.message}`)
    }
    const onConsole = (message: ConsoleMessage): void => {
      if (message.type() === 'error') this.entries.push(`console error: ${message.text()}`)
    }
    page.on('requestfailed', onRequestFailed)
    page.on('response', onResponse)
    page.on('pageerror', onPageError)
    page.on('console', onConsole)
    this.detach = () => {
      page.off('requestfailed', onRequestFailed)
      page.off('response', onResponse)
      page.off('pageerror', onPageError)
      page.off('console', onConsole)
    }
  }

  /** Whether `message`, or a boot request of the current attempt, carries the retry error. */
  isRetryable(message: string): boolean {
    return message.includes(this.retryOn) || this.retryableSeen
  }

  /** Start the second attempt: forget the first one's retry error, keep its entries. */
  nextAttempt(): void {
    this.retryableSeen = false
    this.retryable = this.freshSignal()
  }

  /** Stop listening to the page. */
  close(): void {
    this.detach()
  }

  private freshSignal(): Promise<void> {
    return new Promise((resolve) => {
      this.signalRetryable = resolve
    })
  }

  /** The log as indented lines. */
  toString(): string {
    if (this.entries.length === 0) return '  (nothing logged)'
    return this.entries.map((entry) => `  ${entry}`).join('\n')
  }
}

/**
 * One bounded attempt ended ready, or early on the retry error (`reason` says where), the
 * navigation itself failed or not.
 */
type AttemptOutcome =
  | { readonly kind: 'ready' }
  | { readonly kind: 'retryable'; readonly reason: string; readonly navigationFailed: boolean }

/** The first line of an error's message. */
function firstLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message.split('\n')[0] ?? message
}

/**
 * Navigate with `navigate` (given the bound), then wait for `ready` in the time left of the
 * bound; the retry error, on the navigation or a boot request, ends the attempt early.
 */
async function attempt(
  page: Page,
  navigate: (timeout: number) => Promise<unknown>,
  ready: HarnessReadiness,
  boundMs: number,
  log: OpenLog,
  fail: (reason: string) => Error,
): Promise<AttemptOutcome> {
  const deadline = Date.now() + boundMs
  try {
    await navigate(boundMs)
  } catch (error) {
    const reason = firstLine(error)
    if (log.isRetryable(reason)) return { kind: 'retryable', reason, navigationFailed: true }
    throw fail(reason)
  }
  const timeout = Math.max(deadline - Date.now(), 1)
  const readiness = page
    .waitForFunction(ready, undefined, { timeout })
    .then((handle) => handle.dispose())
  const retryable = log.retryable.then(() => 'retryable' as const)
  try {
    if ((await Promise.race([readiness, retryable])) !== 'retryable') return { kind: 'ready' }
  } catch (error) {
    throw fail(firstLine(error))
  }
  // The abandoned readiness wait ends with the next navigation or its own timeout.
  readiness.catch(() => undefined)
  return { kind: 'retryable', reason: 'a boot request failed', navigationFailed: false }
}

/**
 * Run `navigate` then the readiness wait within the bound, and `retry` then the wait within a
 * fresh bound on the retry error, logging the page meanwhile; throws with the log on failure.
 */
async function openBounded(
  page: Page,
  what: 'open' | 'reload',
  url: string,
  navigate: (timeout: number) => Promise<unknown>,
  retry: (timeout: number, navigationFailed: boolean) => Promise<unknown>,
  options: HarnessOpenOptions,
): Promise<void> {
  const boundMs = options.boundMs ?? HARNESS_OPEN_BOUND_MS
  const retryOn = options.retryOn ?? NETWORK_CHANGED
  const log = new OpenLog(page, retryOn)
  const fail = (reason: string): Error =>
    new Error(
      `Harness ${what} failed: ${url} not ready within ${boundMs} ms (${reason}).\n` +
        `Network and page log:\n${log.toString()}`,
    )
  try {
    const first = await attempt(page, navigate, options.ready, boundMs, log, fail)
    if (first.kind === 'ready') return
    log.entries.push(`-- ${retryOn}: ${first.reason}; navigating once more --`)
    log.nextAttempt()
    const again = (timeout: number) => retry(timeout, first.navigationFailed)
    const second = await attempt(page, again, options.ready, boundMs, log, fail)
    if (second.kind === 'retryable')
      throw fail(`${retryOn} again after the retry: ${second.reason}`)
  } finally {
    log.close()
  }
}

/** How long a failed navigation's error page may take to commit before the retry goes ahead. */
const ERROR_PAGE_WAIT_MS = 2_000

/**
 * Navigate `page` to `url` again after a failed request, within `timeout`. Chromium commits its
 * error page (`chrome-error://`) for a failed document only after the failure is reported, and
 * that commit interrupts a navigation started meanwhile, so after a failed navigation wait for
 * it first. Should one still interrupt, navigate again; the next one is then reported interrupted
 * by a navigation to the URL itself, though the page did go there, so wait for that page's load
 * (the readiness wait that follows checks what loaded).
 */
async function gotoAgain(
  page: Page,
  url: string,
  timeout: number,
  navigationFailed: boolean,
): Promise<void> {
  const deadline = Date.now() + timeout
  const left = (): number => Math.max(deadline - Date.now(), 1)
  if (navigationFailed) {
    await page
      .waitForURL((committed) => committed.protocol === 'chrome-error:', {
        waitUntil: 'commit',
        timeout: Math.min(left(), ERROR_PAGE_WAIT_MS),
      })
      .catch(() => undefined)
  }
  for (;;) {
    try {
      await page.goto(url, { timeout: left() })
      return
    } catch (error) {
      const reason = firstLine(error)
      if (!reason.includes('interrupted by another navigation')) throw error
      if (!reason.includes('chrome-error://')) {
        await page.waitForLoadState('load', { timeout: left() })
        return
      }
      if (Date.now() >= deadline) throw error
    }
  }
}

/**
 * Open `url` in `page` and wait until `options.ready` holds in the page, within the bound;
 * on `net::ERR_NETWORK_CHANGED` it opens the URL once more within a fresh bound.
 */
export async function openHarness(
  page: Page,
  url: string,
  options: HarnessOpenOptions,
): Promise<void> {
  const goto = (timeout: number) => page.goto(url, { timeout })
  const retry = (timeout: number, navigationFailed: boolean) =>
    gotoAgain(page, url, timeout, navigationFailed)
  await openBounded(page, 'open', url, goto, retry, options)
}

/**
 * Reload `page` and wait until `options.ready` holds in the page, within the bound; on
 * `net::ERR_NETWORK_CHANGED` it opens the page's URL once more within a fresh bound (the
 * cancelled reload may have left the browser's error page).
 */
export async function reloadUntilReady(page: Page, options: HarnessOpenOptions): Promise<void> {
  const url = page.url()
  const reload = (timeout: number) => page.reload({ timeout })
  const retry = (timeout: number, navigationFailed: boolean) =>
    gotoAgain(page, url, timeout, navigationFailed)
  await openBounded(page, 'reload', url, reload, retry, options)
}
