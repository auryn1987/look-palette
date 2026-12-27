/**
 * Pages that must run in a document with no third-party analytics or
 * advertising scripts. The self-assessment is one: its DOM changes reveal
 * answers to session-replay and form-tracking tools even when text is masked.
 */
export const trackerFreePaths = ["/tools/seasonal-color-analysis/quiz"] as const;

export function isTrackerFreePath(pathname: string) {
  return trackerFreePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Makes every same-origin link that leaves the tracker-free pages a full page
 * load, so analytics never load into a document that has shown answers. The
 * listener runs in the capture phase on window, before the router's link
 * handlers, so the browser follows the link natively. Returns a remover.
 *
 * Self-contained (no imports or outer variables): `QuizExitScript` also inlines
 * its source, so it is active while the page is still hydrating.
 */
export function keepTrackerFreeExitsFullPageLoads(paths: readonly string[]) {
  function onLinkClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") || (link.target && link.target !== "_self")) {
      return;
    }
    const url = new URL(link.href);
    const trackerFree = paths.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`));
    if (url.origin === window.location.origin && !trackerFree) {
      event.stopPropagation();
    }
  }
  window.addEventListener("click", onLinkClick, true);
  return () => window.removeEventListener("click", onLinkClick, true);
}

/**
 * Globals that show a tracker is running: `__cfBeacon` is Cloudflare Web
 * Analytics (`src/components/consent/vendors.ts`). This site no longer uses
 * the others, but a browser extension could add them.
 */
export const trackerGlobals = ["__cfBeacon", "gtag", "dataLayer", "fbq", "_fbq", "clarity"] as const;

/** Hosts those trackers load scripts or pixels from, or report to. */
export const trackerHosts = [
  "cloudflareinsights.com",
  "googletagmanager.com",
  "google-analytics.com",
  "clarity.ms",
  "connect.facebook.net",
  "facebook.com",
] as const;

export function isTrackerUrl(url: string) {
  try {
    const { hostname } = new URL(url);
    return trackerHosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

/**
 * Whether a document is the direct continuation of the self-assessment: it
 * was opened from the quiz (every exit from the quiz is a full page load) or
 * by its result hand-off, `?from=assessment`. Such a document's address or
 * referrer reveals that the visitor just took the assessment and, on a
 * palette guide, which season it suggested, so it never loads analytics,
 * whatever the consent choice. Analytics resume on the next full page load.
 */
export function isAssessmentContinuation(href: string, referrer: string) {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return true;
  }
  if (url.searchParams.get("from") === "assessment") {
    return true;
  }
  try {
    const source = new URL(referrer);
    return source.origin === url.origin && isTrackerFreePath(source.pathname);
  } catch {
    return false;
  }
}
