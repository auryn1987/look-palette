import type { Page, Response } from "@playwright/test";

/**
 * Hydration readiness for browser tests.
 *
 * page.goto() resolves on the `load` event, but React hydrates a few
 * milliseconds later (measured 5–21 ms on every build, including
 * production). An action that lands in that window hits server-rendered HTML
 * with no event handlers. Tests that start acting straight after navigating
 * therefore wait for React's first commit in the document.
 *
 * The signal is the React DevTools global hook: React's production builds
 * look for `window.__REACT_DEVTOOLS_GLOBAL_HOOK__` when they load and call
 * its `onCommitFiberRoot` after every commit. That is the integration surface
 * DevTools and other tools rely on, not a DOM-level detail such as the
 * `__reactFiber$…` properties React adds to elements. The stub installed
 * here only counts commits; it does not change what React renders.
 *
 * No fixed delays: each wait is bounded and fails with diagnostics.
 */

const COUNTER = "__lookPaletteReactCommits";
const DEFAULT_TIMEOUT_MS = 10_000;

/** Runs in the page before any of its scripts. */
function installCommitCounter(counterName: string) {
  const state = { commits: 0, injected: false };
  Object.defineProperty(window, counterName, { value: state });

  type Hook = Record<string, unknown> & {
    inject?: (renderer: unknown) => number;
    onCommitFiberRoot?: (...args: unknown[]) => void;
  };
  const w = window as unknown as { __REACT_DEVTOOLS_GLOBAL_HOOK__?: Hook };
  const existing = w.__REACT_DEVTOOLS_GLOBAL_HOOK__;

  if (existing) {
    // A real DevTools extension is present (manual debugging): wrap it.
    const inject = existing.inject;
    const onCommit = existing.onCommitFiberRoot;
    existing.inject = (renderer) => {
      state.injected = true;
      return inject ? inject.call(existing, renderer) : 1;
    };
    existing.onCommitFiberRoot = (...args) => {
      state.commits += 1;
      onCommit?.apply(existing, args);
    };
    return;
  }

  const noop = () => {};
  w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    isDisabled: false,
    supportsFiber: true,
    renderers: new Map(),
    inject: () => {
      state.injected = true;
      return 1;
    },
    onCommitFiberRoot: () => {
      state.commits += 1;
    },
    onCommitFiberUnmount: noop,
    onPostCommitFiberRoot: noop,
    setStrictMode: noop,
    checkDCE: noop,
  };
}

export async function installHydrationProbe(page: Page) {
  await page.addInitScript(installCommitCounter, COUNTER);
}

/**
 * Waits until React has committed at least once in the current document.
 * Returns straight away for responses that are not HTML pages (API routes,
 * XML, text) and for HTML documents that load no scripts.
 */
export async function waitForHydration(
  page: Page,
  response?: Response | null,
  timeout = DEFAULT_TIMEOUT_MS,
) {
  if (response) {
    const type = (await response.headerValue("content-type")) ?? "";
    if (!type.includes("text/html")) return;
  }

  try {
    await page.waitForFunction(
      (counterName) => {
        const state = (window as unknown as Record<string, { commits: number } | undefined>)[counterName];
        // No scripts at all: nothing will ever hydrate.
        if (!document.querySelector("script[src]")) return true;
        return Boolean(state && state.commits > 0);
      },
      COUNTER,
      { timeout, polling: "raf" },
    );
  } catch (error) {
    const diagnostics = await page
      .evaluate((counterName) => {
        const state = (window as unknown as Record<string, { commits: number; injected: boolean } | undefined>)[
          counterName
        ];
        return {
          url: location.href,
          readyState: document.readyState,
          probeInstalled: Boolean(state),
          reactConnected: state?.injected ?? false,
          commits: state?.commits ?? 0,
          scripts: document.querySelectorAll("script[src]").length,
        };
      }, COUNTER)
      .catch(() => null);
    throw new Error(
      `React did not hydrate within ${timeout} ms. ${diagnostics ? JSON.stringify(diagnostics) : "(page unavailable)"}`,
      { cause: error },
    );
  }
}

/**
 * Makes goto, reload, goBack and goForward resolve only once the new
 * document has hydrated. Client-side navigations keep the same document,
 * which has already hydrated, so assertions on the new route's content are
 * enough there.
 */
export function addHydrationBarrier(page: Page) {
  for (const method of ["goto", "reload", "goBack", "goForward"] as const) {
    const original = page[method].bind(page) as (...args: unknown[]) => Promise<Response | null>;
    (page as unknown as Record<string, unknown>)[method] = async (...args: unknown[]) => {
      const response = await original(...args);
      // goBack/goForward may restore a page from the back-forward cache
      // (response null, document already hydrated): the wait returns at once.
      await waitForHydration(page, response);
      return response;
    };
  }
}
