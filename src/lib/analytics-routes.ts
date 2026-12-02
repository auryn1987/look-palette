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
