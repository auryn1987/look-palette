import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type Answers,
  type AssessmentResult,
  type DimensionSummaries,
  MAX_FOLLOW_UPS,
  NOT_SURE,
  assess,
  comprehensiveQuestionIds,
  decide,
  dimensions,
  followUpQuestionIds,
  nextFollowUp,
  questions,
  quickQuestionIds,
  rankSeasons,
  thresholds,
} from "@/lib/assessment";
// White-box import: the profiles are internal to the assessment module.
import { personProfiles } from "@/lib/assessment/profiles";
import { type SeasonSlug, seasonSlugs } from "@/lib/seasons";
import { canonical, comprehensive, mixed, pick, quick } from "./fixtures";

/** Every season the result puts in front of the user. */
function suggested(result: AssessmentResult): SeasonSlug[] {
  return [
    ...(result.primary ? [result.primary] : []),
    ...result.tied,
    ...result.alternatives.map(({ season }) => season),
  ];
}

function allNotSure(ids: readonly string[]): Answers {
  return Object.fromEntries(ids.map((id) => [id, NOT_SURE]));
}

function summaries(values: Partial<Record<(typeof dimensions)[number], [number, number]>>): DimensionSummaries {
  return Object.fromEntries(
    dimensions.map((dimension) => {
      const [score, coverage] = values[dimension] ?? [0, 0];
      return [dimension, { score, coverage, conflict: 0, sources: [] }];
    }),
  ) as unknown as DimensionSummaries;
}

describe("question bank", () => {
  it("has 7 quick, 14 comprehensive and 4 follow-up questions", () => {
    expect(quickQuestionIds).toHaveLength(7);
    expect(comprehensiveQuestionIds).toHaveLength(14);
    expect(followUpQuestionIds).toHaveLength(4);
    expect(comprehensiveQuestionIds.slice(0, 7)).toEqual(quickQuestionIds);
  });

  it("has unique ids and a Not sure option on every question", () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);

    for (const question of questions) {
      const ids = question.options.map((option) => option.id);
      expect(new Set(ids).size, question.id).toBe(ids.length);
      expect(ids, question.id).toContain(NOT_SURE);
      expect(question.options.find((o) => o.id === NOT_SURE)!.evidence).toEqual([]);
    }
  });

  it("uses only valid dimensions, directions and the three weight classes", () => {
    for (const question of questions) {
      for (const option of question.options) {
        const seen = new Set<string>();
        for (const item of option.evidence) {
          expect(dimensions).toContain(item.dimension);
          expect(Math.abs(item.direction)).toBeLessThanOrEqual(1);
          expect([1, 0.7, 0.5]).toContain(item.weight);
          // One item per dimension per question keeps sources independent.
          expect(seen.has(item.dimension), `${question.id}.${option.id}`).toBe(false);
          seen.add(item.dimension);
        }
      }
    }
  });

  it("has a follow-up for every dimension", () => {
    const informs = questions.filter((q) => q.stage === "follow-up").map((q) => q.informs);
    expect([...informs].sort()).toEqual([...dimensions].sort());
  });

  it("treats olive as ambiguous, not as neutral, warm or cool", () => {
    const olive = questions
      .find((q) => q.id === "skin_undertone")!
      .options.find((o) => o.id === "olive")!;

    expect(olive.evidence).toEqual([]);
    expect(olive.flags).toEqual(["ambiguousUndertone"]);
  });

  it("asks no preference questions", () => {
    for (const question of questions) {
      expect(question.text, question.id).not.toMatch(/\bprefer|\blike best|\bfavou?rite/i);
    }
  });
});

