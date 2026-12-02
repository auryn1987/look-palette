import type { SeasonSlug } from "@/lib/seasons";
import { personProfiles } from "./profiles";
import { MAX_FOLLOW_UPS, comprehensiveQuestionIds, questions as defaultQuestions } from "./questions";
import {
  type AnswerFlag,
  type Answers,
  type AssessmentResult,
  type Dimension,
  type DimensionSummaries,
  type ExplanationItem,
  type Lean,
  type ProfileVector,
  type Question,
  type RankedSeason,
  type ResultFlag,
  dimensions,
} from "./types";

export const RUBRIC_VERSION = "2026-12-02.1";

/**
 * Global decision thresholds. None of them varies by season. The rationale
 * and sensitivity analysis are in docs/ASSESSMENT-ENGINE.md.
 */
export const thresholds = {
  /** Evidence weight that gives a dimension full coverage. */
  fullCoverageWeight: 2,
  /**
   * Minimum coverage for a dimension to count as answered. 0.5 × 2 = one
   * full-weight observation (or two weaker ones). The quick path has exactly
   * one chroma and one contrast question, so raising this, or lowering the
   * full weight, makes every quick result insufficient. See the doc.
   */
  minCoverage: 0.5,
  /** Minimum number of questions that contributed evidence. */
  minSources: 3,
  /** Best distance above this: no season fits well enough to suggest. */
  poorFit: 0.45,
  /** Seasons within this of the best are tied. */
  tie: 0.03,
  /** Alternatives within this of the best are "close". */
  close: 0.1,
  /** Seasons within this of the best are listed as alternatives. */
  alternative: 0.2,
  /** Conflict at or above this is flagged. */
  conflict: 0.5,
  maxAlternatives: 3,
} as const;

export type Thresholds = { -readonly [K in keyof typeof thresholds]: number };

const leanLabels: Record<Dimension, [negative: Lean, positive: Lean]> = {
  hue: ["cool", "warm"],
  value: ["light", "deep"],
  chroma: ["soft", "bright"],
  contrast: ["low", "high"],
};

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

interface Summary {
  dimensions: DimensionSummaries;
  /** Per dimension, each contributing question's signed pull (direction × weight). */
  contributions: Record<Dimension, { question: string; pull: number }[]>;
  sourceCount: number;
  flags: AnswerFlag[];
  ignoredAnswers: string[];
}

/** Collects evidence from answers. Iterates the question bank, so answer order never matters. */
export function summarise(
  answers: Answers,
  limits: Thresholds = thresholds,
  questions: readonly Question[] = defaultQuestions,
): Summary {
  const known = new Set(questions.map((question) => question.id));
  const ignoredAnswers = Object.keys(answers)
    .filter((id) => !known.has(id))
    .sort();
  const evidence = Object.fromEntries(
    dimensions.map((dimension) => [dimension, [] as { question: string; direction: number; weight: number }[]]),
  ) as Record<Dimension, { question: string; direction: number; weight: number }[]>;
  const sources = new Set<string>();
  const flags = new Set<AnswerFlag>();

  for (const question of questions) {
    const answer = answers[question.id];
    if (answer === undefined) {
      continue;
    }

    const option = question.options.find((candidate) => candidate.id === answer);
    if (!option) {
      ignoredAnswers.push(question.id);
      continue;
    }

    option.flags?.forEach((flag) => flags.add(flag));
    for (const item of option.evidence) {
      evidence[item.dimension].push({ question: question.id, direction: item.direction, weight: item.weight });
      sources.add(question.id);
    }
  }

  const summaries = {} as DimensionSummaries;
  const contributions = {} as Summary["contributions"];

  for (const dimension of dimensions) {
    const items = evidence[dimension];
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    const score = totalWeight ? items.reduce((sum, item) => sum + item.direction * item.weight, 0) / totalWeight : 0;
    const conflict = totalWeight
      ? items.reduce((sum, item) => sum + item.weight * Math.abs(item.direction - score), 0) / totalWeight
      : 0;

    summaries[dimension] = {
      score: round(score),
      coverage: round(Math.min(1, totalWeight / limits.fullCoverageWeight)),
      conflict: round(conflict),
      sources: items.map((item) => item.question),
    };
    contributions[dimension] = items.map((item) => ({
      question: item.question,
      pull: item.direction * item.weight,
    }));
  }

  return {
    dimensions: summaries,
    contributions,
    sourceCount: sources.size,
    flags: [...flags].sort(),
    ignoredAnswers: ignoredAnswers.sort(),
  };
}

