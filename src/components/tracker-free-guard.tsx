"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { trackerGlobals } from "@/lib/analytics-routes";

const noSubscription = () => () => {};

function trackersLoaded() {
  return trackerGlobals.some((name) => name in window);
}

function cameFromReload() {
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return entry?.type === "reload";
}

/**
 * Renders `children` only in a document without analytics. Analytics scripts
 * keep running after client-side navigation, so arriving from another page
 * can bring them along; in that case the page reloads once, and the
 * `AnalyticsGate` keeps them out of the fresh document.
 */
export function TrackerFreeGuard({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  // null on the server: nothing is rendered until the browser has checked.
  const state = useSyncExternalStore(
    noSubscription,
    () => (trackersLoaded() && !cameFromReload() ? "reload" : "clean"),
    () => null,
  );

  useEffect(() => {
    if (state === "reload") window.location.reload();
  }, [state]);

  return state === "clean" ? children : fallback;
}
