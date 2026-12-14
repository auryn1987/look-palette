import { v } from "convex/values";
import { shopCategorySlugs, shopProviders } from "./shopModel";

/** Argument and table validators for the shop catalogue (shapes only; rules are in shopModel.ts). */
export const shopColourwayFields = {
  provider: v.union(...shopProviders.map((provider) => v.literal(provider))),
  productId: v.string(),
  variantId: v.string(),
  category: v.union(...shopCategorySlugs.map((category) => v.literal(category))),
  status: v.union(v.literal("active"), v.literal("retired")),
  addedBy: v.string(),
  addedAt: v.string(),
};
export const shopColourwayValidator = v.object(shopColourwayFields);

export const shopDecisionValidator = v.object({
  variantId: v.string(),
  productId: v.string(),
  status: v.union(v.literal("approved"), v.literal("rejected")),
  seasons: v.array(v.string()),
  checks: v.object({ imagery: v.boolean(), colour: v.boolean() }),
  evidence: v.string(),
  reason: v.union(v.string(), v.null()),
  note: v.string(),
  suggestionsViewed: v.boolean(),
  reviewer: v.string(),
  reviewedAt: v.string(),
  synthetic: v.boolean(),
});
