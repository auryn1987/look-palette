"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { documentHasShownTrackedRoute } from "@/components/document-route-log";
import {
  isTrackerUrl,
  keepTrackerFreeExitsFullPageLoads,
  trackerFreePaths,
  trackerGlobals,
} from "@/lib/analytics-routes";

type DocumentState = "clean" | "reload" | "blocked";

function trackersPresent() {
  if (trackerGlobals.some((name) => name in window)) {
    return true;
  }
  return [...document.querySelectorAll<HTMLScriptElement | HTMLIFrameElement | HTMLImageElement>("script[src], iframe[src], img[src]")]
    .some((element) => isTrackerUrl(element.src));
}

function documentState(): DocumentState {
  // A document that has shown another page may have trackers loading in it,
  // even if none are visible yet: start again in a fresh one.
  if (documentHasShownTrackedRoute()) return "reload";
  // A fresh document should never have them. If it does (e.g. an extension),
  // fail closed rather than reload in a loop.
  if (trackersPresent()) return "blocked";
  return "clean";
}

/** Re-checks whenever scripts, frames or images are added anywhere. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/**
 * Renders the self-assessment only in a document that has never run, or
 * started loading, third-party analytics.
 */
export function TrackerFreeGuard({
  children,
  fallback,
  header,
}: {
  children: ReactNode;
  fallback: ReactNode;
  /** The page header, shown above the notice when the quiz can't start. */
  header?: ReactNode;
}) {
  // null on the server: nothing interactive renders until the browser has checked.
  const state = useSyncExternalStore<DocumentState | null>(subscribe, documentState, () => null);

  useEffect(() => {
    if (state === "reload") {
      window.location.reload();
    }
  }, [state]);

  // QuizExitScript installs the same listener before hydration; this one
  // covers a document where that inline script did not run.
  useEffect(() => {
    if (state !== "clean") return;
    return keepTrackerFreeExitsFullPageLoads(trackerFreePaths);
  }, [state]);

  if (state === "clean") {
    return children;
  }
  if (state === "blocked") {
    return (
      <>
        {header}
        <div className="shell section-space">
          <div role="alert" className="card measure">
            <h2 className="text-2xl font-semibold text-stone-950">The self-assessment can&apos;t start privately</h2>
            <p className="mt-3 max-w-3xl leading-7 text-stone-700">
              Tracking scripts are running in this browser tab, possibly from a browser extension. To keep your answers
              private, the questions are hidden while they are present.
            </p>
            <p className="mt-3 max-w-3xl leading-7 text-stone-700">
              Try opening the self-assessment in a new tab or a private window, or turn off extensions for this site.
            </p>
            <a className="button-primary mt-5 inline-flex" href="/tools/seasonal-color-analysis/quiz" target="_blank" rel="noopener">
              Open in a new tab
            </a>
          </div>
        </div>
      </>
    );
  }
  return fallback;
}