describe("all 12 seasons (synthetic canonical answers)", () => {
  it.each(seasonSlugs)("comprehensive: %s is the primary suggestion", (season) => {
    const result = assess(comprehensive(canonical[season]));

    expect(result.ignoredAnswers).toEqual([]);
    expect(result.status).toBe("ok");
    expect(result.primary).toBe(season);
  });

  it.each(seasonSlugs.filter((season) => season !== "cool-winter"))(
    "quick: %s is the primary suggestion",
    (season) => {
      const result = assess(quick(canonical[season]));

      expect(result.status).toBe("ok");
      expect(result.primary).toBe(season);
    },
  );

  it("quick: Cool Winter is offered as an alternative to Clear Winter (limitation L1)", () => {
    const result = assess(quick(canonical["cool-winter"]));

    expect(result.primary).toBe("clear-winter");
    expect(suggested(result)).toContain("cool-winter");
  });

  it("every season is reachable as a primary suggestion", () => {
    const primaries = new Set(seasonSlugs.map((season) => assess(canonical[season]).primary));
    expect(primaries.size).toBe(12);
  });
});

describe("mixed, hedged and partly contradictory answers", () => {
  it.each(mixed)("$name", ({ answers, acceptable, implausible }) => {
    const result = assess(answers);
    const shown = suggested(result);

    expect(result.ignoredAnswers).toEqual([]);
    expect(result.status).not.toBe("needs-more-answers");
    expect(shown.some((season) => acceptable.includes(season)), shown.join(", ")).toBe(true);
    expect(shown.filter((season) => implausible.includes(season))).toEqual([]);
  });
});

describe("missing and incomplete answers", () => {
  it("returns no season for empty answers", () => {
    const result = assess({});

    expect(result).toMatchObject({ status: "needs-more-answers", primary: null, tied: [], alternatives: [] });
    expect(result.missing).toEqual([...dimensions]);
  });

  it("returns no season when every answer is Not sure", () => {
    for (const ids of [quickQuestionIds, comprehensiveQuestionIds]) {
      const result = assess(allNotSure(ids));
      expect(result.status).toBe("needs-more-answers");
      expect(result.primary).toBeNull();
    }
  });

  it("never classifies from one question", () => {
    for (const question of questions) {
      for (const option of question.options) {
        expect(assess({ [question.id]: option.id }).status, `${question.id}=${option.id}`).toBe(
          "needs-more-answers",
        );
      }
    }
  });

  it("lists the dimensions that still need answers", () => {
    const noHue = { ...comprehensive(canonical["soft-summer"]) };
    for (const id of ["hair_colour", "eye_colour", "skin_undertone", "warm_cool_set", "white_vs_cream", "lips_cheeks", "metal_comparison"]) {
      noHue[id as keyof typeof noHue] = NOT_SURE;
    }

    const result = assess(noHue);
    expect(result.status).toBe("needs-more-answers");
    expect(result.missing).toEqual(["hue"]);
    expect(result.explanation).toContainEqual({ type: "missing", dimension: "hue" });
  });

  it("needs chroma or contrast, but not both", () => {
    const base = quick(canonical["soft-autumn"]);

    expect(assess({ ...base, bright_muted_set: NOT_SURE }).status).not.toBe("needs-more-answers");
    expect(assess({ ...base, contrast: NOT_SURE }).status).not.toBe("needs-more-answers");

    const neither = assess({ ...base, bright_muted_set: NOT_SURE, contrast: NOT_SURE });
    expect(neither.status).toBe("needs-more-answers");
    expect(neither.missing).toEqual(["chroma", "contrast"]);
  });

  it("does not exclude people who cannot report hair or eye colour", () => {
    for (const season of seasonSlugs) {
      for (const ids of [quickQuestionIds, comprehensiveQuestionIds]) {
        const answers = { ...pick(canonical[season], ids), hair_colour: NOT_SURE, eye_colour: NOT_SURE };
        expect(assess(answers).status, `${season} (${ids.length} questions)`).not.toBe("needs-more-answers");
      }
    }
  });

  it("ignores and reports unknown questions and options", () => {
    const answers = { ...quick(canonical["warm-spring"]), retired_question: "x", contrast: "very_high" };
    const result = assess(answers);

    expect(result.ignoredAnswers).toEqual(["contrast", "retired_question"]);
    expect(result.dimensions.contrast.coverage).toBe(0);
  });
});

