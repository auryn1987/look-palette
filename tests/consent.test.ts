import { describe, expect, it } from "vitest";
import {
  CONSENT_MAX_AGE_MS,
  CONSENT_VERSION,
  acceptAll,
  firstPartyCookies,
  parseConsent,
  rejectAll,
  serializeConsent,
} from "@/lib/consent";

const now = Date.parse("2026-12-04T00:00:00.000Z");
const record = (fields: Record<string, unknown>) =>
  JSON.stringify({ version: CONSENT_VERSION, analytics: true, advertising: false, updatedAt: "2026-12-01T00:00:00.000Z", ...fields });

describe("parseConsent", () => {
  it("round-trips a saved choice", () => {
    expect(parseConsent(serializeConsent(acceptAll, now), now)).toMatchObject({ ...acceptAll, version: CONSENT_VERSION });
    expect(parseConsent(serializeConsent(rejectAll, now), now)).toMatchObject(rejectAll);
    expect(parseConsent(record({}), now)).toMatchObject({ analytics: true, advertising: false });
  });

  it.each([
    ["missing", null],
    ["empty", ""],
    ["not JSON", "{yes"],
    ["JSON null", "null"],
    ["an array", "[true,true]"],
    ["a bare boolean", "true"],
    ["an older version", record({ version: 0 })],
    ["a newer version", record({ version: CONSENT_VERSION + 1 })],
    ["a version string", record({ version: "1" })],
    ["a non-boolean category", record({ analytics: "yes" })],
    ["a missing category", JSON.stringify({ version: CONSENT_VERSION, analytics: true, updatedAt: "2026-12-01T00:00:00.000Z" })],
    ["an unknown extra field", record({ marketing: true })],
    ["an unparseable date", record({ updatedAt: "yesterday" })],
    ["a date far in the future", record({ updatedAt: "2027-06-01T00:00:00.000Z" })],
    ["a choice older than its maximum age", record({ updatedAt: new Date(now - CONSENT_MAX_AGE_MS - 1).toISOString() })],
  ])("treats %s as no choice", (_, raw) => {
    expect(parseConsent(raw, now)).toBeNull();
  });
});

describe("first-party cookie patterns", () => {
  it("cover each category's vendor cookies and nothing else", () => {
    for (const name of ["_ga", "_ga_VH7XSDP7VY", "_gid", "_gat", "_gat_UA1", "_clck", "_clsk"]) {
      expect(firstPartyCookies.analytics.test(name), name).toBe(true);
      expect(firstPartyCookies.advertising.test(name), name).toBe(false);
    }
    for (const name of ["_fbp", "_fbc"]) {
      expect(firstPartyCookies.advertising.test(name), name).toBe(true);
      expect(firstPartyCookies.analytics.test(name), name).toBe(false);
    }
    for (const name of ["lookpalette.consent", "_vercel_jwt", "__vercel_live_token", "_gallery", "session"]) {
      expect(firstPartyCookies.analytics.test(name), name).toBe(false);
      expect(firstPartyCookies.advertising.test(name), name).toBe(false);
    }
  });
});
