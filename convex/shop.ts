import { ConvexError, type Infer, v } from "convex/values";
import { type MutationCtx, type QueryCtx, mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireServer } from "./serverAuth";
import {
  STORABLE_PROVIDERS,
  type StoredColourway,
  type StoredDecision,
  colourwayStorageProblems,
  decisionStorageProblems,
  eventActorProblems,
  storedDecisionProblems,
} from "./shopModel";
import { shopColourwayValidator, shopDecisionValidator } from "./shopValidators";

/*
 * Curated shop catalogue and curation decisions (T15.4 step B). The Convex
 * adapter behind `CatalogueStore` and `CurationStore`
 * (`src/lib/shop/store/convex.ts`); it passes the same contract tests as the
 * in-memory stores.
 *
 * Every function requires the server secret from the start (no rollout
 * switch). Rules are shared with the website (`shopModel.ts`) and applied to
 * every write, current decision and history event alike. Records from a
 * provider without written retention permission are refused
 * (`STORABLE_PROVIDERS`).
 */

type Ctx = QueryCtx | MutationCtx;
type HistoryEvent =
  | { type: "decided"; variantId: string; decision: StoredDecision; by: string; at: string }
  | { type: "cleared" | "retired"; variantId: string; by: string; at: string };

const snapshotValidator = v.object({
  version: v.literal(1),
  colourways: v.array(shopColourwayValidator),
  decisions: v.array(shopDecisionValidator),
  history: v.array(
    v.object({
      type: v.union(v.literal("decided"), v.literal("cleared"), v.literal("retired")),
      variantId: v.string(),
      by: v.string(),
      at: v.string(),
      decision: v.optional(shopDecisionValidator),
    }),
  ),
});
type Snapshot = Infer<typeof snapshotValidator>;

function refuse(problems: string[], variantId?: string) {
  if (problems.length) throw new ConvexError(variantId ? `${variantId}: ${problems.join(" ")}` : problems.join(" "));
}

function colourwayOf(doc: Doc<"shopColourways">): StoredColourway {
  const { provider, productId, variantId, category, status, addedBy, addedAt } = doc;
  return { provider, productId, variantId, category, status, addedBy, addedAt };
}

function decisionOf(doc: Doc<"shopDecisions"> | StoredDecision): StoredDecision {
  const { variantId, productId, status, seasons, checks, evidence, reason, note, suggestionsViewed, reviewer, reviewedAt, synthetic } = doc;
  return {
    variantId, productId, status, seasons: [...seasons], checks: { imagery: checks.imagery, colour: checks.colour },
    evidence, reason, note, suggestionsViewed, reviewer, reviewedAt, synthetic,
  };
}

function eventOf(doc: Doc<"shopCurationEvents">): HistoryEvent {
  const { type, variantId, by, at } = doc;
  return type === "decided" ? { type, variantId, decision: decisionOf(doc.decision!), by, at } : { type, variantId, by, at };
}

const byVariant = <T extends { variantId: string }>(x: T, y: T) => x.variantId.localeCompare(y.variantId);

async function findColourway(ctx: Ctx, variantId: string) {
  return ctx.db.query("shopColourways").withIndex("by_variant", (q) => q.eq("variantId", variantId)).unique();
}

async function findDecision(ctx: Ctx, variantId: string) {
  return ctx.db.query("shopDecisions").withIndex("by_variant", (q) => q.eq("variantId", variantId)).unique();
}

async function putColourway(ctx: MutationCtx, colourway: StoredColourway) {
  refuse(colourwayStorageProblems(colourway, STORABLE_PROVIDERS), colourway.variantId);
  const existing = await findColourway(ctx, colourway.variantId);
  if (existing) await ctx.db.replace(existing._id, colourway);
  else await ctx.db.insert("shopColourways", colourway);
}

async function checkDecision(ctx: Ctx, decision: StoredDecision) {
  // Shape problems are reported without the id, as the in-memory store does.
  refuse(decisionStorageProblems(decision));
  const colourway = await findColourway(ctx, decision.variantId);
  refuse(storedDecisionProblems(decision, colourway && colourwayOf(colourway)), decision.variantId);
}

/** The same checks for every history event, whether written now or imported. */
async function checkEvent(ctx: Ctx, event: { type: string; variantId: string; by: string; at: string; decision?: StoredDecision }) {
  refuse(eventActorProblems(event.by, event.at));
  if (event.type === "decided") {
    if (!event.decision || event.decision.variantId !== event.variantId) refuse(["Invalid decision event."]);
    await checkDecision(ctx, event.decision!);
  } else if (event.decision !== undefined || !(await findColourway(ctx, event.variantId))) {
    refuse(["Invalid history event."]);
  }
}

export const listColourways = query({
  args: { serverSecret: v.string(), category: v.optional(shopColourwayValidator.fields.category) },
  handler: async (ctx, { serverSecret, category }) => {
    requireServer(serverSecret);
    const docs = await ctx.db
      .query("shopColourways")
      .withIndex("by_status_category", (q) => (category ? q.eq("status", "active").eq("category", category) : q.eq("status", "active")))
      .collect();
    return docs.map(colourwayOf).sort(byVariant);
  },
});

