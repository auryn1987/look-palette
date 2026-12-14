/**
 * The SYNTHETIC catalogue and curation decisions for the fixture products,
 * as a read-only store bundled with the app. Edited with the local curation
 * tool (`npm run shop:curate`), which rewrites the JSON snapshot.
 *
 * Only synthetic records live in the repository. Real provider records need
 * written retention permission and a private store (T15.4 step B).
 */

import snapshot from "./fixture-store.json";
import { type MemoryStores, type StoreSnapshot, createMemoryStores } from "./store/memory";

export const fixtureSnapshot = snapshot as unknown as StoreSnapshot;

let stores: MemoryStores | null = null;

export function getFixtureStores(): MemoryStores {
  stores ??= createMemoryStores(fixtureSnapshot, { readOnly: true });
  return stores;
}