describe("conflicting answers", () => {
  const conflicted = {
    ...comprehensive(canonical["warm-autumn"]),
    skin_undertone: "pink",
    warm_cool_set: "cool",
    white_vs_cream: "white",
    lips_cheeks: "rosy",
    metal_comparison: "silver",
  };

  it("flags the conflicting dimension and explains it", () => {
    const result = assess(conflicted);

    expect(result.flags).toContain("conflict:hue");
    expect(result.explanation).toContainEqual({ type: "conflict", dimension: "hue" });
    expect(result.dimensions.hue.conflict).toBeGreaterThanOrEqual(thresholds.conflict);
  });

  it("follows the balance of evidence rather than any default", () => {
    const result = assess(conflicted);

    // Cool hue answers now outnumber warm ones, so a warm season can't win.
    expect(result.dimensions.hue.score).toBeLessThan(0);
    expect(suggested(result)).not.toContain("warm-autumn");
  });

  it("an exactly balanced dimension reads as balanced, not as one side", () => {
    const result = assess({ ...quick(canonical["soft-summer"]), skin_undertone: "golden", warm_cool_set: "cool", hair_colour: NOT_SURE, eye_colour: NOT_SURE });

    expect(result.dimensions.hue.score).toBe(0);
    expect(result.explanation).toContainEqual(expect.objectContaining({ dimension: "hue", lean: "balanced" }));
  });
});

describe("ties", () => {
  // Warm Spring and Warm Autumn differ by ±0.3 value and ±0.5 chroma, so a
  // clearly warm person who is exactly in the middle on both is equidistant.
  const between = {
    skin_undertone: "golden",
    warm_cool_set: "warm",
    overall_depth: "medium",
    bright_muted_set: "no_difference",
    contrast: "medium",
  };

  it("reports equal distances as a tie, with no primary", () => {
    const result = assess(between);

    expect(result.status).toBe("tie");
    expect(result.primary).toBeNull();
    expect(result.tied).toEqual(["warm-autumn", "warm-spring"]);
    expect(result.explanation).toContainEqual(expect.objectContaining({ type: "versus", season: "warm-autumn", other: "warm-spring" }));
  });

  it("does not depend on the order of the profile data", () => {
    const reversed = Object.fromEntries(Object.entries(personProfiles).reverse()) as typeof personProfiles;
    const summary = assess(between).dimensions;

    expect(rankSeasons(summary, reversed)).toEqual(rankSeasons(summary, personProfiles));
  });

  it("a fully neutral person gets candidates to compare, not a season", () => {
    const neutral = {
      hair_colour: "medium_ash_brown", eye_colour: "green", skin_undertone: "neutral", contrast: "medium",
      overall_depth: "medium", warm_cool_set: "no_difference", bright_muted_set: "no_difference",
      eye_pattern: "between", light_deep_set: "no_difference", black_vs_soft_dark: "no_difference",
      white_vs_cream: "no_difference", lips_cheeks: "neutral", saturated_colours: "fine",
      metal_comparison: "no_difference",
    };
    const result = assess(neutral);

    expect(result.status).toBe("no-clear-match");
    expect(result.primary).toBeNull();
    expect(result.alternatives).toHaveLength(3);
  });
});

