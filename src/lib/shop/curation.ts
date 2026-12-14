/**
 * Human curation: the only thing that authorises a colourway for the shop.
 *
 * The matching engine (`colour-match.ts`) suggests seasons to a reviewer. It
 * never publishes anything. A colourway appears for a season only when a
 * person has approved it for that season, after confirming that its imagery
 * shows this colourway and that its colour evidence is right. Unreviewed,
 * rejected, invalid and stale decisions all count as "not approved".
 */

import { type SeasonSlug, isSeasonSlug, seasonSlugs } from "@/lib/seasons";
import { matchVariant } from "./colour-match";
import type { ColourEvidence, MatchStatus, MatchTier, ProductVariant } from "./types";

export const rejectionReasons = {
  "wrong-imagery": "Imagery shows a different colourway",
  "colour-mismatch": "Colour evidence doesn't match the garment",
  "print-or-multicolour": "Print or colour-block: no clear seasonal colour",
  ambiguous: "Ambiguous: can't judge reliably",
  "not-suitable": "Not suitable for any season",
  other: "Other",
} as const;
export type RejectionReason = keyof typeof rejectionReasons;

export interface CurationDecision {
  /** The exact colourway reviewed (live: its own provider product id). */
  variantId: string;
  productId: string;
  status: "approved" | "rejected";
  /** Seasons a person approved. Empty when rejected. */
  seasons: SeasonSlug[];
  /** What the reviewer confirmed. Both are required to approve. */
  checks: { imagery: boolean; colour: boolean };
  /** The colour evidence the decision was made on (`evidenceKey`). If it changes, the decision is stale. */
  evidence: string;
  reason: RejectionReason | null;
  note: string;
  /** Whether engine suggestions were shown before the decision, for auditing independence. */
  suggestionsViewed: boolean;
  reviewer: string;
  reviewedAt: string;
  synthetic: boolean;
}

/** Looks up the decision for one colourway. */
export interface CurationLedger {
  get(variantId: string): CurationDecision | null;
}

export function createLedger(decisions: readonly CurationDecision[]): CurationLedger {
  const byId = new Map(decisions.map((decision) => [decision.variantId, decision]));
  return { get: (variantId) => byId.get(variantId) ?? null };
}

function fnv1a(text: string, seed: number) {
  let value = seed;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return (value >>> 0).toString(16).padStart(8, "0");
}

/**
 * A stable fingerprint of colour evidence, so an approval goes stale if the
 * evidence changes. It is a hash, so a stored decision never contains the
 * provider's colour measurements themselves.
 */
export function evidenceKey(evidence: ColourEvidence | null): string {
  const colours = [...(evidence?.colours ?? [])]
    .sort((x, y) => y.coverage - x.coverage || x.hex.localeCompare(y.hex))
    .map((c) => `${c.hex.toLowerCase()}@${Math.round(c.coverage * 1000) / 1000}`);
  const text = `${evidence?.source ?? "none"}:${colours.join("|")}`;
  return `v1:${fnv1a(text, 2166136261)}${fnv1a(text, 0x811c9dc5 ^ 0x5bd1e995)}`;
}

function hasUsableEvidence(evidence: ColourEvidence | null) {
  return Boolean(evidence && evidence.source !== "name-only" && evidence.colours.length > 0);
}

