/**
 * Convex catalogue and curation stores (T15.4 step B): the same interfaces
 * and contract as `memory.ts`, persisted in Convex (`convex/shop.ts`).
 *
 * Every call carries the server secret, so this module is for server code
 * only. Records are checked here with the shared rules before they are sent,
 * and Convex checks them again; Convex alone decides which providers may be
 * stored (`STORABLE_PROVIDERS`). Not wired into the shop yet: the preview
 * keeps the bundled synthetic store.
 */

import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { STORABLE_PROVIDERS } from "../../../../convex/shopModel";
import { createLedger } from "../curation";
import { getConvexServerSecret, isConvexConfigured, runMutation, runQuery } from "@/lib/convex-server";
import { type StoreSnapshot, createMemoryStores } from "./memory";
import {
  type CatalogueStore,
  type CurationEvent,
  type CurationStore,
  StoreError,
  colourwayStorageProblems,
  decisionStorageProblems,
  eventActorProblems,
} from "./types";

/** Runs a Convex function with the server secret added. */
export interface ConvexShopTransport {
  query<Q extends FunctionReference<"query">>(ref: Q, args: Omit<FunctionArgs<Q>, "serverSecret">): Promise<FunctionReturnType<Q>>;
  mutation<M extends FunctionReference<"mutation">>(ref: M, args: Omit<FunctionArgs<M>, "serverSecret">): Promise<FunctionReturnType<M>>;
}

export interface ConvexStores {
  catalogue: CatalogueStore;
  curation: CurationStore;
  snapshot(): Promise<StoreSnapshot>;
  /** Loads a snapshot into an empty deployment, with the same rules as writes. */
  importSnapshot(snapshot: StoreSnapshot): Promise<void>;
}

/** Convex refusals (ConvexError) become StoreErrors with the same message as the in-memory stores. */
async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const data = (error as { data?: unknown })?.data;
    if (typeof data === "string") throw new StoreError(data);
    throw error;
  }
}

function check(problems: string[], variantId?: string) {
  if (problems.length) throw new StoreError(variantId ? `${variantId}: ${problems.join(" ")}` : problems.join(" "));
}

export function createConvexStores(transport: ConvexShopTransport): ConvexStores {
  const catalogue: CatalogueStore = {
    listColourways: (filter = {}) => call(() => transport.query(api.shop.listColourways, filter.category ? { category: filter.category } : {})),
    getColourway: (variantId) => call(() => transport.query(api.shop.getColourway, { variantId })),
    async saveColourway(colourway) {
      check(colourwayStorageProblems(colourway, { storableProviders: STORABLE_PROVIDERS }), colourway.variantId);
      await call(() => transport.mutation(api.shop.saveColourway, { colourway }));
    },
    async retireColourway(variantId, by, at) {
      check(eventActorProblems(by, at));
      await call(() => transport.mutation(api.shop.retireColourway, { variantId, by, at }));
    },
  };

  const curation: CurationStore = {
    getDecision: (variantId) => call(() => transport.query(api.shop.getDecision, { variantId })) as ReturnType<CurationStore["getDecision"]>,
    listDecisions: () => call(() => transport.query(api.shop.listDecisions, {})) as ReturnType<CurationStore["listDecisions"]>,
    async recordDecision(decision, by, at) {
      check(decisionStorageProblems(decision));
      check(eventActorProblems(by, at));
      await call(() => transport.mutation(api.shop.recordDecision, { decision, by, at }));
    },
    async clearDecision(variantId, by, at) {
      check(eventActorProblems(by, at));
      await call(() => transport.mutation(api.shop.clearDecision, { variantId, by, at }));
    },
    history: (variantId) =>
      call(() => transport.query(api.shop.history, variantId === undefined ? {} : { variantId })) as Promise<CurationEvent[]>,
    async ledger() {
      return createLedger(await curation.listDecisions());
    },
  };

  return {
    catalogue,
    curation,
    snapshot: () => call(() => transport.query(api.shop.exportSnapshot, {})) as Promise<StoreSnapshot>,
    async importSnapshot(snapshot) {
      // Loading into memory applies every rule (and fails on extra fields)
      // before anything is sent; Convex then applies the same rules again.
      createMemoryStores(snapshot, { policy: { storableProviders: STORABLE_PROVIDERS } });
      await call(() => transport.mutation(api.shop.importSnapshot, { snapshot }));
    },
  };
}

/**
 * Stores on this environment's Convex deployment, or null when it has no
 * Convex URL or server secret. Server code only: calls carry the secret.
 */
export function getConvexStores(env: Record<string, string | undefined> = process.env): ConvexStores | null {
  const serverSecret = getConvexServerSecret(env);
  if (!serverSecret || !isConvexConfigured(env)) return null;
  return createConvexStores({
    query: (ref, args) => runQuery(ref, { ...args, serverSecret } as never),
    mutation: (ref, args) => runMutation(ref, { ...args, serverSecret } as never),
  });
}
