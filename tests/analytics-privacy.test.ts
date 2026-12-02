import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isTrackerFreePath } from "@/lib/analytics-routes";

describe("tracker-free pages", () => {
  it("covers the self-assessment and nothing else", () => {
    expect(isTrackerFreePath("/tools/seasonal-color-analysis/quiz")).toBe(true);
    expect(isTrackerFreePath("/tools/seasonal-color-analysis")).toBe(false);
    expect(isTrackerFreePath("/tools/seasonal-color-analysis/quizzes")).toBe(false);
    expect(isTrackerFreePath("/palettes/soft-summer")).toBe(false);
    expect(isTrackerFreePath("/")).toBe(false);
  });
});

describe("Meta Pixel", () => {
  it("turns automatic configuration off before init", () => {
    const source = readFileSync("src/components/analytics-scripts.tsx", "utf8");
    const off = source.indexOf("fbq('set', 'autoConfig', false, '930663906200948');");
    expect(off).toBeGreaterThan(-1);
    expect(off).toBeLessThan(source.indexOf("fbq('init'"));
  });
});
