/**
 * Provider-independent storage for the curated catalogue and its curation
 * decisions (T15.4 step A).
 *
 * Only data **we own** is stored: which provider colourways we curate, how we
 * classify them, and the decisions people make about them. Everything the
 * provider supplies (titles, images, colours, offers, prices) is fetched
 * fresh and never stored here. Records from a provider are refused until its
 * retention permission is confirmed (`RetentionPolicy`).
 *
 * Adapters: `memory.ts` (tests, synthetic data, local tool snapshots).
 * A Convex adapter follows in step B and must pass the same contract tests.
 */

import type { CurationDecision, CurationLedger } from "../curation";
import type { ProviderId, ShopCategorySlug } from "../types";

/** One provider colourway we have chosen to curate. Ids and our own classification only. */
export interface CuratedColourway {
  provider: ProviderId;
  /** The provider's product (Channel3: the colourway's own product id). */
  productId: string;
  /** The exact colourway. */
  variantId: string;
  /** Our category, not the provider's. */
  category: ShopCategorySlug;
  /** `retired` colourways stay on record but never appear in the shop. */
  status: "active" | "retired";
  addedBy: string;
  addedAt: string;
}

/** Append-only history of catalogue and curation changes. */
export type CurationEvent =
  | { type: "decided"; variantId: string; decision: CurationDecision; by: string; at: string }
  | { type: "cleared"; variantId: string; by: string; at: string }
  | { type: "retired"; variantId: string; by: string; at: string };

/** Which providers' records may be stored. Fixtures only until permission is confirmed in writing. */
export interface RetentionPolicy {
  storableProviders: readonly ProviderId[];
}

export const defaultRetentionPolicy: RetentionPolicy = { storableProviders: ["fixtures"] };

export interface CatalogueStore {
  /** Active colourways, optionally in one category, in a stable order. */
  listColourways(filter?: { category?: ShopCategorySlug }): Promise<CuratedColourway[]>;
  getColourway(variantId: string): Promise<CuratedColourway | null>;
  /** Adds or updates a colourway. Rejects records the retention policy doesn't allow. */
  saveColourway(colourway: CuratedColourway): Promise<void>;
  retireColourway(variantId: string, by: string, at: string): Promise<void>;
}

export interface CurationStore {
  getDecision(variantId: string): Promise<CurationDecision | null>;
  listDecisions(): Promise<CurationDecision[]>;
  /** Records a decision for a catalogued colourway and appends it to the history. */
  recordDecision(decision: CurationDecision, by: string, at: string): Promise<void>;
  /** Removes the current decision (the colourway becomes unreviewed) and appends that to the history. */
  clearDecision(variantId: string, by: string, at: string): Promise<void>;
  history(variantId?: string): Promise<CurationEvent[]>;
  /** A synchronous view of current decisions, for one page render. */
  ledger(): Promise<CurationLedger>;
}

export class StoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoreError";
  }
}

const colourwayKeys = ["provider", "productId", "variantId", "category", "status", "addedBy", "addedAt"].sort().join(",");
const decisionKeys = [
  "variantId", "productId", "status", "seasons", "checks", "evidence", "reason", "note",
  "suggestionsViewed", "reviewer", "reviewedAt", "synthetic",
].sort().join(",");

/**
 * Problems that stop a record being stored. Exact key sets keep
 * provider-derived fields (titles, images, colours, offers) out.
 */
export function colourwayStorageProblems(colourway: CuratedColourway, policy: RetentionPolicy): string[] {
  const problems: string[] = [];
  if (Object.keys(colourway).sort().join(",") !== colourwayKeys) problems.push("Only owned colourway fields can be stored.");
  if (!policy.storableProviders.includes(colourway.provider)) {
    problems.push(`Records from ${colourway.provider} can't be stored until retention is permitted in writing.`);
  }
  if (!colourway.productId || !colourway.variantId) problems.push("Product and colourway ids are required.");
  if (colourway.status !== "active" && colourway.status !== "retired") problems.push("Unknown status.");
  if (!colourway.addedBy.trim() || Number.isNaN(Date.parse(colourway.addedAt))) problems.push("Who added it, and when, are required.");
  return problems;
}

export function decisionStorageProblems(decision: CurationDecision): string[] {
  if (!decision || Object.keys(decision).sort().join(",") !== decisionKeys ||
      !decision.checks || Object.keys(decision.checks).sort().join(",") !== "colour,imagery") {
    return ["Only owned decision fields can be stored."];
  }
  if (typeof decision.checks.imagery !== "boolean" || typeof decision.checks.colour !== "boolean" ||
      typeof decision.suggestionsViewed !== "boolean" || typeof decision.synthetic !== "boolean" ||
      typeof decision.reviewer !== "string" || typeof decision.reviewedAt !== "string" ||
      typeof decision.note !== "string" || !Array.isArray(decision.seasons) ||
      !decision.seasons.every((season) => typeof season === "string") ||
      (decision.reason !== null && typeof decision.reason !== "string") ||
      typeof decision.evidence !== "string" || !/^v1:[0-9a-f]{16}$/.test(decision.evidence)) {
    return ["Invalid decision fields or evidence fingerprint."];
  }
  return [];
}