describe("decision boundaries", () => {
  const sufficient = summaries({ hue: [0.5, 1], value: [-1, 1], chroma: [0.3, 1], contrast: [-0.3, 1] });
  const ranking = (distances: number[]) =>
    distances.map((distance, index) => ({ season: seasonSlugs[index], distance }));

  it("coverage of exactly the minimum counts; just below does not", () => {
    const at = summaries({ hue: [1, 0.5], value: [0, 0.5], chroma: [0, 0.5] });
    const below = summaries({ hue: [1, 0.499], value: [0, 0.5], chroma: [0, 0.5] });
    const ranked = ranking([0.1, 0.5]);

    expect(decide(ranked, at, 3).status).toBe("ok");
    expect(decide(ranked, below, 3).status).toBe("needs-more-answers");
  });

  it("requires the minimum number of independent sources", () => {
    expect(decide(ranking([0.1, 0.5]), sufficient, 3).status).toBe("ok");
    expect(decide(ranking([0.1, 0.5]), sufficient, 2).status).toBe("needs-more-answers");
  });

  it("poor fit: exactly at the threshold still suggests; just above does not", () => {
    expect(decide(ranking([0.45, 0.9]), sufficient, 5).status).toBe("ok");
    expect(decide(ranking([0.451, 0.9]), sufficient, 5).status).toBe("no-clear-match");
  });

  it("tie: within the tie margin is a tie; just beyond is not", () => {
    expect(decide(ranking([0.2, 0.23]), sufficient, 5)).toMatchObject({ status: "tie", tied: seasonSlugs.slice(0, 2) });
    expect(decide(ranking([0.2, 0.231]), sufficient, 5).status).toBe("ok");
  });

  it("alternatives: close within 0.1, listed within 0.2, at most 3", () => {
    const result = decide(ranking([0.1, 0.2, 0.201, 0.3, 0.3, 0.3, 0.301]), sufficient, 5);

    expect(result.alternatives).toEqual([
      { season: seasonSlugs[1], close: true },
      { season: seasonSlugs[2], close: false },
      { season: seasonSlugs[3], close: false },
    ]);
  });
});

