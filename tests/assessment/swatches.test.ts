import { describe, expect, it } from "vitest";
import { NOT_SURE, comparisons, optionSwatches, questionSwatches, questions } from "@/lib/assessment";

/** OKLCH → sRGB (Björn Ottosson's reference matrices). */
function oklchToSrgb([L, C, h]: readonly [number, number, number]) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const inGamut = linear.every((v) => v >= -0.0005 && v <= 1.0005);
  const rgb = linear.map((v) => {
    const c = Math.min(1, Math.max(0, v));
    return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
  });
  return { rgb, inGamut };
}

function hexToRgb(hex: string) {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

describe("swatch tokens", () => {
  it("refer only to real questions and options", () => {
    for (const [questionId, options] of Object.entries(optionSwatches)) {
      const question = questions.find((q) => q.id === questionId);
      expect(question, questionId).toBeDefined();
      for (const optionId of Object.keys(options)) {
        expect(question!.options.map((o) => o.id), `${questionId}.${optionId}`).toContain(optionId);
      }
    }
    for (const questionId of Object.keys(questionSwatches)) {
      expect(questions.map((q) => q.id)).toContain(questionId);
    }
  });

  it("use valid hex values, and OKLCH definitions render to that hex in gamut", () => {
    const all = [...Object.values(optionSwatches).flatMap((o) => Object.values(o).flat()), ...Object.values(questionSwatches).flat()];
    for (const swatch of all) {
      expect(swatch.hex, swatch.name).toMatch(/^#[0-9A-F]{6}$/);
      if (swatch.oklch) {
        const { rgb, inGamut } = oklchToSrgb(swatch.oklch);
        expect(inGamut, swatch.name).toBe(true);
        hexToRgb(swatch.hex).forEach((channel, i) => expect(Math.abs(channel - rgb[i]), swatch.name).toBeLessThanOrEqual(1));
      }
    }
  });

  it("give every answer on a visual question a swatch, except Not sure and No difference", () => {
    for (const [questionId, options] of Object.entries(optionSwatches)) {
      const question = questions.find((q) => q.id === questionId)!;
      for (const option of question.options) {
        if (option.id === NOT_SURE || option.id === "no_difference") continue;
        expect(options[option.id], `${questionId}.${option.id}`).toBeDefined();
      }
    }
  });

  it("shows each undertone at three depths", () => {
    for (const swatches of Object.values(optionSwatches.skin_undertone)) {
      expect(swatches).toHaveLength(3);
    }
  });
});

describe("comparison pairs", () => {
  it("cover every comparison question that has two sides", () => {
    for (const question of questions.filter((q) => q.kind === "comparison" && q.id !== "saturated_colours")) {
      expect(comparisons[question.id], question.id).toBeDefined();
    }
  });

  it("isolate the declared OKLCH channel: the others match exactly", () => {
    for (const [questionId, spec] of Object.entries(comparisons)) {
      const a = optionSwatches[questionId][spec.a];
      const b = optionSwatches[questionId][spec.b];
      expect(a.length, questionId).toBe(b.length);

      if (spec.varies === "lc") continue; // inherently differs in two channels; see SWATCH-SPEC.md
      a.forEach((swatch, index) => {
        const [la, ca, ha] = swatch.oklch!;
        const [lb, cb, hb] = b[index].oklch!;
        if (spec.varies !== "l") expect(la, `${questionId}[${index}] L`).toBe(lb);
        if (spec.varies !== "c") expect(ca, `${questionId}[${index}] C`).toBe(cb);
        if (spec.varies !== "h" && ca > 0) expect(ha, `${questionId}[${index}] h`).toBe(hb);
        const differs = spec.varies === "l" ? la !== lb : spec.varies === "c" ? ca !== cb : ha !== hb;
        expect(differs, `${questionId}[${index}] ${spec.varies}`).toBe(true);
      });
    }
  });

  it("do not always put the same side under Set A", () => {
    const positiveFirst = Object.entries(comparisons).filter(([questionId, spec]) => {
      const option = questions.find((q) => q.id === questionId)!.options.find((o) => o.id === spec.a)!;
      return option.evidence.find((e) => e.dimension === spec.dimension)!.direction > 0;
    });
    const total = Object.keys(comparisons).length;
    expect(positiveFirst.length).toBeGreaterThanOrEqual(Math.floor(total / 2) - 1);
    expect(positiveFirst.length).toBeLessThanOrEqual(Math.ceil(total / 2) + 1);
  });

  it("matches the declared dimension to the scoring evidence", () => {
    for (const [questionId, spec] of Object.entries(comparisons)) {
      const question = questions.find((q) => q.id === questionId)!;
      for (const id of [spec.a, spec.b]) {
        expect(question.options.find((o) => o.id === id)!.evidence.map((e) => e.dimension), `${questionId}.${id}`).toContain(spec.dimension);
      }
    }
  });
});
