/**
 * Scores the garment matcher against the evaluation catalogue's expectations.
 *
 * A variant is "shown" when it is recommended. needs-review counts as not
 * shown (the shop would hide it) and is also reported separately. "unsure"
 * expectations are not scored. They are listed with what the matcher did.
 */

import { type ReferenceSet, matchVariant } from "../colour-match";
import type { MatchStatus } from "../types";
import { type EvaluationSeason, type EvaluationVariant, evaluationCatalogue, evaluationSeasons } from "./catalogue";

export interface EvaluationRow {
  variant: EvaluationVariant;
  season: EvaluationSeason;
  expected: EvaluationVariant["expected"][EvaluationSeason];
  status: MatchStatus;
  outcome: "TP" | "FP" | "FN" | "TN" | "unsure";
  reason: string;
}

export interface Score {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  unsure: number;
  review: number;
  /** null when nothing was shown (precision) or nothing was expected (recall). */
  precision: number | null;
  recall: number | null;
}

function score(rows: EvaluationRow[]): Score {
  const count = (outcome: EvaluationRow["outcome"]) => rows.filter((row) => row.outcome === outcome).length;
  const [tp, fp, fn, tn] = [count("TP"), count("FP"), count("FN"), count("TN")];
  const ratio = (num: number, den: number) => (den === 0 ? null : Math.round((num / den) * 1000) / 1000);
  return {
    tp,
    fp,
    fn,
    tn,
    unsure: count("unsure"),
    review: rows.filter((row) => row.status === "needs-review").length,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
  };
}

export function evaluateMatcher(references: ReferenceSet, catalogue = evaluationCatalogue) {
  const rows: EvaluationRow[] = catalogue.flatMap((variant) =>
    evaluationSeasons.map((season) => {
      const match = matchVariant(
        season,
        {
          id: variant.id,
          productId: variant.parent,
          merchantColourName: variant.name,
          options: { Color: variant.name },
          colour: { colours: variant.colours, source: "curated", reviewedAt: "2026-12-05" },
        },
        { references },
      );
      const expected = variant.expected[season];
      const shown = match.status === "recommended";
      const outcome: EvaluationRow["outcome"] =
        expected === "unsure" ? "unsure" : expected === "yes" ? (shown ? "TP" : "FN") : shown ? "FP" : "TN";
      return { variant, season, expected, status: match.status, outcome, reason: match.reasons[0] ?? "" };
    }),
  );

  return {
    references,
    rows,
    overall: score(rows),
    bySeason: Object.fromEntries(
      evaluationSeasons.map((season) => [season, score(rows.filter((row) => row.season === season))]),
    ) as Record<EvaluationSeason, Score>,
  };
}