/** Problems with a decision, as plain sentences. An empty list means it is valid. */
export function decisionProblems(decision: CurationDecision, variant?: ProductVariant): string[] {
  const problems: string[] = [];
  if (!decision.reviewer.trim()) problems.push("A reviewer is required.");
  if (Number.isNaN(Date.parse(decision.reviewedAt))) problems.push("The review date is invalid.");
  if (new Set(decision.seasons).size !== decision.seasons.length) problems.push("Seasons are repeated.");
  if (decision.seasons.some((season) => !isSeasonSlug(season))) problems.push("Unknown season.");

  if (decision.status === "approved") {
    if (decision.seasons.length === 0) problems.push("Approval needs at least one season.");
    if (!decision.checks.imagery) problems.push("Approval needs the imagery to be confirmed.");
    if (!decision.checks.colour) problems.push("Approval needs the colour evidence to be confirmed.");
    if (decision.reason) problems.push("An approval has no rejection reason.");
  } else if (decision.status === "rejected") {
    if (decision.seasons.length > 0) problems.push("A rejection has no seasons.");
    if (!decision.reason || !(decision.reason in rejectionReasons)) problems.push("A rejection needs a reason.");
  } else {
    problems.push("Unknown status.");
  }

  if (variant) {
    if (decision.variantId !== variant.id || decision.productId !== variant.productId) problems.push("Decision is for another colourway.");
    if (decision.status === "approved" && !hasUsableEvidence(variant.colour)) problems.push("Approval needs measured colour evidence, not just a name.");
    if (decision.evidence !== evidenceKey(variant.colour)) problems.push("Colour evidence changed since the review; it needs re-review.");
  }
  return problems;
}

/** Seasons this colourway is approved for, or none if the decision is missing, rejected, invalid or stale. */
export function approvedSeasons(ledger: CurationLedger, variant: ProductVariant): SeasonSlug[] {
  const decision = ledger.get(variant.id);
  if (!decision || decision.status !== "approved" || decisionProblems(decision, variant).length > 0) return [];
  return seasonSlugs.filter((season) => decision.seasons.includes(season));
}

export function isApprovedFor(ledger: CurationLedger, variant: ProductVariant, season: SeasonSlug) {
  return approvedSeasons(ledger, variant).includes(season);
}

export type ReviewState = "unreviewed" | "approved" | "rejected" | "needs-re-review";

export function reviewState(ledger: CurationLedger, variant: ProductVariant): ReviewState {
  const decision = ledger.get(variant.id);
  if (!decision) return "unreviewed";
  if (decisionProblems(decision, variant).length > 0) return "needs-re-review";
  return decision.status;
}

export interface SeasonSuggestion {
  season: SeasonSlug;
  status: MatchStatus;
  tier: MatchTier | null;
  reason: string;
}

/** Engine suggestions for a reviewer. Advisory only: never used to publish. */
export function seasonSuggestions(variant: ProductVariant): SeasonSuggestion[] {
  return seasonSlugs.map((season) => {
    const match = matchVariant(season, variant);
    return { season, status: match.status, tier: match.tier, reason: match.reasons[0] ?? "" };
  });
}

export type ReviewInput =
  | { action: "approve"; seasons: string[]; checks: { imagery: boolean; colour: boolean }; note?: string; suggestionsViewed: boolean }
  | { action: "reject"; reason: string; note?: string; suggestionsViewed: boolean };

/**
 * Builds a decision from a reviewer's input, or returns the problems that
 * stop it. Used by the curation tool, so its rules are the shop's rules.
 */
export function buildDecision(
  variant: ProductVariant,
  input: ReviewInput,
  meta: { reviewer: string; reviewedAt: string; synthetic: boolean },
): { decision: CurationDecision; problems: string[] } {
  const approve = input.action === "approve";
  const decision: CurationDecision = {
    variantId: variant.id,
    productId: variant.productId,
    status: approve ? "approved" : "rejected",
    seasons: approve ? seasonSlugs.filter((season) => input.seasons.includes(season)) : [],
    checks: approve ? { imagery: input.checks.imagery === true, colour: input.checks.colour === true } : { imagery: false, colour: false },
    evidence: evidenceKey(variant.colour),
    reason: approve ? null : ((input.reason in rejectionReasons ? input.reason : null) as RejectionReason | null),
    note: String(input.note ?? "").trim().slice(0, 500),
    suggestionsViewed: input.suggestionsViewed === true,
    reviewer: meta.reviewer,
    reviewedAt: meta.reviewedAt,
    synthetic: meta.synthetic,
  };
  const problems = decisionProblems(decision, variant);
  if (approve && input.seasons.some((season) => !isSeasonSlug(season))) problems.push("Unknown season.");
  return { decision, problems };
}
