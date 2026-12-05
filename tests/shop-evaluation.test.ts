import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { describeColor } from "@/lib/color-description";
import { type SeasonSlug, seasonSlugs, seasons } from "@/lib/seasons";
import { getSeasonPalette } from "@/lib/seasons/palette";
import { colourDistance, matchColour } from "@/lib/shop/colour-match";
import { evaluationCatalogue, evaluationSeasons, expectationsVersion } from "@/lib/shop/evaluation/catalogue";
import { writeEvaluationSheet } from "./shop-evaluation-sheet";
import { type Score, evaluateMatcher } from "@/lib/shop/evaluation/evaluate";
import { garmentReferenceVersion, garmentReferences } from "@/lib/shop/garment-references";

const displayHexes = (season: SeasonSlug) => {
  const palette = getSeasonPalette(season);
  return [...palette.bestColors, ...palette.bestNeutrals].map((hex) => hex.toLowerCase());
};

describe("extended garment references (proposal)", () => {
  it("are small, explained and valid", () => {
    for (const season of seasonSlugs) {
      const refs = garmentReferences[season];
      expect(refs.length, season).toBeGreaterThanOrEqual(4);
      expect(refs.length, season).toBeLessThanOrEqual(8);
      for (const ref of refs) {
        expect(ref.hex).toMatch(/^#[0-9a-f]{6}$/);
        expect(ref.why.length, `${season} ${ref.name}`).toBeGreaterThan(10);
        // Not a duplicate of a display swatch.
        expect(Math.min(...displayHexes(season).map((hex) => colourDistance(hex, ref.hex))), `${season} ${ref.name}`).toBeGreaterThan(1);
      }
    }
  });

  it("leave the palette guides' 15 display swatches unchanged", () => {
    for (const season of seasonSlugs) expect(displayHexes(season)).toHaveLength(15);
  });

  it("do not leak into opposite seasons", () => {
    const opposites: [SeasonSlug, SeasonSlug][] = [
      ["warm-spring", "cool-winter"],
      ["cool-winter", "warm-spring"],
      ["light-spring", "deep-winter"],
      ["deep-winter", "light-spring"],
      ["warm-autumn", "cool-summer"],
      ["cool-summer", "warm-autumn"],
      ["soft-summer", "clear-spring"],
      ["clear-winter", "soft-autumn"],
    ];
    // Known leaks, pinned and listed for review in SHOP-GARMENT-REFERENCES.md:
    // very light neutrals are where seasons overlap most, and Clear Spring's
    // "light warm grey" has too faint a tint to read as warm.
    const knownLeaks: Record<string, string[]> = {
      "light-spring<deep-winter": ["optic white"],
      "cool-summer<warm-autumn": ["cream"],
      "soft-summer<clear-spring": ["light warm grey"],
    };
    for (const [judge, source] of opposites) {
      const leaked = garmentReferences[source].filter((ref) => matchColour(judge, ref.hex, 1, "main", { references: "extended" }).ok);
      expect(leaked.map((ref) => ref.name), `${judge} accepting ${source} references`).toEqual(knownLeaks[`${judge}<${source}`] ?? []);
    }
  });
});

describe("evaluation catalogue", () => {
  it("has 30–50 variants across contrasting seasons, with positives and negatives for each", () => {
    expect(evaluationCatalogue.length).toBeGreaterThanOrEqual(30);
    expect(evaluationCatalogue.length).toBeLessThanOrEqual(50);
    expect(new Set(evaluationCatalogue.map((v) => v.id)).size).toBe(evaluationCatalogue.length);
    for (const season of evaluationSeasons) {
      const labels = evaluationCatalogue.map((v) => v.expected[season]);
      expect(labels.filter((l) => l === "yes").length, season).toBeGreaterThanOrEqual(6);
      expect(labels.filter((l) => l === "no").length, season).toBeGreaterThanOrEqual(20);
    }
    for (const kind of ["neutral", "near-neutral", "colour", "boundary", "multi-colour"] as const) {
      expect(evaluationCatalogue.some((v) => v.kind === kind), kind).toBe(true);
    }
    // Several colourways of one parent product.
    expect(evaluationCatalogue.filter((v) => v.parent === "crew-sweater").length).toBeGreaterThanOrEqual(10);
  });

  it("keeps the v1 expectations frozen (unchanged since 051c710, before the first run)", () => {
    const hash = createHash("sha256")
      .update(JSON.stringify(evaluationCatalogue.map((v) => [v.id, v.colours, v.expected])))
      .digest("hex");
    expect(expectationsVersion.id).toBe("v1");
    // Changing any colour or label changes this hash. Add a new version instead.
    expect(hash).toBe("185b5e6143672f29d7f5f2060d280ca64e39f22a3d1a4e90c25434a303525bb1");
    expect(evaluationCatalogue).toHaveLength(47);
    const unsure = evaluationCatalogue.flatMap((v) => evaluationSeasons.filter((s) => v.expected[s] === "unsure"));
    expect(unsure).toHaveLength(38);
  });

  it("uses colours that are not copies of any reference", () => {
    for (const variant of evaluationCatalogue) {
      for (const { hex } of variant.colours) {
        for (const season of seasonSlugs) {
          const refs = [...displayHexes(season), ...garmentReferences[season].map((r) => r.hex)];
          expect(refs, `${variant.id} ${season}`).not.toContain(hex.toLowerCase());
        }
      }
    }
  });
});

describe("evaluation results (pinned, so any change to rules or references is deliberate)", () => {
  const display = evaluateMatcher("display");
  const extended = evaluateMatcher("extended");

  it("the extended set improves recall without losing precision", () => {
    expect(extended.overall.recall!).toBeGreaterThan(display.overall.recall!);
    expect(extended.overall.precision!).toBeGreaterThanOrEqual(display.overall.precision!);
  });

  it("matches the recorded figures", () => {
    const pick = ({ tp, fp, fn, tn, review }: Score) => ({ tp, fp, fn, tn, review });
    expect(pick(display.overall)).toEqual({ tp: 26, fp: 5, fn: 16, tn: 103, review: 4 });
    expect(pick(extended.overall)).toEqual({ tp: 37, fp: 5, fn: 5, tn: 103, review: 4 });
  });

  it("writes docs/SHOP-EVALUATION-RESULTS.md when SHOP_EVAL_REPORT=1", () => {
    if (process.env.SHOP_EVAL_REPORT !== "1") return;
    const pct = (value: number | null) => (value === null ? "—" : `${Math.round(value * 100)}%`);
    const scoreRow = (label: string, s: Score) =>
      `| ${label} | ${s.tp} | ${s.fp} | ${s.fn} | ${s.tn} | ${s.unsure} | ${s.review} | ${pct(s.precision)} | ${pct(s.recall)} |`;
    const head = "| | TP | FP | FN | TN | unsure (not scored) | needs review | precision | recall |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |";
    const table = (r: typeof display) =>
      [head, scoreRow("**All four seasons**", r.overall), ...evaluationSeasons.map((s) => scoreRow(seasons[s].name, r.bySeason[s]))].join("\n");
    const errors = (r: typeof display) =>
      r.rows
        .filter((row) => row.outcome === "FP" || row.outcome === "FN")
        .map((row) => `| ${row.outcome} | ${seasons[row.season].name} | ${row.variant.name} (\`${row.variant.colours.map((c) => c.hex).join(" / ")}\`, ${describeColor(row.variant.colours[0].hex)}) | ${row.reason} |`)
        .join("\n");
    const unsure = extended.rows
      .filter((row) => row.outcome === "unsure")
      .map((row) => `${seasons[row.season].name}: ${row.variant.name} → ${row.status}`)
      .join(" · ");

    const doc = `# Shop garment matching — evaluation results

Generated by \`npm run shop:evaluate\`. Do not edit by hand.
Catalogue: ${evaluationCatalogue.length} synthetic variants × ${evaluationSeasons.length} seasons. Expectations: \`${expectationsVersion.id}\` (${expectationsVersion.date}, frozen). References: \`${garmentReferenceVersion}\` (provisional development data). Visual review sheet: \`shop-evaluation-sheet.html\`.

**These are results on a small synthetic set, scored against one reviewer's
expectations. They are not a measure of real-world accuracy.** See
\`SHOP-GARMENT-REFERENCES.md\` for the method and its limitations.

## Display swatches only (current shop behaviour)

${table(display)}

## Display swatches + proposed garment references

${table(extended)}

## Errors with the proposed references

| | Season | Variant | Matcher's reason |
| --- | --- | --- | --- |
${errors(extended)}

## Errors with display swatches only

| | Season | Variant | Matcher's reason |
| --- | --- | --- | --- |
${errors(display)}

## "Unsure" cases (not scored), with the proposed references

${unsure}
`;
    const leakRows = seasonSlugs.map((judge) => {
      const cells = seasonSlugs.map((source) =>
        judge === source
          ? "—"
          : String(garmentReferences[source].filter((ref) => matchColour(judge, ref.hex, 1, "main", { references: "extended" }).ok).length),
      );
      return `| ${seasons[judge].name} | ${cells.join(" | ")} |`;
    });
    const leakTable = [
      `| accepts ↓ / references of → | ${seasonSlugs.map((s) => seasons[s].name).join(" | ")} |`,
      `| --- | ${seasonSlugs.map(() => "---").join(" | ")} |`,
      ...leakRows,
    ].join("\n");

    writeEvaluationSheet(display, extended, path.resolve(import.meta.dirname, "../docs/shop-evaluation-sheet.html"));
    writeFileSync(
      path.resolve(import.meta.dirname, "../docs/SHOP-EVALUATION-RESULTS.md"),
      `${doc}
## How many of each season's proposed references other seasons accept

Neighbouring and sister seasons are expected to share some neutrals. Large
numbers between opposite seasons point to a reference that needs revising.

${leakTable}
`,
    );
  });
});
