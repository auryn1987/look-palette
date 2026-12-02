import { describe, expect, it } from "vitest";
import {
  type Answers,
  type AssessmentResult,
  NOT_SURE,
  type Question,
  type Thresholds,
  assess,
  comprehensiveQuestionIds,
  questions,
  quickQuestionIds,
  thresholds,
} from "@/lib/assessment";
import { type SeasonSlug, seasonSlugs } from "@/lib/seasons";
import { canonical, comprehensive, mixed, quick } from "./fixtures";

/**
 * Sensitivity of the synthetic fixtures to individual questions, evidence
 * weights and thresholds. The tables are printed (run with
 * `npx vitest run tests/assessment/sensitivity.test.ts`) and recorded in
 * docs/ASSESSMENT-ENGINE.md. Assertions cover only invariants the rubric is
 * designed to guarantee; nothing here is a target to tune towards.
 */

interface Case {
  name: string;
  intended: SeasonSlug[];
  answers: Answers;
}

const cases: Case[] = [
  ...seasonSlugs.map((season) => ({ name: `comprehensive ${season}`, intended: [season], answers: comprehensive(canonical[season]) })),
  ...seasonSlugs.map((season) => ({ name: `quick ${season}`, intended: [season], answers: quick(canonical[season]) })),
  ...mixed.map((fixture) => ({ name: fixture.name, intended: fixture.acceptable, answers: fixture.answers })),
];

function suggested(result: AssessmentResult) {
  return [...(result.primary ? [result.primary] : []), ...result.tied, ...result.alternatives.map((a) => a.season)];
}

const baseline = cases.map((c) => assess(c.answers));

function compare(results: AssessmentResult[]) {
  let primaryChanged = 0;
  let statusChanged = 0;
  let intendedLost = 0;
  results.forEach((result, index) => {
    if (result.primary !== baseline[index].primary) primaryChanged++;
    if (result.status !== baseline[index].status) statusChanged++;
    if (!suggested(result).some((season) => cases[index].intended.includes(season))) intendedLost++;
  });
  return { primaryChanged, statusChanged, intendedLost };
}

function scaleWeight(weight: number, delta: number): Question[] {
  return questions.map((question) => ({
    ...question,
    options: question.options.map((option) => ({
      ...option,
      evidence: option.evidence.map((item) =>
        item.weight === weight ? { ...item, weight: (item.weight + delta) as 1 } : item,
      ),
    })),
  }));
}

describe("sensitivity", () => {
  it("baseline: every intended season is suggested", () => {
    const lost = baseline.filter((result, index) => !suggested(result).some((s) => cases[index].intended.includes(s)));
    expect(lost).toEqual([]);
  });

  it("removing any one comprehensive question never leaves too little evidence", () => {
    const rows = comprehensiveQuestionIds.map((id) => {
      const results = cases.map((c) => (id in c.answers ? assess({ ...c.answers, [id]: NOT_SURE }) : assess(c.answers)));
      const comprehensiveResults = results.slice(0, 12);
      expect(comprehensiveResults.filter((r) => r.status === "needs-more-answers").map((r) => r.version), id).toEqual([]);
      return { question: id, quick: quickQuestionIds.includes(id), ...compare(results) };
    });
    console.table(rows);
  });

  it("evidence weight classes ±0.2", () => {
    const rows = [1, 0.7, 0.5].flatMap((weight) =>
      [-0.2, 0.2].map((delta) => ({
        weightClass: weight,
        delta,
        ...compare(cases.map((c) => assess(c.answers, thresholds, scaleWeight(weight, delta)))),
      })),
    );
    console.table(rows);

    // Comprehensive canonical answers keep their season among the suggestions.
    for (const weight of [1, 0.7, 0.5]) {
      for (const delta of [-0.2, 0.2]) {
        const bank = scaleWeight(weight, delta);
        for (const season of seasonSlugs) {
          expect(suggested(assess(comprehensive(canonical[season]), thresholds, bank)), `${season} w${weight}${delta}`).toContain(season);
        }
      }
    }
  });

  it("thresholds ±20%", () => {
    const keys = ["fullCoverageWeight", "minCoverage", "poorFit", "tie", "close", "alternative", "conflict"] as const;
    const rows = keys.flatMap((key) =>
      [0.8, 1.2].map((factor) => {
        const limits: Thresholds = { ...thresholds, [key]: thresholds[key] * factor };
        return { threshold: key, value: Math.round(limits[key] * 1000) / 1000, ...compare(cases.map((c) => assess(c.answers, limits))) };
      }),
    );
    console.table(rows);
  });
});
