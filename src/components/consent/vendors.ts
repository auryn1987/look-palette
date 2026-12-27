import type { ConsentMode } from "@/lib/app-environment";
import { retiredTrackerCookies } from "@/lib/consent";

/**
 * The site token in Cloudflare's Web Analytics snippet. It is public (every
 * page that loads the beacon shows it) and only says which site to count.
 */
export const liveBeaconToken = "c5fd904e23084777ab0609d954bbe2a0";

/** A placeholder for browser tests, which intercept every request to Cloudflare. */
export const mockBeaconToken = "e2emock0000000000000000000000000";

/** The only address whose visits are counted. `www` redirects to it. */
const analyticsHost = "lookpalette.com";

/**
 * The token to load analytics with, or null where they must not load. The
 * production build also runs at other addresses (the Vercel rollback
 * deployment, workers.dev), so the address is checked in the browser. After a
 * rollback, lookpalette.com is still counted.
 */
export function beaconToken(mode: ConsentMode, hostname: string) {
  if (mode === "mock") return mockBeaconToken;
  return mode === "live" && hostname === analyticsHost ? liveBeaconToken : null;
}

const beaconUrl = "https://static.cloudflareinsights.com/beacon.min.js";

/** Whether the beacon has started loading in this document. */
let loaded = false;

export function analyticsLoaded() {
  return loaded;
}

/**
 * Loads Cloudflare Web Analytics, as its manual snippet does. The beacon sets
 * no cookies, uses no browser storage and drops the query string and fragment
 * from the addresses it reports. It follows client-side navigation by itself.
 */
export function loadAnalytics(token: string) {
  if (loaded) return;
  loaded = true;
  const script = document.createElement("script");
  script.type = "module";
  script.src = beaconUrl;
  script.dataset.cfBeacon = JSON.stringify({ token });
  document.head.append(script);
}

/**
 * Stops the beacon sending anything more from this document. It reports page
 * speed as a page is hidden, which includes the reload that follows a
 * withdrawal, but only while its settings exist. The caller must still reload
 * the page, because a loaded script cannot be unloaded.
 */
export function stopAnalytics() {
  // Removing the element's settings covers a beacon that has not run yet.
  document.querySelector("script[data-cf-beacon]")?.remove();
  delete (window as unknown as { __cfBeacon?: unknown }).__cfBeacon;
}

/** Domains a cookie for this host may have been set on: host-only, the host, and each parent. */
function cookieDomains(hostname: string) {
  const labels = hostname.split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i++) {
    domains.push(`; domain=${labels.slice(i).join(".")}`);
  }
  return domains;
}

/**
 * Deletes cookies left on this site by the trackers it used until December
 * 3, 2026. It cannot reach HttpOnly cookies or those on the vendors' domains.
 */
export function removeRetiredTrackerCookies() {
  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0].trim())
    .filter((name) => retiredTrackerCookies.test(name));
  for (const name of names) {
    for (const domain of cookieDomains(window.location.hostname)) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}
