/**
 * Storage rules for the curated shop catalogue (T15.4), shared by the
 * website's stores (`src/lib/shop/store`) and the Convex functions
 * (`convex/shop.ts`), so every adapter applies the same checks to writes,
 * current decisions and history.
 *
 * Only data we own is stored: colourway ids, our category, and the decisions
 * people make. Provider data (titles, images, colours, offers) is never
 * stored. Records from a provider are refused until its retention is
 * permitted in writing; for Convex that list is `STORABLE_PROVIDERS`, a code
 * change that needs owner approval.
 */

export const shopProviders = ["fixtures", "channel3"] as const;
export type ShopProviderId = (typeof shopProviders)[number];

/** Providers whose records Convex may store. Fixtures only until permission is confirmed in writing. */
export const STORABLE_PROVIDERS: readonly ShopProviderId[] = ["fixtures"];

export const shopCategorySlugs = ["tops", "knitwear", "dresses", "outerwear", "bottoms", "accessories"] as const;
export type ShopCategorySlug = (typeof shopCategorySlugs)[number];

/** Must equal `seasonSlugs` in `src/lib/seasons` (tested). */
export const shopSeasons = [
  "light-spring", "warm-spring", "clear-spring",
  "light-summer", "cool-summer", "soft-summer",
  "soft-autumn", "warm-autumn", "deep-autumn",
  "deep-winter", "cool-winter", "clear-winter",
] as const;

/** Must equal the keys of `rejectionReasons` in `src/lib/shop/curation.ts` (tested). */
export const rejectionReasonKeys = [
  "wrong-imagery", "colour-mismatch", "print-or-multicolour", "ambiguous", "not-suitable", "other",
] as const;

export interface StoredColourway {
  provider: ShopProviderId;
  productId: string;
  variantId: string;
  category: ShopCategorySlug;
  status: "active" | "retired";
  addedBy: string;
  addedAt: string;
}

export interface StoredDecision {
  variantId: string;
  productId: string;
  status: "approved" | "rejected";
  seasons: string[];
  checks: { imagery: boolean; colour: boolean };
  evidence: string;
  reason: string | null;
  note: string;
  suggestionsViewed: boolean;
  reviewer: string;
  reviewedAt: string;
  synthetic: boolean;
}

const colourwayKeys = ["provider", "productId", "variantId", "category", "status", "addedBy", "addedAt"].sort().join(",");
const decisionKeys = [
  "variantId", "productId", "status", "seasons", "checks", "evidence", "reason", "note",
  "suggestionsViewed", "reviewer", "reviewedAt", "synthetic",
].sort().join(",");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const keysOf = (value: Record<string, unknown>) => Object.keys(value).sort().join(",");
const isText = (value: unknown): value is string => typeof value === "string";
const isDate = (value: unknown) => isText(value) && !Number.isNaN(Date.parse(value));

/**
 * Problems that stop a colourway being stored. The exact key set keeps
 * provider-derived fields out.
 */
export function colourwayStorageProblems(colourway: unknown, storableProviders: readonly string[]): string[] {
  if (!isRecord(colourway) || keysOf(colourway) !== colourwayKeys) return ["Only owned colourway fields can be stored."];
  const problems: string[] = [];
  if (!storableProviders.includes(colourway.provider as string)) {
    problems.push(`Records from ${String(colourway.provider)} can't be stored until retention is permitted in writing.`);
  }
  if (!isText(colourway.productId) || !colourway.productId || !isText(colourway.variantId) || !colourway.variantId) {
    problems.push("Product and colourway ids are required.");
  }
  if (!(shopCategorySlugs as readonly unknown[]).includes(colourway.category)) problems.push("Unknown category.");
  if (colourway.status !== "active" && colourway.status !== "retired") problems.push("Unknown status.");
  if (!isText(colourway.addedBy) || !colourway.addedBy.trim() || !isDate(colourway.addedAt)) {
    problems.push("Who added it, and when, are required.");
  }
  return problems;
}

/** Shape checks: only owned fields, of the right types, with a hashed evidence fingerprint. */
export function decisionStorageProblems(decision: unknown): string[] {
  if (!isRecord(decision) || keysOf(decision) !== decisionKeys ||
      !isRecord(decision.checks) || keysOf(decision.checks) !== "colour,imagery") {
    return ["Only owned decision fields can be stored."];
  }
  if (typeof decision.checks.imagery !== "boolean" || typeof decision.checks.colour !== "boolean" ||
      typeof decision.suggestionsViewed !== "boolean" || typeof decision.synthetic !== "boolean" ||
      !isText(decision.variantId) || !isText(decision.productId) ||
      !isText(decision.reviewer) || !isText(decision.reviewedAt) || !isText(decision.note) ||
      !Array.isArray(decision.seasons) || !decision.seasons.every(isText) ||
      (decision.reason !== null && !isText(decision.reason)) ||
      !isText(decision.evidence) || !/^v1:[0-9a-f]{16}$/.test(decision.evidence)) {
    return ["Invalid decision fields or evidence fingerprint."];
  }
  return [];
}

/**
 * The review rules that don't need the provider's product data: a reviewer
 * and date, known seasons, and what approval and rejection each require.
 * `decisionProblems` in `src/lib/shop/curation.ts` adds the checks against
 * the live colourway.
 */
export function decisionRuleProblems(decision: StoredDecision): string[] {
  const problems: string[] = [];
  if (!decision.reviewer.trim()) problems.push("A reviewer is required.");
  if (!isDate(decision.reviewedAt)) problems.push("The review date is invalid.");
  if (new Set(decision.seasons).size !== decision.seasons.length) problems.push("Seasons are repeated.");
  if (decision.seasons.some((season) => !(shopSeasons as readonly string[]).includes(season))) problems.push("Unknown season.");

  if (decision.status === "approved") {
    if (decision.seasons.length === 0) problems.push("Approval needs at least one season.");
    if (!decision.checks.imagery) problems.push("Approval needs the imagery to be confirmed.");
    if (!decision.checks.colour) problems.push("Approval needs the colour evidence to be confirmed.");
    if (decision.reason) problems.push("An approval has no rejection reason.");
  } else if (decision.status === "rejected") {
    if (decision.seasons.length > 0) problems.push("A rejection has no seasons.");
    if (!decision.reason || !(rejectionReasonKeys as readonly string[]).includes(decision.reason)) {
      problems.push("A rejection needs a reason.");
    }
  } else {
    problems.push("Unknown status.");
  }
  return problems;
}

/** A decision may only be stored for a catalogued colourway of the same product and source. */
export function decisionCatalogueProblems(decision: StoredDecision, colourway: StoredColourway | null): string[] {
  if (!colourway) return ["Only catalogued colourways can be curated."];
  if (colourway.productId !== decision.productId) return ["Decision is for another product."];
  if (decision.synthetic !== (colourway.provider === "fixtures")) return ["Decision source does not match the catalogue."];
  return [];
}

/** Every check a stored decision must pass, current or historical, in the order the stores apply them. */
export function storedDecisionProblems(decision: unknown, colourway: StoredColourway | null): string[] {
  const shape = decisionStorageProblems(decision);
  if (shape.length) return shape;
  const valid = decision as StoredDecision;
  return [...decisionRuleProblems(valid), ...decisionCatalogueProblems(valid, colourway)];
}

/** Who made a change and when: required on every history event. */
export function eventActorProblems(by: unknown, at: unknown): string[] {
  return isText(by) && by.trim() && isDate(at) ? [] : ["Invalid history reviewer or date."];
}