export const getColourway = query({
  args: { serverSecret: v.string(), variantId: v.string() },
  handler: async (ctx, { serverSecret, variantId }) => {
    requireServer(serverSecret);
    const doc = await findColourway(ctx, variantId);
    return doc ? colourwayOf(doc) : null;
  },
});

export const saveColourway = mutation({
  args: { serverSecret: v.string(), colourway: shopColourwayValidator },
  handler: async (ctx, { serverSecret, colourway }) => {
    requireServer(serverSecret);
    await putColourway(ctx, colourway);
  },
});

export const retireColourway = mutation({
  args: { serverSecret: v.string(), variantId: v.string(), by: v.string(), at: v.string() },
  handler: async (ctx, { serverSecret, variantId, by, at }) => {
    requireServer(serverSecret);
    const doc = await findColourway(ctx, variantId);
    if (!doc) refuse(["unknown colourway."], variantId);
    const event = { type: "retired" as const, variantId, by, at };
    await checkEvent(ctx, event);
    await putColourway(ctx, { ...colourwayOf(doc!), status: "retired" });
    await ctx.db.insert("shopCurationEvents", event);
  },
});

export const getDecision = query({
  args: { serverSecret: v.string(), variantId: v.string() },
  handler: async (ctx, { serverSecret, variantId }) => {
    requireServer(serverSecret);
    const doc = await findDecision(ctx, variantId);
    return doc ? decisionOf(doc) : null;
  },
});

export const listDecisions = query({
  args: { serverSecret: v.string() },
  handler: async (ctx, { serverSecret }) => {
    requireServer(serverSecret);
    return (await ctx.db.query("shopDecisions").collect()).map(decisionOf).sort(byVariant);
  },
});

export const recordDecision = mutation({
  args: { serverSecret: v.string(), decision: shopDecisionValidator, by: v.string(), at: v.string() },
  handler: async (ctx, { serverSecret, decision, by, at }) => {
    requireServer(serverSecret);
    const event = { type: "decided" as const, variantId: decision.variantId, decision, by, at };
    await checkEvent(ctx, event);
    const existing = await findDecision(ctx, decision.variantId);
    if (existing) await ctx.db.replace(existing._id, decision);
    else await ctx.db.insert("shopDecisions", decision);
    await ctx.db.insert("shopCurationEvents", event);
  },
});

export const clearDecision = mutation({
  args: { serverSecret: v.string(), variantId: v.string(), by: v.string(), at: v.string() },
  handler: async (ctx, { serverSecret, variantId, by, at }) => {
    requireServer(serverSecret);
    const existing = await findDecision(ctx, variantId);
    if (!existing) return;
    const event = { type: "cleared" as const, variantId, by, at };
    await checkEvent(ctx, event);
    await ctx.db.delete(existing._id);
    await ctx.db.insert("shopCurationEvents", event);
  },
});

export const history = query({
  args: { serverSecret: v.string(), variantId: v.optional(v.string()) },
  handler: async (ctx, { serverSecret, variantId }) => {
    requireServer(serverSecret);
    const docs = variantId
      ? await ctx.db.query("shopCurationEvents").withIndex("by_variant", (q) => q.eq("variantId", variantId)).collect()
      : await ctx.db.query("shopCurationEvents").collect();
    return docs.sort((x, y) => x._creationTime - y._creationTime).map(eventOf);
  },
});

/** Everything stored, in the snapshot format of the in-memory stores. */
export const exportSnapshot = query({
  args: { serverSecret: v.string() },
  handler: async (ctx, { serverSecret }): Promise<Snapshot> => {
    requireServer(serverSecret);
    const colourways = (await ctx.db.query("shopColourways").collect()).map(colourwayOf).sort(byVariant);
    const decisions = (await ctx.db.query("shopDecisions").collect()).map(decisionOf).sort(byVariant);
    const events = (await ctx.db.query("shopCurationEvents").collect()).sort((x, y) => x._creationTime - y._creationTime);
    return { version: 1, colourways, decisions, history: events.map(eventOf) };
  },
});

/**
 * Loads a snapshot (e.g. the synthetic fixture store) into an empty
 * deployment, applying exactly the rules used for writes. All or nothing.
 */
export const importSnapshot = mutation({
  args: { serverSecret: v.string(), snapshot: snapshotValidator },
  handler: async (ctx, { serverSecret, snapshot }) => {
    requireServer(serverSecret);
    for (const table of ["shopColourways", "shopDecisions", "shopCurationEvents"] as const) {
      if (await ctx.db.query(table).first()) refuse(["The shop catalogue is not empty."]);
    }
    for (const colourway of snapshot.colourways) await putColourway(ctx, colourway);
    for (const decision of snapshot.decisions) {
      await checkDecision(ctx, decision);
      if (await findDecision(ctx, decision.variantId)) refuse(["Duplicate decision."], decision.variantId);
      await ctx.db.insert("shopDecisions", decision);
    }
    for (const event of snapshot.history) {
      await checkEvent(ctx, event);
      await ctx.db.insert("shopCurationEvents", event);
    }
  },
});
