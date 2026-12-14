/**
 * Shop Your Palette domain model.
 *
 * Seven things are kept apart on purpose, so a product is never recommended
 * because its title or parent product happens to mention a suitable colour:
 *
 * 1. Product identity      `Product`        what the garment is (no colour, no price)
 * 2. Colour variant        `ProductVariant` one purchasable colourway of it
 * 3. Actual colour         `ColourEvidence` the measured colours of that variant
 * 4. Seasonal suitability  `VariantMatch`   computed by us from 3: a suggestion for reviewers only
 *                                           (publication needs a human `CurationDecision`, see curation.ts)
 * 5. Merchant offer        `Offer`          a retailer selling that variant
 * 6. Price and stock       `Offer.price` / `Offer.availability`, fetched fresh
 * 7. Affiliate destination `Offer.destination`, short-lived, fetched fresh
 */

import type { SeasonSlug } from "@/lib/seasons";
import type { ShopCategorySlug, ShopProviderId } from "../../../convex/shopModel";

export { shopCategorySlugs } from "../../../convex/shopModel";
export type { ShopCategorySlug };

/** Which catalogue a record came from. Fixtures are synthetic and never real offers. */
export type ProviderId = ShopProviderId;

/** 1. What the garment is. Deliberately carries no colour, price or link. */
export interface Product {
  provider: ProviderId;
  /** Stable id from the provider, e.g. a Channel3 product id. Safe to cache. */
  id: string;
  title: string;
  brand: string;
  category: ShopCategorySlug;
  variants: ProductVariant[];
  /** True for development fixtures. Synthetic records must say so in the UI. */
  synthetic: boolean;
}

/** 2. One colourway of a product, as the merchant sells it. */
export interface ProductVariant {
  id: string;
  productId: string;
  /**
   * The merchant's colour label, e.g. "Sage". Shown to visitors, but never
   * used for matching: "Sage" means different colours at different retailers.
   */
  merchantColourName: string;
  /** Provider option selection that identifies this variant, e.g. { Color: "Sage" }. */
  options: Record<string, string>;
  /** Set when colours were reviewed; `null` means not yet known. */
  colour: ColourEvidence | null;
  /**
   * A provider-hosted photo of this colourway, shown by URL only (never
   * downloaded, processed or stored) and fetched fresh with the product.
   * Fixtures have none and show an illustration instead.
   */
  image?: { url: string; alt: string } | null;
}

/**
 * 3. The colours a variant actually is. Each colour has a share of the
 * garment's visible surface, so trims and small prints can be weighed.
 */
export interface ColourEvidence {
  colours: { hex: string; coverage: number; label?: string }[];
  /**
   * Where the hex values came from: `curated` (a person compared the garment
   * with reference swatches), `merchant-hex` (the merchant's own swatch
   * value) or `provider` (measured by the shopping provider from its imagery,
   * e.g. Channel3 `colors`; a person confirms it before approval). A colour
   * name alone (`name-only`) never counts as evidence.
   */
  source: "curated" | "merchant-hex" | "provider" | "name-only";
  /** ISO date of the review, so stale evidence can be re-checked. */
  reviewedAt: string;
}

export type MatchStatus = "recommended" | "not-recommended" | "needs-review";
export type MatchTier = "close" | "good";

/** 4. Suitability of one variant for one season. Computed, never fetched. */
export interface VariantMatch {
  season: SeasonSlug;
  variantId: string;
  status: MatchStatus;
  /** Set only when recommended. */
  tier: MatchTier | null;
  /** Coverage-weighted distance to the palette (×100 OKLab units); lower is closer. */
  distance: number | null;
  /** Plain-language reasons, in order, for display and debugging. */
  reasons: string[];
  colours: ColourMatch[];
}

export interface ColourMatch {
  hex: string;
  coverage: number;
  /** Ignored colours are below the coverage threshold, e.g. buttons or trim. */
  role: "main" | "significant" | "ignored";
  neutral: boolean;
  /** Nearest palette swatch and its distance (×100 OKLab units). */
  nearest: {
    hex: string;
    name: string;
    distance: number;
    set: "colours" | "neutrals";
    /** A palette-guide swatch, or a proposed extended garment reference. */
    source: "palette" | "garment-reference";
  } | null;
  ok: boolean;
  reason: string;
}

export type Availability = "in-stock" | "out-of-stock" | "unknown";
export type OfferCondition = "new" | "used" | "unknown";

/** 5–7. A merchant selling one variant. Always fetched fresh before display. */
export interface Offer {
  variantId: string;
  /** Display name, e.g. "Sample Retailer A". */
  merchant: string;
  /** Stable merchant key (a domain, live), checked against the approved-merchant list. */
  merchantId: string;
  /** Only `new` offers are ever shown: no second-hand listings. */
  condition: OfferCondition;
  /** Minor units avoid floating-point prices. */
  price: { amountMinor: number; currency: "USD" } | null;
  availability: Availability;
  /**
   * The option selection the provider confirms this offer is for, e.g.
   * { Color: "Sage" } (Channel3: `variants.selected`). Providers may relax a
   * selection, so an offer is used only if this equals the variant's options.
   */
  selectedOptions: Record<string, string>;
  /**
   * Where "View at retailer" goes. `null` in fixtures: the preview never
   * links to a retailer. Live affiliate URLs are short-lived and must not be
   * cached or rewritten.
   */
  destination: string | null;
  /** When the offer was fetched. Offers older than the freshness window are refetched. */
  fetchedAt: string;
  synthetic: boolean;
}