/**
 * Coverage-weighted RMS distance from the person's dimension scores to each
 * profile. Dimensions without evidence drop out. Sorted by distance, then by
 * slug for a stable list order; equal distances are reported as ties by
 * `decide`, never resolved by this order.
 */
export function rankSeasons(
  summaries: DimensionSummaries,
  profiles: Readonly<Record<SeasonSlug, ProfileVector>> = personProfiles,
): RankedSeason[] {
  const totalCoverage = dimensions.reduce((sum, dimension) => sum + summaries[dimension].coverage, 0);

  return (Object.keys(profiles) as SeasonSlug[])
    .map((season) => {
      if (totalCoverage === 0) {
        return { season, distance: 0 };
      }

      const squared = dimensions.reduce((sum, dimension) => {
        const { coverage, score } = summaries[dimension];
        return sum + coverage * (score - profiles[season][dimension]) ** 2;
      }, 0);

      return { season, distance: round(Math.sqrt(squared / totalCoverage)) };
    })
    .sort((left, right) => left.distance - right.distance || left.season.localeCompare(right.season));
}

export function missingDimensions(summaries: DimensionSummaries, limits: Thresholds = thresholds): Dimension[] {
  const missing = dimensions.filter((dimension) => summaries[dimension].coverage < limits.minCoverage);
  // Chroma and contrast are interchangeable for sufficiency: one is enough.
  if (summaries.chroma.coverage >= limits.minCoverage || summaries.contrast.coverage >= limits.minCoverage) {
    return missing.filter((dimension) => dimension !== "chroma" && dimension !== "contrast");
  }
  return missing;
}

export function decide(
  ranking: RankedSeason[],
  summaries: DimensionSummaries,
  sourceCount: number,
  limits: Thresholds = thresholds,
): Pick<AssessmentResult, "status" | "primary" | "tied" | "alternatives" | "missing"> {
  const missing = missingDimensions(summaries, limits);

  if (missing.length > 0 || sourceCount < limits.minSources) {
    return { status: "needs-more-answers", primary: null, tied: [], alternatives: [], missing };
  }

  const best = ranking[0].distance;
  // Compare differences in thousandths so 0.03 is exactly 0.03.
  const within = (entry: RankedSeason, limit: number) =>
    Math.round((entry.distance - best) * 1000) <= Math.round(limit * 1000);

  if (best > limits.poorFit) {
    return {
      status: "no-clear-match",
      primary: null,
      tied: [],
      alternatives: ranking.slice(0, limits.maxAlternatives).map(({ season }) => ({ season, close: false })),
      missing,
    };
  }

  const tied = ranking.filter((entry) => within(entry, limits.tie)).map(({ season }) => season);
  const alternatives = ranking
    .filter((entry) => !tied.includes(entry.season) && within(entry, limits.alternative))
    .slice(0, limits.maxAlternatives)
    .map((entry) => ({ season: entry.season, close: within(entry, limits.close) }));

  if (tied.length > 1) {
    return { status: "tie", primary: null, tied, alternatives, missing };
  }

  return { status: "ok", primary: tied[0], tied: [], alternatives, missing };
}

function lean(dimension: Dimension, score: number): Pick<Extract<ExplanationItem, { type: "dimension" }>, "lean" | "strength"> {
  const magnitude = Math.abs(score);
  if (magnitude < 0.25) {
    return { lean: "balanced", strength: null };
  }
  return {
    lean: leanLabels[dimension][score < 0 ? 0 : 1],
    strength: magnitude >= 0.6 ? "clearly" : "leans",
  };
}

/** The dimension on which two profiles differ most, among dimensions with evidence. */
function decisiveDimension(
  season: SeasonSlug,
  other: SeasonSlug,
  summaries: DimensionSummaries,
): Dimension | null {
  let best: Dimension | null = null;
  let bestGap = 0;

  for (const dimension of dimensions) {
    if (summaries[dimension].coverage === 0) {
      continue;
    }
    const gap = Math.abs(personProfiles[season][dimension] - personProfiles[other][dimension]);
    if (gap > bestGap) {
      best = dimension;
      bestGap = gap;
    }
  }

  return best;
}

