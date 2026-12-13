import { describe, expect, it } from "vitest";
// White-box import, used only to cross-check signs; the comparison code never reads it.
import { personProfiles } from "@/lib/assessment/profiles";
import { paletteDetails } from "@/lib/data/paletteDetails";
import {
  PALETTE_CARD_HEIGHT,
  PALETTE_CARD_WIDTH,
  drawPaletteCard,
  paletteCardFilename,
} from "@/lib/palette-image";
import { isSeasonSlug, paletteGuidePath, seasonSlugs, seasons, wheelNeighbours } from "@/lib/seasons";
import { paletteSizes } from "@/lib/site-data";
import {
  distinguishingCharacteristic,
  paletteAxes,
  paletteCharacteristics,
  relatedSeasons,
} from "@/lib/seasons/compare";

describe("palette characteristics", () => {
  it("gives every season a distinct set, with its dominant at the extreme", () => {
    const keys = seasonSlugs.map((slug) => JSON.stringify(paletteCharacteristics(slug)));
    expect(new Set(keys).size).toBe(12);

    for (const slug of seasonSlugs) {
      const levels = Object.values(paletteCharacteristics(slug)).map(Math.abs);
      expect(levels.filter((level) => level === 2)).toHaveLength(1);
    }
  });

  it("agrees in sign with the assessment profiles wherever a profile is not neutral", () => {
    const profileKey = { undertone: "hue", depth: "value", clarity: "chroma" } as const;
    for (const slug of seasonSlugs) {
      const characteristics = paletteCharacteristics(slug);
      for (const axis of paletteAxes) {
        const profile = personProfiles[slug][profileKey[axis]];
        if (profile !== 0) expect(Math.sign(characteristics[axis]), `${slug} ${axis}`).toBe(Math.sign(profile));
      }
    }
  });
});

describe("distinguishing characteristic", () => {
  it.each([
    ["light-spring", "light-summer", "undertone"],
    ["soft-summer", "soft-autumn", "undertone"],
    ["clear-winter", "clear-spring", "undertone"],
    ["deep-autumn", "deep-winter", "undertone"],
    ["warm-spring", "warm-autumn", "clarity"],
    ["cool-summer", "cool-winter", "clarity"],
  ] as const)("%s vs %s differ most on %s", (a, b, axis) => {
    expect(distinguishingCharacteristic(a, b).axis).toBe(axis);
  });

  it("prefers the first season's dominant when gaps are equal", () => {
    expect(distinguishingCharacteristic("soft-summer", "cool-summer").axis).toBe("clarity");
    expect(distinguishingCharacteristic("cool-summer", "soft-summer").axis).toBe("undertone");
  });

  it("describes both seasons in a direction-correct sentence", () => {
    expect(distinguishingCharacteristic("warm-spring", "warm-autumn").summary).toBe(
      "Warm Spring's colors are brighter, while Warm Autumn's are softer.",
    );
    expect(distinguishingCharacteristic("light-summer", "light-spring").summary).toBe(
      "Light Summer's colors are cooler, while Light Spring's are warmer.",
    );
  });

  it("finds a non-zero difference for every pair", () => {
    for (const a of seasonSlugs) {
      for (const b of seasonSlugs) {
        if (a === b) continue;
        const { axis } = distinguishingCharacteristic(a, b);
        expect(paletteCharacteristics(a)[axis]).not.toBe(paletteCharacteristics(b)[axis]);
      }
    }
  });

  it("offers the sister and both wheel neighbours as related seasons", () => {
    for (const slug of seasonSlugs) {
      expect(relatedSeasons(slug)).toEqual([seasons[slug].sister, ...wheelNeighbours(slug)]);
      expect(relatedSeasons(slug)).not.toContain(slug);
    }
  });
});

describe("guide links", () => {
  it("carry only the slug, plus an origin marker when asked", () => {
    expect(paletteGuidePath("soft-summer")).toBe("/palettes/soft-summer");
    expect(paletteGuidePath("soft-summer", { fromAssessment: true })).toBe("/palettes/soft-summer?from=assessment");
    for (const slug of seasonSlugs) {
      const url = new URL(paletteGuidePath(slug, { fromAssessment: true }), "https://lookpalette.com");
      expect([...url.searchParams.keys()]).toEqual(["from"]);
      expect(isSeasonSlug(url.pathname.split("/").at(-1)!)).toBe(true);
    }
  });
});

