/**
 * In-memory catalogue and curation stores, loadable from and exportable to a
 * JSON snapshot. Used by tests, the synthetic shop catalogue (a bundled,
 * read-only snapshot: Workers have no filesystem) and the local curation
 * tool (which writes the snapshot back to disk).
 */

import { type CurationDecision, createLedger, decisionProblems } from "../curation";
import { isShopCategory } from "../categories";
import {
  type CatalogueStore,
  type CuratedColourway,
  type CurationEvent,
  type CurationStore,
  type RetentionPolicy,
  StoreError,
  colourwayStorageProblems,
  decisionStorageProblems,
  defaultRetentionPolicy,
} from "./types";

export interface StoreSnapshot {
  version: 1;
  colourways: CuratedColourway[];
  decisions: CurationDecision[];
  history: CurationEvent[];
}

export interface MemoryStores {
  catalogue: CatalogueStore;
  curation: CurationStore;
  /** A deterministic copy of everything stored, for writing back to disk. */
  snapshot(): StoreSnapshot;
}

const byVariant = <T extends { variantId: string }>(x: T, y: T) => x.variantId.localeCompare(y.variantId);
const clone = <T>(value: T): T => structuredClone(value);

export function createMemoryStores(
  initial: StoreSnapshot = { version: 1, colourways: [], decisions: [], history: [] },
  options: { policy?: RetentionPolicy; readOnly?: boolean } = {},
): MemoryStores {
  const policy = options.policy ?? defaultRetentionPolicy;
  if (initial.version !== 1) throw new StoreError("Unknown snapshot version.");

  const colourways = new Map<string, CuratedColourway>();
  const decisions = new Map<string, CurationDecision>();
  const history: CurationEvent[] = [];

  const writable = () => {
    if (options.readOnly) throw new StoreError("This store is read-only.");
  };
  const putColourway = (colourway: CuratedColourway) => {
    const problems = colourwayStorageProblems(colourway, policy);
    if (!isShopCategory(colourway.category)) problems.push("Unknown category.");
    if (problems.length) throw new StoreError(`${colourway.variantId}: ${problems.join(" ")}`);
    colourways.set(colourway.variantId, clone(colourway));
  };
  const validateDecision = (decision: CurationDecision) => {
    const storageProblems = decisionStorageProblems(decision);
    if (storageProblems.length) throw new StoreError(storageProblems.join(" "));
    const colourway = colourways.get(decision.variantId);
    const problems = decisionProblems(decision);
    if (!colourway) problems.push("Only catalogued colourways can be curated.");
    else if (colourway.productId !== decision.productId) problems.push("Decision is for another product.");
    else if (decision.synthetic !== (colourway.provider === "fixtures")) problems.push("Decision source does not match the catalogue.");
    if (problems.length) throw new StoreError(`${decision.variantId}: ${problems.join(" ")}`);
  };
  const validateEvent = (event: CurationEvent) => {
    if (!event || typeof event.by !== "string" || !event.by.trim() ||
        typeof event.at !== "string" || Number.isNaN(Date.parse(event.at))) {
      throw new StoreError("Invalid history reviewer or date.");
    }
    const keys = Object.keys(event).sort().join(",");
    if (event.type === "decided") {
      if (keys !== "at,by,decision,type,variantId" || event.decision?.variantId !== event.variantId) {
        throw new StoreError("Invalid decision event.");
      }
      validateDecision(event.decision);
    } else if (!colourways.has(event.variantId) || (event.type !== "cleared" && event.type !== "retired") || keys !== "at,by,type,variantId") {
      throw new StoreError("Invalid history event.");
    }
  };

  // Loading applies the same rules as writing, so a bad snapshot fails loudly.
  for (const colourway of initial.colourways) putColourway(colourway);
  for (const decision of initial.decisions) {
    validateDecision(decision);
    decisions.set(decision.variantId, clone(decision));
  }
  for (const event of initial.history) {
    validateEvent(event);
    history.push(clone(event));
  }

  const catalogue: CatalogueStore = {
    async listColourways(filter = {}) {
      return [...colourways.values()]
        .filter((c) => c.status === "active" && (!filter.category || c.category === filter.category))
        .sort(byVariant)
        .map(clone);
    },
    async getColourway(variantId) {
      const colourway = colourways.get(variantId);
      return colourway ? clone(colourway) : null;
    },
    async saveColourway(colourway) {
      writable();
      putColourway(colourway);
    },
    async retireColourway(variantId, by, at) {
      writable();
      const colourway = colourways.get(variantId);
      if (!colourway) throw new StoreError(`${variantId}: unknown colourway.`);
      const event = { type: "retired", variantId, by, at } as const;
      validateEvent(event);
      putColourway({ ...colourway, status: "retired" });
      history.push(event);
    },
  };

  const curation: CurationStore = {
    async getDecision(variantId) {
      const decision = decisions.get(variantId);
      return decision ? clone(decision) : null;
    },
    async listDecisions() {
      return [...decisions.values()].sort(byVariant).map(clone);
    },
    async recordDecision(decision, by, at) {
      writable();
      const event = { type: "decided", variantId: decision.variantId, decision, by, at } as const;
      validateEvent(event);
      decisions.set(decision.variantId, clone(decision));
      history.push(clone(event));
    },
    async clearDecision(variantId, by, at) {
      writable();
      if (!decisions.has(variantId)) return;
      const event = { type: "cleared", variantId, by, at } as const;
      validateEvent(event);
      decisions.delete(variantId);
      history.push(event);
    },
    async history(variantId) {
      return history.filter((event) => !variantId || event.variantId === variantId).map(clone);
    },
    async ledger() {
      return createLedger([...decisions.values()].map(clone));
    },
  };

  return {
    catalogue,
    curation,
    snapshot: () => ({
      version: 1,
      colourways: [...colourways.values()].sort(byVariant).map(clone),
      decisions: [...decisions.values()].sort(byVariant).map(clone),
      history: history.map(clone),
    }),
  };
}
