"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isTrackerFreePath } from "@/lib/analytics-routes";

let trackedRouteShown = false;

/**
 * Whether this document has shown any page that may load analytics. Scripts
 * loaded there keep running after client-side navigation, whether or not they
 * have finished loading, so such a document is never clean again.
 */
export function documentHasShownTrackedRoute() {
  return trackedRouteShown;
}

/** Rendered by the root layout on every page. */
export function DocumentRouteLog() {
  const pathname = usePathname();

  useEffect(() => {
    if (!isTrackerFreePath(pathname)) {
      trackedRouteShown = true;
    }
  }, [pathname]);

  return null;
}
