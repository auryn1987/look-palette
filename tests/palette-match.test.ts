import { expect, it } from "vitest";
import { deltaE2000, matchPalette } from "@/lib/palette-match";
import { getPaletteColors, getPaletteSummary } from "@/lib/site-data";

it("matches Sharma's CIEDE2000 reference pairs including zero chroma", () => {
  expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
  expect(deltaE2000([50, 0, 0], [50, -1, 2])).toBeCloseTo(2.3669, 4);
});
it("uses only the displayed palette and featured shades", () => {
  const check = (slug: string, hex: string) =>
    matchPalette(hex, { colors: getPaletteColors(slug, 16), bestColors: getPaletteSummary(slug)!.bestColors })
      .verdict;
  expect(check("light-spring", "#F38667")).toBe("Close match");
  expect(check("soft-summer", "#7F96B2")).toBe("Similar");
  expect(check("warm-autumn", "#7F96B2")).toBe("Not a close match");
});
