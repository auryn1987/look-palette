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
import { colourwayStorageProblems as sharedColourwayProblems } from "../../../../convex/shopModel";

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

/**
 * Problems that stop a colourway being stored, under a retention policy.
 * The rules themselves are shared with Convex (`convex/shopModel.ts`).
 */
export function colourwayStorageProblems(colourway: CuratedColourway, policy: RetentionPolicy): string[] {
  return sharedColourwayProblems(colourway, policy.storableProviders);
}

export { decisionStorageProblems, eventActorProblems, storedDecisionProblems } from "../../../../convex/shopModel";
