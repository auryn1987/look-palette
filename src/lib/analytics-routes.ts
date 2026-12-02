/**
 * Pages that must run in a document with no third-party analytics or
 * advertising scripts. The self-assessment is one: its DOM changes reveal
 * answers to session-replay and form-tracking tools even when text is masked.
 */
export const trackerFreePaths = ["/tools/seasonal-color-analysis/quiz"] as const;

export function isTrackerFreePath(pathname: string) {
  return trackerFreePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Globals the analytics snippets define (see `AnalyticsScripts`). */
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
