/**
 * Visitor consent for optional tracking, stored in this browser only.
 *
 * - `analytics`: Google Analytics 4 and Microsoft Clarity.
 * - `advertising`: the Meta Pixel.
 *
 * Anything that is not a valid, current record reads as "no choice yet",
 * which loads nothing. Bump `CONSENT_VERSION` whenever the categories or the
 * vendors in them change, so every visitor is asked again.
 */

export const CONSENT_STORAGE_KEY = "lookpalette.consent";
export const CONSENT_VERSION = 1;
/** A choice is asked for again after this long. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
/** Clock-skew allowance for a record dated slightly in the future. */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

export type ConsentCategory = "analytics" | "advertising";
export const consentCategories: readonly ConsentCategory[] = ["analytics", "advertising"];

export type ConsentChoice = Record<ConsentCategory, boolean>;

export interface StoredConsent extends ConsentChoice {
  version: typeof CONSENT_VERSION;
  updatedAt: string;
}

export const acceptAll: ConsentChoice = { analytics: true, advertising: true };
export const rejectAll: ConsentChoice = { analytics: false, advertising: false };

export function parseConsent(raw: string | null | undefined, now: number = Date.now()): StoredConsent | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort().join(",");
  if (keys !== "advertising,analytics,updatedAt,version") return null;
  if (record.version !== CONSENT_VERSION) return null;
  if (typeof record.analytics !== "boolean" || typeof record.advertising !== "boolean") return null;
  if (typeof record.updatedAt !== "string") return null;
  const updated = Date.parse(record.updatedAt);
  if (Number.isNaN(updated) || updated > now + FUTURE_TOLERANCE_MS || now - updated > CONSENT_MAX_AGE_MS) return null;
  return {
    version: CONSENT_VERSION,
    analytics: record.analytics,
    advertising: record.advertising,
    updatedAt: record.updatedAt,
  };
}

export function serializeConsent(choice: ConsentChoice, now: number = Date.now()) {
  const record: StoredConsent = {
    version: CONSENT_VERSION,
    analytics: choice.analytics,
    advertising: choice.advertising,
    updatedAt: new Date(now).toISOString(),
  };
  return JSON.stringify(record);
}

/**
 * First-party cookies each category's vendors set on this site. They are
 * removed whenever their category is not consented. Cookies the vendors set
 * on their own domains (e.g. clarity.ms, facebook.com) cannot be removed by
 * this site; visitors have to clear those in their browser.
 */
export const firstPartyCookies: Record<ConsentCategory, RegExp> = {
  analytics: /^(_ga|_ga_[A-Z0-9]+|_gid|_gat|_gat_.+|_clck|_clsk)$/,
  advertising: /^(_fbp|_fbc)$/,
};