function explain(
  summary: Summary,
  decision: ReturnType<typeof decide>,
  limits: Thresholds,
): ExplanationItem[] {
  const items: ExplanationItem[] = [];

  for (const dimension of dimensions) {
    const { score, coverage, conflict } = summary.dimensions[dimension];

    if (coverage === 0) {
      items.push({ type: "missing", dimension });
      continue;
    }

    const topSources = [...summary.contributions[dimension]]
      .filter((item) => item.pull !== 0)
      .sort((left, right) => Math.abs(right.pull) - Math.abs(left.pull))
      .slice(0, 3)
      .map((item) => item.question);

    items.push({
      type: "dimension",
      dimension,
      ...lean(dimension, score),
      limited: coverage < limits.minCoverage,
      topSources,
    });

    if (conflict >= limits.conflict) {
      items.push({ type: "conflict", dimension });
    }
  }

  if (summary.flags.includes("ambiguousUndertone")) {
    items.push({ type: "ambiguous-undertone" });
  }

  const comparePairs: [SeasonSlug, SeasonSlug][] =
    decision.status === "ok" && decision.primary
      ? decision.alternatives.map(({ season }) => [decision.primary!, season])
      : decision.status === "tie"
        ? decision.tied.slice(1).map((season) => [decision.tied[0], season])
        : [];

  for (const [season, other] of comparePairs) {
    const dimension = decisiveDimension(season, other, summary.dimensions);
    if (!dimension) {
      continue;
    }
    const midpoint = (personProfiles[season][dimension] + personProfiles[other][dimension]) / 2;
    const side = summary.dimensions[dimension].score < midpoint ? 0 : 1;
    items.push({ type: "versus", season, other, dimension, lean: leanLabels[dimension][side] });
  }

  return items;
}

/**
 * Scores a set of answers. Pure and deterministic. `limits` and `questions`
 * are overridable only for sensitivity analysis; the app uses the defaults.
 */
export function assess(
  answers: Answers,
  limits: Thresholds = thresholds,
  questions: readonly Question[] = defaultQuestions,
): AssessmentResult {
  const summary = summarise(answers, limits, questions);
  const ranking = rankSeasons(summary.dimensions);
  const decision = decide(ranking, summary.dimensions, summary.sourceCount, limits);
  const conflictFlags = dimensions
    .filter((dimension) => summary.dimensions[dimension].conflict >= limits.conflict)
    .map((dimension) => `conflict:${dimension}` as const);
  const flags: ResultFlag[] = [...summary.flags, ...conflictFlags];

  return {
    ...decision,
    ranking,
    dimensions: summary.dimensions,
    flags,
    explanation: explain(summary, decision, limits),
    ignoredAnswers: summary.ignoredAnswers,
    version: RUBRIC_VERSION,
  };
}

/**
 * The next adaptive follow-up for the comprehensive path, or null.
 *
 * Asked only once every comprehensive core question has an answer (including
 * "Not sure"). Picks, in order: a dimension with coverage below the minimum, a
 * dimension with conflict at or above the threshold, then the dimension that
 * best separates the top two seasons when they are within the "close" margin.
 * Each follow-up is asked at most once, and at most MAX_FOLLOW_UPS in total.
 */
export function nextFollowUp(answers: Answers, limits: Thresholds = thresholds): string | null {
  if (comprehensiveQuestionIds.some((id) => answers[id] === undefined)) {
    return null;
  }

  const followUps = defaultQuestions.filter((question) => question.stage === "follow-up");
  const asked = followUps.filter((question) => answers[question.id] !== undefined);
  if (asked.length >= MAX_FOLLOW_UPS) {
    return null;
  }

  const result = assess(answers, limits);
  const candidates: Dimension[] = [
    ...dimensions.filter((dimension) => result.dimensions[dimension].coverage < limits.minCoverage),
    ...dimensions.filter((dimension) => result.dimensions[dimension].conflict >= limits.conflict),
  ];

  const [first, second] = result.ranking;
  if (second && Math.round((second.distance - first.distance) * 1000) <= Math.round(limits.close * 1000)) {
    const separating = decisiveDimension(first.season, second.season, result.dimensions);
    if (separating) {
      candidates.push(separating);
    }
  }

  for (const dimension of candidates) {
    const question = followUps.find((candidate) => candidate.informs === dimension);
    if (question && answers[question.id] === undefined) {
      return question.id;
    }
  }

  return null;
}