describe("repeatability", () => {
  it("gives identical output for identical input", () => {
    for (const season of seasonSlugs) {
      expect(assess(canonical[season])).toEqual(assess(canonical[season]));
    }
  });

  it("does not depend on answer order", () => {
    for (const season of seasonSlugs) {
      const reversed = Object.fromEntries(Object.entries(canonical[season]).reverse());
      expect(assess(reversed)).toEqual(assess(canonical[season]));
    }
  });

  it("uses no randomness, clock, network or storage", () => {
    const dir = path.resolve(import.meta.dirname, "../../src/lib/assessment");
    for (const file of readdirSync(dir)) {
      const source = readFileSync(path.join(dir, file), "utf8");
      expect(source, file).not.toMatch(
        /Math\.random|\bDate\b|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|process\.env/,
      );
      expect(source, file).not.toMatch(/from ["'](convex|openai)/i);
    }
  });
});

describe("no silent default (every quick-path combination)", () => {
  const ids = quickQuestionIds;
  const options = ids.map((id) => questions.find((q) => q.id === id)!.options.map((o) => o.id));
  const results: { answers: Answers; result: AssessmentResult }[] = [];

  (function enumerate(index: number, answers: Record<string, string>) {
    if (index === ids.length) {
      results.push({ answers: { ...answers }, result: assess(answers) });
      return;
    }
    for (const option of options[index]) {
      answers[ids[index]] = option;
      enumerate(index + 1, answers);
    }
  })(0, {});

  it("covers every combination", () => {
    expect(results.length).toBe(options.reduce((product, list) => product * list.length, 1));
  });

  it("a primary appears only with status ok, and ties only with status tie", () => {
    for (const { result } of results) {
      expect(result.primary !== null).toBe(result.status === "ok");
      expect(result.tied.length > 0).toBe(result.status === "tie");
    }
  });

  it("never suggests a season without chroma or contrast evidence", () => {
    for (const { answers, result } of results) {
      if (
        [NOT_SURE].includes(answers.contrast) &&
        [NOT_SURE].includes(answers.bright_muted_set)
      ) {
        expect(result.status).toBe("needs-more-answers");
      }
    }
  });

  it("every season can be the primary suggestion", () => {
    const primaries = new Set(results.map(({ result }) => result.primary).filter(Boolean));
    expect([...primaries].sort()).toEqual([...seasonSlugs].sort());
  });
});

describe("inclusion", () => {
  it("dark hair and dark eyes alone cannot force a Deep season", () => {
    const dark = { hair_colour: "black", eye_colour: "dark_brown" };
    const cases = [
      { ...dark, skin_undertone: "golden", contrast: "low", overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "muted" },
      { ...dark, skin_undertone: "pink", contrast: "low", overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "muted" },
      { ...dark, skin_undertone: "neutral", contrast: "high", overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "bright" },
      { ...dark, skin_undertone: "golden", contrast: "high", overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "bright" },
    ];
    const extras = (bright: boolean) => ({
      eye_pattern: bright ? "clear" : "blended",
      saturated_colours: bright ? "vibrant" : "overpowered",
      light_deep_set: "no_difference",
    });

    for (const answers of cases) {
      const full = assess({ ...answers, ...extras(answers.bright_muted_set === "bright") });
      expect(full.primary ?? full.tied[0], JSON.stringify(answers)).not.toMatch(/^deep-/);
    }

    expect(assess(dark).status).toBe("needs-more-answers");
  });

  it("overall depth changes only the value dimension", () => {
    const base = comprehensive(canonical["soft-autumn"]);
    const byDepth = (["light", "medium", "deep"] as const).map((depth) =>
      assess({ ...base, overall_depth: depth, light_deep_set: "no_difference" }),
    );

    for (const dimension of ["hue", "chroma", "contrast"] as const) {
      expect(new Set(byDepth.map((result) => result.dimensions[dimension].score)).size, dimension).toBe(1);
    }
    expect(byDepth[0].dimensions.value.score).toBeLessThan(byDepth[2].dimensions.value.score);
  });

  it("people at every overall depth can reach every season family", () => {
    for (const depth of ["light", "medium", "deep"]) {
      const families = new Set(
        seasonSlugs
          .map((season) => assess({ ...comprehensive(canonical[season]), overall_depth: depth }))
          .flatMap(suggested)
          .map((season) => season.split("-")[1]),
      );
      expect([...families].sort(), depth).toEqual(["autumn", "spring", "summer", "winter"]);
    }
  });
});

describe("adaptive follow-ups", () => {
  it("waits until every comprehensive question has an answer", () => {
    expect(nextFollowUp(quick(canonical["soft-summer"]))).toBeNull();
  });

  it("asks about a dimension with too little evidence", () => {
    const answers = { ...comprehensive(canonical["soft-autumn"]), contrast: NOT_SURE, black_vs_soft_dark: NOT_SURE, eye_pattern: NOT_SURE };
    expect(nextFollowUp(answers)).toBe("followup_contrast");
  });

  it("asks about a conflicting dimension", () => {
    const answers = {
      ...comprehensive(canonical["warm-autumn"]),
      skin_undertone: "pink",
      warm_cool_set: "cool",
      lips_cheeks: "rosy",
    };
    expect(assess(answers).flags).toContain("conflict:hue");
    expect(nextFollowUp(answers)).toBe("followup_hue");
  });

  it("asks each follow-up at most once and stops after the maximum", () => {
    let answers: Record<string, string> = { ...allNotSure(comprehensiveQuestionIds), hair_colour: "black", skin_undertone: "pink", contrast: "high" };
    const asked: string[] = [];

    for (let step = 0; step < 10; step++) {
      const next = nextFollowUp(answers);
      if (!next) break;
      asked.push(next);
      answers = { ...answers, [next]: NOT_SURE };
    }

    expect(new Set(asked).size).toBe(asked.length);
    expect(asked.length).toBeLessThanOrEqual(MAX_FOLLOW_UPS);
    expect(asked.length).toBeGreaterThan(0);
  });

  it("is not needed for a clear, consistent answer set", () => {
    expect(nextFollowUp(comprehensive(canonical["deep-winter"]))).toBeNull();
  });
});
