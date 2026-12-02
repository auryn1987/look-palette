"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { documentHasShownTrackedRoute } from "@/components/document-route-log";
import { isTrackerFreePath, isTrackerUrl, trackerGlobals } from "@/lib/analytics-routes";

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
 * Leaving the self-assessment for any other page is a full page load, so
 * analytics never load into a document that has shown answers. Runs in the
 * capture phase on window, before React's handlers, so the browser follows
 * the link natively.
 */
function onLinkClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") || (link.target && link.target !== "_self")) {
    return;
  }
  const url = new URL(link.href);
  if (url.origin === window.location.origin && !isTrackerFreePath(url.pathname)) {
    event.stopPropagation();
  }
}

/**
 * Renders the self-assessment only in a document that has never run, or
 * started loading, third-party analytics.
 */
export function TrackerFreeGuard({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  // null on the server: nothing interactive renders until the browser has checked.
  const state = useSyncExternalStore<DocumentState | null>(subscribe, documentState, () => null);

  useEffect(() => {
    if (state === "reload") {
      window.location.reload();
    }
  }, [state]);

  useEffect(() => {
    if (state !== "clean") return;
    window.addEventListener("click", onLinkClick, true);
    return () => window.removeEventListener("click", onLinkClick, true);
  }, [state]);

  if (state === "clean") {
    return children;
  }
  if (state === "blocked") {
    return (
      <div role="alert" className="surface rounded-4xl p-6 sm:p-8">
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
    );
  }
  return fallback;
}
