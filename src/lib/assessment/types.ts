import type { SeasonSlug } from "@/lib/seasons";

export const dimensions = ["hue", "value", "chroma", "contrast"] as const;
export type Dimension = (typeof dimensions)[number];

/** A signed reading on one dimension (−1 to +1) and how much to trust it. */
export interface Evidence {
  dimension: Dimension;
  /** hue: −cool/+warm · value: −light/+deep · chroma: −soft/+bright · contrast: −low/+high */
  direction: number;
  /**
   * 1 = direct observation or side-by-side comparison; 0.7 = secondary signal
   * of a feature; 0.5 = weaker secondary signal. See the spec, section 5.
   */
  weight: 1 | 0.7 | 0.5;
}

export type AnswerFlag = "ambiguousUndertone";

export interface AnswerOption {
  id: string;
  label: string;
  /** Empty for "Not sure" and for answers that are deliberately ambiguous. */
  evidence: readonly Evidence[];
  flags?: readonly AnswerFlag[];
}

export type QuestionStage = "quick" | "comprehensive" | "follow-up";

export interface Question {
  id: string;
  /** quick questions are also the first 7 comprehensive questions. */
  stage: QuestionStage;
  kind: "observation" | "comparison";
  text: string;
  help?: string;
  /** Follow-ups only: the dimension the follow-up is designed to inform. */
  informs?: Dimension;
  options: readonly AnswerOption[];
}

/** Question id → option id. Order is irrelevant. */
export type Answers = Readonly<Record<string, string>>;

export type ProfileVector = Readonly<Record<Dimension, number>>;

export interface DimensionSummary {
  /** Weighted mean direction, −1 to +1; 0 when there is no evidence. */
  score: number;
  /** min(1, total weight ÷ 2). */
  coverage: number;
  /** Weighted mean absolute deviation from `score`, 0 to 2. */
  conflict: number;
  /** Ids of the questions that contributed, in question-bank order. */
  sources: string[];
}

export type DimensionSummaries = Record<Dimension, DimensionSummary>;

export type AssessmentStatus = "ok" | "tie" | "no-clear-match" | "needs-more-answers";

export type ResultFlag = AnswerFlag | `conflict:${Dimension}`;

export type Lean =
  | "cool" | "warm"
  | "light" | "deep"
  | "soft" | "bright"
  | "low" | "high"
  | "balanced";

export type ExplanationItem =
  | {
      type: "dimension";
      dimension: Dimension;
      lean: Lean;
      /** null when balanced. */
      strength: "leans" | "clearly" | null;
      limited: boolean;
      /** Up to 3 questions that moved this dimension most. */
      topSources: string[];
    }
  | { type: "missing"; dimension: Dimension }
  | { type: "conflict"; dimension: Dimension }
  | { type: "ambiguous-undertone" }
  | {
      /** Why `season` ranked above `other`. */
      type: "versus";
      season: SeasonSlug;
      other: SeasonSlug;
      dimension: Dimension;
      /** Which way this person's answers leaned on that dimension. */
      lean: Lean;
    };

export interface RankedSeason {
  season: SeasonSlug;
  distance: number;
}

export interface AssessmentResult {
  status: AssessmentStatus;
  /** Non-null only when status is "ok". */
  primary: SeasonSlug | null;
  /** Non-empty only when status is "tie". */
  tied: SeasonSlug[];
  /** For "no-clear-match", the seasons to compare. */
  alternatives: { season: SeasonSlug; close: boolean }[];
  /** All 12 seasons, closest first. For tests and debugging, not for display. */
  ranking: RankedSeason[];
  dimensions: DimensionSummaries;
  missing: Dimension[];
  flags: ResultFlag[];
  explanation: ExplanationItem[];
  /** Answers that referred to unknown questions or options and were ignored. */
  ignoredAnswers: string[];
  version: string;
}
