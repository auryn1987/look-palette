/**
 * Visitor consent for optional analytics (Cloudflare Web Analytics), stored in
 * this browser only.
 *
 * Anything that is not a valid, current record reads as "no choice yet",
 * which loads nothing. Bump `CONSENT_VERSION` whenever what is being asked for
 * changes, so every visitor is asked again. Version 1 covered Google Analytics,
 * Microsoft Clarity and the Meta Pixel.
 */

export const CONSENT_STORAGE_KEY = "lookpalette.consent";
export const CONSENT_VERSION = 2;
/** A choice is asked for again after this long. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
/** Clock-skew allowance for a record dated slightly in the future. */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

export interface ConsentChoice {
  analytics: boolean;
}

export interface StoredConsent extends ConsentChoice {
  version: typeof CONSENT_VERSION;
  updatedAt: string;
}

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
  if (keys !== "analytics,updatedAt,version") return null;
  if (record.version !== CONSENT_VERSION) return null;
  if (typeof record.analytics !== "boolean") return null;
  if (typeof record.updatedAt !== "string") return null;
  const updated = Date.parse(record.updatedAt);
  if (Number.isNaN(updated) || updated > now + FUTURE_TOLERANCE_MS || now - updated > CONSENT_MAX_AGE_MS) return null;
  return {
    version: CONSENT_VERSION,
    analytics: record.analytics,
    updatedAt: record.updatedAt,
  };
}

export function serializeConsent(choice: ConsentChoice, now: number = Date.now()) {
  const record: StoredConsent = {
    version: CONSENT_VERSION,
    analytics: choice.analytics,
    updatedAt: new Date(now).toISOString(),
  };
  return JSON.stringify(record);
}

/**
 * First-party cookies set by Google Analytics, Microsoft Clarity and the Meta
 * Pixel before they were removed. Cloudflare Web Analytics sets none.
 */
export const retiredTrackerCookies = /^(_ga|_ga_[A-Z0-9]+|_gid|_gat|_gat_.+|_clck|_clsk|_fbp|_fbc)$/;
