import type { ConsentCategory } from "@/lib/consent";
import { firstPartyCookies } from "@/lib/consent";

export interface VendorIds {
  ga4: string;
  clarity: string;
  metaPixel: string;
}

export const liveVendorIds: VendorIds = {
  ga4: "G-VH7XSDP7VY",
  clarity: "yb7mjs8mzh",
  metaPixel: "930663906200948",
};

/** Placeholder ids for browser tests, which intercept every vendor request. */
export const mockVendorIds: VendorIds = {
  ga4: "G-E2EMOCK000",
  clarity: "e2emock000",
  metaPixel: "000000000000000",
};

type Queue = ((...args: unknown[]) => void) & { q?: IArguments[] };
type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: IArguments[];
  push: Fbq;
  loaded: boolean;
  version: string;
};
type VendorWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: Queue;
  fbq?: Fbq;
  _fbq?: Fbq;
};

const vendorWindow = () => window as unknown as VendorWindow;

/** Categories whose vendors have started loading in this document. */
const loaded = new Set<ConsentCategory>();

export function loadedCategories(): ReadonlySet<ConsentCategory> {
  return loaded;
}

function addScript(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}

/** GA4 and Clarity. Advertising features stay denied: they belong to no category here. */
function loadAnalytics(ids: VendorIds) {
  const w = vendorWindow();
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // gtag.js requires the arguments object itself, not an array.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  w.gtag("js", new Date());
  w.gtag("config", ids.ga4, { allow_google_signals: false, allow_ad_personalization_signals: false });
  addScript(`https://www.googletagmanager.com/gtag/js?id=${ids.ga4}`);

  // The vendor snippets queue the arguments object; their loaders replay it.
  const clarity = function () {
    // eslint-disable-next-line prefer-rest-params
    (clarity.q = clarity.q || []).push(arguments);
  } as Queue;
  w.clarity = w.clarity || clarity;
  w.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
  addScript(`https://www.clarity.ms/tag/${ids.clarity}`);
}

/** The Meta Pixel, with automatic configuration off (it sent form field ids on every button click). */
function loadAdvertising(ids: VendorIds) {
  const w = vendorWindow();
  if (!w.fbq) {
    const fbq = function () {
      // eslint-disable-next-line prefer-rest-params
      if (fbq.callMethod) fbq.callMethod(...Array.from(arguments));
      // eslint-disable-next-line prefer-rest-params
      else fbq.queue.push(arguments);
    } as Fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    w.fbq = fbq;
    w._fbq = w._fbq || fbq;
  }
  w.fbq("consent", "grant");
  w.fbq("set", "autoConfig", false, ids.metaPixel);
  w.fbq("init", ids.metaPixel);
  w.fbq("track", "PageView");
  addScript("https://connect.facebook.net/en_US/fbevents.js");
}

export function loadCategory(category: ConsentCategory, ids: VendorIds) {
  if (loaded.has(category)) return;
  loaded.add(category);
  if (category === "analytics") loadAnalytics(ids);
  else loadAdvertising(ids);
}

/**
 * Asks a category's vendors to stop, using their documented controls. None of
 * them unloads its script, and Clarity keeps running cookie-less after
 * consent is denied, so the caller must reload the page afterwards.
 */
export function revokeCategory(category: ConsentCategory, ids: VendorIds) {
  const w = vendorWindow();
  if (category === "analytics") {
    (w as unknown as Record<string, unknown>)[`ga-disable-${ids.ga4}`] = true;
    w.gtag?.("consent", "update", { analytics_storage: "denied" });
    // Clarity documents that this deletes its cookies and ends the session.
    w.clarity?.("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
  } else {
    w.fbq?.("consent", "revoke");
  }
  removeCookies(category);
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
 * Deletes this category's first-party cookies that this page can see. It
 * cannot reach HttpOnly cookies or cookies on the vendors' own domains.
 */
export function removeCookies(category: ConsentCategory) {
  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0].trim())
    .filter((name) => firstPartyCookies[category].test(name));
  for (const name of names) {
    for (const domain of cookieDomains(window.location.hostname)) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}
