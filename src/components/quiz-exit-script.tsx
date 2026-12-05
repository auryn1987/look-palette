import { keepTrackerFreeExitsFullPageLoads, trackerFreePaths } from "@/lib/analytics-routes";

/**
 * Installs the full-page-load exits while the HTML is still being parsed.
 * vinext (Cloudflare) can hydrate the site header before the quiz, so a
 * listener added by `TrackerFreeGuard` after hydration could miss an early
 * click on a header link. Server-rendered only; it runs once per document.
 */
export function QuizExitScript() {
  const source = `(${keepTrackerFreeExitsFullPageLoads.toString()})(${JSON.stringify(trackerFreePaths)});`;
  return <script dangerouslySetInnerHTML={{ __html: source }} />;
}
