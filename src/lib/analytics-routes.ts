/**
 * Pages that must run in a document with no third-party analytics or
 * advertising scripts. The self-assessment is one: its DOM changes reveal
 * answers to session-replay and form-tracking tools even when text is masked.
 */
export const trackerFreePaths = ["/tools/seasonal-color-analysis/quiz"] as const;

export function isTrackerFreePath(pathname: string) {
  return trackerFreePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Globals the analytics snippets define (see `src/components/consent/vendors.ts`). */
export const trackerGlobals = ["gtag", "dataLayer", "fbq", "_fbq", "clarity"] as const;

/** Hosts the analytics snippets load scripts or pixels from. */
export const trackerHosts = [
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
