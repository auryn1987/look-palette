import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { type SeasonSlug, seasonSlugs } from "@/lib/seasons";
import { getSeasonPalette } from "@/lib/seasons/palette";
import { colourDistance, matchColour, matchVariant, suitableVariants, thresholds } from "@/lib/shop/colour-match";
import { fixtureColours } from "@/lib/shop/fixtures";
import type { ColourEvidence, ProductVariant } from "@/lib/shop/types";

function variant(id: string, colour: ColourEvidence | null, name = id): ProductVariant {
  return { id, productId: "p", merchantColourName: name, options: { Color: name }, colour };
}

function solid(hex: string, name = hex) {
  return variant(name, { colours: [{ hex, coverage: 1 }], source: "curated", reviewedAt: "2026-12-05" }, name);
}

function mixed(colours: [hex: string, coverage: number][], name = "mixed") {
  return variant(
    name,
    { colours: colours.map(([hex, coverage]) => ({ hex, coverage })), source: "curated", reviewedAt: "2026-12-05" },
    name,
  );
}

describe("garment colour matching", () => {
  it("is independent of the assessment's person-classification scoring", () => {
    const source = readFileSync(path.resolve(import.meta.dirname, "../src/lib/shop/colour-match.ts"), "utf8");
    expect(source).not.toMatch(/@\/lib\/assessment|\.\.\/assessment/);
  });

  it("measures OKLab distance ×100, symmetric and zero for identical colours", () => {
    expect(colourDistance("#c6442a", "#c6442a")).toBe(0);
    expect(colourDistance("#000000", "#ffffff")).toBe(100);
    expect(colourDistance("#1f2a44", "#9cc7e8")).toBe(colourDistance("#9cc7e8", "#1f2a44"));
  });

  it("is deterministic", () => {
    const v = mixed([[fixtureColours.Navy, 0.55], [fixtureColours["Optic White"], 0.45]]);
    expect(matchVariant("cool-winter", v)).toEqual(matchVariant("cool-winter", v));
  });

  it("accepts every season's own reference swatches as close matches", () => {
    for (const season of seasonSlugs) {
      const palette = getSeasonPalette(season);
      for (const hex of [...palette.bestColors, ...palette.bestNeutrals]) {
        const match = matchColour(season, hex);
        expect(match.ok, `${season} ${hex}: ${match.reason}`).toBe(true);
        expect(match.nearest?.distance).toBe(0);
      }
    }
  });

  it("keeps opposite seasons apart (regression guard on the thresholds)", () => {
    const shared = (judge: SeasonSlug, source: SeasonSlug) => {
      const palette = getSeasonPalette(source);
      return [...palette.bestColors, ...palette.bestNeutrals].filter((hex) => matchColour(judge, hex).ok).length;
    };
    expect(shared("warm-spring", "cool-winter")).toBe(0);
    expect(shared("cool-winter", "warm-spring")).toBe(0);
    expect(shared("light-spring", "deep-winter")).toBe(0);
    expect(shared("warm-autumn", "cool-summer")).toBeLessThanOrEqual(1);
    expect(shared("soft-summer", "clear-spring")).toBeLessThanOrEqual(3);
  });

  describe("rules, each with its reason", () => {
    it("lightness: rejects colours darker than anything in the palette", () => {
      const match = matchColour("light-spring", fixtureColours.Black);
      expect(match.ok).toBe(false);
      expect(match.reason).toBe("Darker than any colour in the Light Spring palette.");
    });

    it("lightness: rejects colours lighter than anything in the palette", () => {
      expect(matchColour("cool-summer", fixtureColours["Optic White"]).reason).toBe(
        "Lighter than any colour in the Cool Summer palette.",
      );
    });

    it("warmth (hue): a blue-red does not pass for Warm Autumn's orange-red", () => {
      const match = matchColour("warm-autumn", fixtureColours["True Red"]);
      expect(match.ok).toBe(false);
      expect(match.reason).toMatch(/^A different hue from the nearest Warm Autumn colour/);
    });

    it("warmth (neutrals): a bluish charcoal does not pass for a brownish one", () => {
      const match = matchColour("warm-autumn", fixtureColours.Charcoal);
      expect(match.neutral).toBe(true);
      expect(match.ok).toBe(false);
      expect(match.reason).toMatch(/tint leans the opposite way/);
    });

    it("neutrals are compared only with neutral swatches", () => {
      const match = matchColour("soft-summer", fixtureColours["Heather Grey"]);
      expect(match.neutral).toBe(true);
      expect(match.nearest!.hex).toMatch(/^#/);
      const palette = getSeasonPalette("soft-summer");
      expect([...palette.bestNeutrals, ...palette.bestColors].map((h) => h.toLowerCase())).toContain(match.nearest!.hex);
    });

    it("chroma: a clear teal is too vivid for Soft Summer", () => {
      const match = matchColour("soft-summer", "#00a297");
      expect(match.ok).toBe(false);
      expect(match.reason).toMatch(/^More vivid than/);
    });

    it("avoid list: rejects a colour nearer to one the palette avoids", () => {
      const match = matchColour("soft-autumn", fixtureColours["Optic White"]);
      expect(match.ok).toBe(false);
      expect(match.reason).toMatch(/a colour Soft Autumn avoids/);
    });

    it("explains accepted colours by naming the nearest swatch", () => {
      const match = matchColour("warm-autumn", fixtureColours.Oatmeal);
      expect(match.ok).toBe(true);
      expect(match.reason).toMatch(/^Close to .+ in the Warm Autumn neutrals\.$/);
    });
  });

  describe("variants", () => {
    it("never matches on a colour name alone", () => {
      const match = matchVariant("soft-summer", variant("sage", { colours: [], source: "name-only", reviewedAt: "x" }, "Sage"));
      expect(match.status).toBe("needs-review");
      expect(match.reasons[0]).toMatch(/"Sage".*names are not used/);
      expect(matchVariant("soft-summer", variant("unknown", null)).status).toBe("needs-review");
    });

    it("sends prints with no dominant colour to manual review", () => {
      const match = matchVariant("warm-autumn", mixed([["#f26b5b", 0.3], ["#9aab8f", 0.3], ["#f3ecd8", 0.25], ["#1f2a44", 0.15]]));
      expect(match.status).toBe("needs-review");
    });

    it("rejects invalid colour records", () => {
      expect(matchVariant("warm-autumn", mixed([["#b98a55", 0.8], ["#d8ccb4", 0.4]])).status).toBe("needs-review");
      expect(matchVariant("warm-autumn", mixed([["not-a-colour", 1]])).status).toBe("needs-review");
    });

    it("requires every significant colour of a multi-colour garment to match", () => {
      const stripe = mixed([[fixtureColours.Black, 0.55], [fixtureColours["Optic White"], 0.45]], "Black / White");
      const winter = matchVariant("cool-winter", stripe);
      expect(winter.status).toBe("recommended");
      expect(winter.colours.map((c) => c.role)).toEqual(["main", "significant"]);

      const autumn = matchVariant("warm-autumn", stripe);
      expect(autumn.status).toBe("not-recommended");
      expect(autumn.reasons.length).toBeGreaterThanOrEqual(1);
      expect(autumn.reasons[0]).toMatch(/\(\d+%\): /);
    });

    it("ignores small trims and says so", () => {
      const trimmed = mixed([[fixtureColours.Ivory, 0.92], [fixtureColours.Black, 0.08]], "Ivory, black edge");
      const match = matchVariant("light-spring", trimmed);
      expect(match.status).toBe("recommended");
      expect(match.colours[1].role).toBe("ignored");
      expect(match.reasons.at(-1)).toMatch(/Small details under 15%/);
      // The same black as a significant colour would fail.
      expect(matchVariant("light-spring", mixed([[fixtureColours.Ivory, 0.7], [fixtureColours.Black, 0.3]])).status).toBe(
        "not-recommended",
      );
    });

    it("grades close and good matches by the thresholds", () => {
      const palette = getSeasonPalette("warm-autumn");
      expect(matchVariant("warm-autumn", solid(palette.bestColors[0])).tier).toBe("close");
      expect(thresholds.close).toBeLessThan(thresholds.good);
    });

    it("judges each variant only by its own colours: a parent product's other colourways do not count", () => {
      const variants = [solid(fixtureColours.Rust, "Rust"), solid(fixtureColours.Black, "Black")];
      // Rust suits Deep Autumn, Black does not suit Light Spring, regardless of siblings.
      expect(suitableVariants("deep-autumn", variants).map((v) => v.variant.id)).toContain("Rust");
      expect(suitableVariants("light-spring", variants)).toEqual([]);
      expect(suitableVariants("cool-winter", variants).map((v) => v.variant.id)).toEqual(["Black"]);
    });

    // Known limitations, pinned so that any change is deliberate. See
    // docs/SHOP-COLOUR-MATCHING.md: the palette guides' 15 reference swatches
    // are sparse for garments, so some classic garment colours are missed.
    it("known false negatives from sparse reference swatches (navy for Winters, rust for Warm Autumn)", () => {
      expect(matchColour("cool-winter", fixtureColours.Navy).ok).toBe(false);
      expect(matchColour("warm-autumn", fixtureColours.Rust).ok).toBe(false);
      expect(matchColour("warm-autumn", fixtureColours.Olive).ok).toBe(false);
    });

    it("the proposed extended references fill those gaps", () => {
      const extended = { references: "extended" } as const;
      expect(matchColour("cool-winter", fixtureColours.Navy, 1, "main", extended).ok).toBe(true);
      expect(matchColour("warm-autumn", fixtureColours.Rust, 1, "main", extended).ok).toBe(true);
      expect(matchColour("warm-autumn", fixtureColours.Olive, 1, "main", extended).ok).toBe(true);
      // ...and say where the match came from.
      const rust = matchColour("warm-autumn", fixtureColours.Rust, 1, "main", extended);
      expect(rust.nearest?.source).toBe("garment-reference");
      expect(rust.reason).toMatch(/\(a garment reference\)/);
      // The shop default is still the display swatches until the set is approved.
      expect(matchColour("cool-winter", fixtureColours.Navy).ok).toBe(false);
    });

    it("adding references never removes a match (monotonic)", () => {
      const colours = [...Object.values(fixtureColours), ...seasonSlugs.flatMap((s) => getSeasonPalette(s).worstColors)];
      for (const season of seasonSlugs) {
        for (const hex of colours) {
          if (matchColour(season, hex).ok) {
            expect(matchColour(season, hex, 1, "main", { references: "extended" }).ok, `${season} ${hex}`).toBe(true);
          }
        }
      }
    });

    it("warmth: chocolate does not pass for a cool charcoal", () => {
      const match = matchColour("cool-winter", "#4b3123", 1, "main", { references: "extended" });
      expect(match.ok).toBe(false);
    });

    it("orders suitable variants closest first, ties by id", () => {
      const palette = getSeasonPalette("cool-winter");
      const result = suitableVariants("cool-winter", [solid("#1a1a1a", "b"), solid(palette.bestColors[0], "a")]);
      expect(result[0].variant.id).toBe("a");
    });
  });
});
