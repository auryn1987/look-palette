import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beaconToken, liveBeaconToken, mockBeaconToken } from "@/components/consent/vendors";
import { isAssessmentContinuation, isTrackerFreePath, isTrackerUrl, trackerGlobals } from "@/lib/analytics-routes";

describe("tracker-free pages", () => {
  it("covers the self-assessment and nothing else", () => {
    expect(isTrackerFreePath("/tools/seasonal-color-analysis/quiz")).toBe(true);
    expect(isTrackerFreePath("/tools/seasonal-color-analysis")).toBe(false);
    expect(isTrackerFreePath("/tools/seasonal-color-analysis/quizzes")).toBe(false);
    expect(isTrackerFreePath("/palettes/soft-summer")).toBe(false);
    expect(isTrackerFreePath("/")).toBe(false);
  });
});

describe("documents that continue the self-assessment", () => {
  const site = "https://lookpalette.com";

  it("covers the result hand-off and any page opened from the quiz", () => {
    expect(isAssessmentContinuation(`${site}/palettes/soft-summer?from=assessment`, "")).toBe(true);
    expect(isAssessmentContinuation(`${site}/palettes/soft-summer?from=assessment`, `${site}/`)).toBe(true);
    expect(isAssessmentContinuation(`${site}/palettes`, `${site}/tools/seasonal-color-analysis/quiz?mode=quick`)).toBe(true);
    expect(isAssessmentContinuation(`${site}/tools/seasonal-color-analysis`, `${site}/tools/seasonal-color-analysis/quiz`)).toBe(true);
  });

  it("does not cover ordinary visits", () => {
    expect(isAssessmentContinuation(`${site}/palettes/soft-summer`, "")).toBe(false);
    expect(isAssessmentContinuation(`${site}/palettes/soft-summer`, `${site}/palettes`)).toBe(false);
    expect(isAssessmentContinuation(`${site}/palettes/soft-summer?from=share`, "")).toBe(false);
    expect(isAssessmentContinuation(`${site}/palettes`, "https://example.com/tools/seasonal-color-analysis/quiz")).toBe(false);
    expect(isAssessmentContinuation(`${site}/palettes`, "not a url")).toBe(false);
  });
});

describe("tracker detection", () => {
  it("recognises Cloudflare Web Analytics, so the self-assessment never starts beside it", () => {
    expect(trackerGlobals).toContain("__cfBeacon");
    expect(isTrackerUrl("https://static.cloudflareinsights.com/beacon.min.js")).toBe(true);
    expect(isTrackerUrl("https://cloudflareinsights.com/cdn-cgi/rum")).toBe(true);
    expect(isTrackerUrl("https://notcloudflareinsights.com/beacon.min.js")).toBe(false);
  });
});

describe("vendor loading", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => `src/${file}`)
    .filter((file) => /\.(ts|tsx)$/.test(file));
  const containing = (pattern: RegExp) => files.filter((file) => pattern.test(readFileSync(file, "utf8")));

  it("happens only in the consent manager, never in server-rendered markup", () => {
    expect(containing(/beacon\.min\.js/)).toEqual(["src/components/consent/vendors.ts"]);
  });

  it("includes none of the retired trackers", () => {
    expect(containing(/googletagmanager\.com\/gtag\/js|clarity\.ms\/tag|fbevents\.js|facebook\.com\/tr/)).toEqual([]);
    expect(containing(/G-VH7XSDP7VY|yb7mjs8mzh|930663906200948/)).toEqual([]);
  });
});

describe("where analytics may load", () => {
  it("is lookpalette.com only, on a live build", () => {
    expect(beaconToken("live", "lookpalette.com")).toBe(liveBeaconToken);
    for (const host of [
      "www.lookpalette.com",
      "look-palette.vercel.app",
      "look-palette-staging.example.workers.dev",
      "lookpalette.com.example.com",
      "notlookpalette.com",
      "localhost",
      "",
    ]) {
      expect(beaconToken("live", host), host).toBeNull();
    }
  });

  it("is nowhere on staging, previews or while suspended", () => {
    expect(beaconToken("inert", "lookpalette.com")).toBeNull();
    expect(beaconToken("off", "lookpalette.com")).toBeNull();
  });

  it("uses only the placeholder token in browser tests", () => {
    expect(beaconToken("mock", "localhost")).toBe(mockBeaconToken);
    expect(beaconToken("mock", "lookpalette.com")).toBe(mockBeaconToken);
  });
});
