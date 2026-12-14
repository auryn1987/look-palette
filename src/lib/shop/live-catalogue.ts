/**
 * The temporary live-staging curation set (T15.4 step F), in a compact form
 * that fits a Worker secret (Cloudflare limits a secret to about 5 kB).
 *
 * It holds the same owned fields as the stores, without repeated keys:
 * product and colourway ids, our category, who added it and when, and the
 * person's decision (status, seasons, checks, colour-evidence fingerprint,
 * reason, note, reviewer, date). No provider titles, images, colours, prices,
 * offers or links. Expanded records go through the stores' usual rules.
 */

import type { CurationDecision } from "./curation";
import type { CuratedColourway } from "./store/types";

/** [productId, variantId, category, addedBy, addedAt, status, seasons, imagery, colour, evidence, reason, note, suggestionsViewed, reviewer, reviewedAt] */
export type CompactItem = [
  string, string, string, string, string,
  "approved" | "rejected", string[], boolean, boolean, string, string | null, string, boolean, string, string,
];

export interface CompactLiveCatalogue {
  version: 2;
  merchants: string[];
  items: CompactItem[];
}

export interface ExpandedLiveCatalogue {
  colourways: CuratedColourway[];
  decisions: CurationDecision[];
  merchants: string[];
}

export function compactLiveCatalogue(colourways: CuratedColourway[], decisions: CurationDecision[], merchants: string[]): CompactLiveCatalogue {
  const byVariant = new Map(decisions.map((d) => [d.variantId, d]));
  return {
    version: 2,
    merchants,
    items: colourways.flatMap((c): CompactItem[] => {
      const d = byVariant.get(c.variantId);
      if (!d) return []; // Unreviewed colourways never appear, so they aren't kept.
      return [[c.productId, c.variantId, c.category, c.addedBy, c.addedAt, d.status, d.seasons, d.checks.imagery, d.checks.colour, d.evidence, d.reason, d.note, d.suggestionsViewed, d.reviewer, d.reviewedAt]];
    }),
  };
}

/** The records for the stores, or null if the shape is wrong. The stores then apply their own rules. */
export function expandLiveCatalogue(value: unknown): ExpandedLiveCatalogue | null {
  const x = value as CompactLiveCatalogue;
  if (!x || x.version !== 2 || !Array.isArray(x.merchants) || !x.merchants.every((m) => typeof m === "string") || !Array.isArray(x.items)) return null;
  if (!x.items.every((item) => Array.isArray(item) && item.length === 15)) return null;
  return {
    merchants: x.merchants,
    colourways: x.items.map(([productId, variantId, category, addedBy, addedAt]) => ({
      provider: "channel3", productId, variantId, category, status: "active", addedBy, addedAt,
    }) as CuratedColourway),
    decisions: x.items.map(([productId, variantId, , , , status, seasons, imagery, colour, evidence, reason, note, suggestionsViewed, reviewer, reviewedAt]) => ({
      variantId, productId, status, seasons, checks: { imagery, colour }, evidence, reason, note, suggestionsViewed, reviewer, reviewedAt, synthetic: false,
    }) as CurationDecision),
  };
}
