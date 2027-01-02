"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const currentYear = () => new Date().getFullYear();

/**
 * Most pages are prerendered, so a year computed on the server stays at the
 * year of the last release. This starts from that year (`renderedYear`, so
 * hydration matches) and then shows the visitor's current year.
 */
export function CopyrightYear({ renderedYear }: { renderedYear: number }) {
  return useSyncExternalStore(subscribe, currentYear, () => renderedYear);
}
