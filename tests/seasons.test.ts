import { describe, expect, it } from "vitest";
import * as assessment from "@/lib/assessment";
// White-box import: the profiles are internal to the assessment module.
import { personProfiles } from "@/lib/assessment/profiles";
import { heroSeasonalPalettes } from "@/lib/data/heroSeasonalPalettes";
import { paletteDetails } from "@/lib/data/paletteDetails";
import { isSeasonSlug, seasonSlugs, seasons, wheelNeighbours } from "@/lib/seasons";
import { getSeasonPalette } from "@/lib/seasons/palette";

describe("shared season identity", () => {
  it("matches the slugs and names of the existing palette data", () => {
    const heroes = heroSeasonalPalettes.flatMap((family) => family.subtypes);

    expect([...seasonSlugs].sort()).toEqual(Object.keys(paletteDetails).sort());
    expect([...seasonSlugs].sort()).toEqual(heroes.map((palette) => palette.slug).sort());

    for (const slug of seasonSlugs) {
      expect(seasons[slug].slug).toBe(slug);
      expect(seasons[slug].name).toBe(paletteDetails[slug].name);
      expect(seasons[slug].family).toBe(paletteDetails[slug].season.toLowerCase());
    }
  });

  it("pairs each season with a sister in another family that shares its dominant", () => {
    for (const slug of seasonSlugs) {
      const sister = seasons[seasons[slug].sister];
      expect(sister.sister).toBe(slug);
      expect(sister.dominant).toBe(seasons[slug].dominant);
      expect(sister.family).not.toBe(seasons[slug].family);
    }
  });

  it("has a closed wheel where neighbours are mutual", () => {
    for (const slug of seasonSlugs) {
      const [before, after] = wheelNeighbours(slug);
      expect(wheelNeighbours(after)[0]).toBe(slug);
      expect(wheelNeighbours(before)[1]).toBe(slug);
    }
  });

  it("exposes palette swatches for every season", () => {
    for (const slug of seasonSlugs) {
      const palette = getSeasonPalette(slug);
      for (const list of [palette.bestColors, palette.bestNeutrals, palette.worstColors]) {
        expect(list.length).toBeGreaterThan(0);
        for (const hex of list) expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it("validates slugs", () => {
    expect(isSeasonSlug("soft-summer")).toBe(true);
    expect(isSeasonSlug("Soft Summer")).toBe(false);
  });
});

describe("assessment person profiles", () => {
  it("define all 12 seasons on four dimensions within −1..1", () => {
    expect(Object.keys(personProfiles).sort()).toEqual([...seasonSlugs].sort());
    for (const profile of Object.values(personProfiles)) {
      expect(Object.keys(profile).sort()).toEqual(["chroma", "contrast", "hue", "value"]);
      for (const value of Object.values(profile)) expect(Math.abs(value)).toBeLessThanOrEqual(1);
    }
  });

  it("put each season's dominant characteristic at the extreme (±1)", () => {
    const dominantAxis = { light: ["value", -1], deep: ["value", 1], warm: ["hue", 1], cool: ["hue", -1], soft: ["chroma", -1], clear: ["chroma", 1] } as const;

    for (const slug of seasonSlugs) {
      const [axis, extreme] = dominantAxis[seasons[slug].dominant];
      expect(personProfiles[slug][axis], slug).toBe(extreme);
    }
  });

  it("are not part of the public assessment API", () => {
    expect(Object.keys(assessment)).not.toContain("personProfiles");
  });

  it("are not imported by anything outside the assessment module", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const root = path.resolve(import.meta.dirname, "..", "src");
    const importers = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(ts|tsx)$/.test(entry.name))
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((file) => !file.includes(`${path.sep}lib${path.sep}assessment${path.sep}`))
      .filter((file) => /personProfiles|assessment\/profiles/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));

    expect(importers).toEqual([]);
  });
});