describe("palette card", () => {
  it("draws every best colour and neutral and the season name", () => {
    const fills: string[] = [];
    const texts: string[] = [];
    let fillStyle = "";
    const context = {
      set fillStyle(value: string) {
        fillStyle = value;
      },
      get fillStyle() {
        return fillStyle;
      },
      strokeStyle: "",
      lineWidth: 0,
      font: "",
      textAlign: "left",
      fillRect: () => fills.push(fillStyle),
      strokeRect: () => {},
      fillText: (text: string) => texts.push(text),
      measureText: (text: string) => ({ width: text.length * 15 }),
    } as unknown as CanvasRenderingContext2D;

    const detail = paletteDetails["soft-summer"];
    drawPaletteCard(context, {
      slug: "soft-summer",
      name: detail.name,
      subtitle: detail.subtitle,
      bestColors: detail.bestColors,
      bestNeutrals: detail.bestNeutrals,
    });

    for (const color of [...detail.bestColors, ...detail.bestNeutrals]) {
      expect(fills).toContain(color);
      expect(texts).toContain(color.toUpperCase());
    }
    expect(texts).toContain("Soft Summer");
    expect(texts).toContain("lookpalette.com/palettes/soft-summer");
    expect(PALETTE_CARD_WIDTH / PALETTE_CARD_HEIGHT).toBe(0.8);
    expect(paletteCardFilename("soft-summer")).toBe("look-palette-soft-summer.png");
  });

  // 20 and 18 are not multiples of their column count, so the last row is
  // partial. Every swatch and hex code must still sit above the footer.
  it.each([...paletteSizes, 20, 18])("fits all %i guide colours in order inside the card", (length) => {
    const swatches: { color: string; x: number; y: number; width: number; height: number }[] = [];
    const labels: { text: string; y: number }[] = [];
    let fillStyle = "";
    const context = {
      set fillStyle(value: string) {
        fillStyle = value;
      },
      get fillStyle() {
        return fillStyle;
      },
      strokeStyle: "",
      lineWidth: 0,
      font: "",
      textAlign: "left",
      fillRect: (x: number, y: number, width: number, height: number) =>
        swatches.push({ color: fillStyle, x, y, width, height }),
      strokeRect: () => {},
      fillText: (text: string, _x: number, y: number) => labels.push({ text, y }),
      measureText: (text: string) => ({ width: text.length * 15 }),
    } as unknown as CanvasRenderingContext2D;

    const colors = Array.from({ length }, (_, i) => `#${(i + 1).toString(16).padStart(6, "0")}`);
    drawPaletteCard(context, { slug: "soft-summer", name: "Soft Summer", colors });

    const drawn = swatches.slice(1); // The first fill is the background.
    expect(drawn.map(({ color }) => color)).toEqual(colors);
    const hexLabels = labels.filter(({ text }) => text.startsWith("#"));
    expect(hexLabels.map(({ text }) => text)).toEqual(colors.map((color) => color.toUpperCase()));

    // The site address is drawn 70px above the bottom at 26px.
    const footerTop = PALETTE_CARD_HEIGHT - 70 - 26;
    for (const swatch of drawn) {
      expect(swatch.x).toBeGreaterThanOrEqual(0);
      expect(swatch.x + swatch.width).toBeLessThanOrEqual(PALETTE_CARD_WIDTH);
      expect(swatch.height).toBeGreaterThan(0);
      expect(swatch.y + swatch.height).toBeLessThan(footerTop);
    }
    for (const { y } of hexLabels) expect(y).toBeLessThan(footerTop);

    // Row by row, left to right, without overlapping.
    for (const [index, swatch] of drawn.entries()) {
      const previous = drawn[index - 1];
      if (!previous) continue;
      const sameRow = swatch.y === previous.y;
      expect(sameRow ? swatch.x >= previous.x + previous.width : swatch.y >= previous.y + previous.height).toBe(true);
    }
  });
});
