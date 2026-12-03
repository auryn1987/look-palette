import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isAssessmentContinuation, isTrackerFreePath } from "@/lib/analytics-routes";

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

describe("Meta Pixel", () => {
  it("turns automatic configuration off before init", () => {
    const source = readFileSync("src/components/consent/vendors.ts", "utf8");
    const off = source.indexOf('w.fbq("set", "autoConfig", false, ids.metaPixel);');
    expect(off).toBeGreaterThan(-1);
    expect(off).toBeLessThan(source.indexOf('w.fbq("init"'));
  });
});

describe("vendor loading", () => {
  it("happens only in the consent manager, never in server-rendered markup", () => {
    const hosts = /googletagmanager\.com\/gtag\/js|clarity\.ms\/tag|fbevents\.js|facebook\.com\/tr/;
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).map((file) => `src/${file}`);
    const loaders = files.filter((file) => /\.(ts|tsx)$/.test(file) && hosts.test(readFileSync(file, "utf8")));
    expect(loaders).toEqual(["src/components/consent/vendors.ts"]);
  });
});
