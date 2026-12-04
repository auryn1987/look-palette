import { describe, expect, it } from "vitest";
import { questions } from "@/lib/assessment";
import { optionSwatches, questionSwatches } from "@/lib/assessment/swatches";
import { describeColor, hexToOklch } from "@/lib/color-description";

describe("describeColor", () => {
  it.each([
    ["#FF0000", "medium, vivid red"],
    ["#0000FF", "medium, vivid blue"],
    ["#FFA500", "light, vivid orange"],
    ["#8B4513", "medium brown"],
    ["#808080", "mid grey"],
    ["#000000", "black"],
    ["#FFFFFF", "white"],
    ["#F8F1DF", "off-white with a hint of yellow"],
    ["#9AA5AD", "light grey with a hint of blue"],
    ["#D7B355", "light golden yellow"],
    ["#3B2A20", "dark brown"],
  ])("describes %s as %s", (hex, expected) => {
    expect(describeColor(hex)).toBe(expected);
  });

  it("accepts hex without # and in lower case, and rejects anything else", () => {
    expect(describeColor("ff0000")).toBe("medium, vivid red");
    expect(describeColor("#12345")).toBe("unknown color");
    expect(describeColor("red")).toBe("unknown color");
    expect(hexToOklch("#zzzzzz")).toBeNull();
  });

  it("matches the OKLCH values recorded for the comparison swatches", () => {
    for (const options of Object.values(optionSwatches)) {
      for (const swatch of Object.values(options).flat()) {
        if (!swatch.oklch) continue;
        const actual = hexToOklch(swatch.hex)!;
        expect(Math.abs(actual.l - swatch.oklch[0]), swatch.name).toBeLessThan(0.01);
        expect(Math.abs(actual.c - swatch.oklch[1]), swatch.name).toBeLessThan(0.01);
      }
    }
  });

  it("describes every assessment swatch without using an answer's words", () => {
    const all = [...Object.values(optionSwatches).flatMap((options) => Object.values(options).flat()), ...Object.values(questionSwatches).flat()];
    for (const swatch of all) {
      const text = describeColor(swatch.hex);
      expect(text, swatch.name).not.toBe("unknown color");
      expect(text, swatch.name).not.toMatch(/\b(warm|cool|bright|muted|clear|dusty)\b/i);
    }
  });

  it("never uses another option's undertone word for an illustrative swatch", () => {
    const words = ["golden", "ash", "rosy", "pink", "peach", "olive", "neutral", "warm", "cool"];
    for (const questionId of ["hair_colour", "eye_colour", "skin_undertone"]) {
      const question = questions.find((q) => q.id === questionId)!;
      for (const [optionId, swatches] of Object.entries(optionSwatches[questionId])) {
        const label = question.options.find((o) => o.id === optionId)!.label.toLowerCase();
        for (const swatch of swatches) {
          const text = describeColor(swatch.hex);
          for (const word of words) {
            if (new RegExp(`\\b${word}\\b`).test(text)) expect(label, `${swatch.name}: ${text}`).toContain(word);
          }
        }
      }
    }
  });

  it("tells apart the swatches of each pair that differ in hue only", () => {
    expect(describeColor(optionSwatches.followup_hue.peach[0].hex)).not.toBe(describeColor(optionSwatches.followup_hue.rose[0].hex));
    expect(describeColor(optionSwatches.followup_chroma.clear[0].hex)).not.toBe(describeColor(optionSwatches.followup_chroma.dusty[0].hex));
  });
});
