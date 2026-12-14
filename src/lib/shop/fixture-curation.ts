/**
 * SYNTHETIC curation decisions for the fixture catalogue, recorded by the
 * local curation tool (`npm run shop:curate`, which edits the JSON file).
 *
 * Only synthetic decisions live in the repository. Decisions about real
 * provider products need confirmed retention permission and a private store
 * first (docs/SHOP-ARCHITECTURE.md).
 */

import { type CurationDecision, type CurationLedger, createLedger } from "./curation";
import decisions from "./fixture-curation.json";

export const fixtureCurationDecisions = decisions as unknown as readonly CurationDecision[];

export function getCurationLedger(): CurationLedger {
  return createLedger(fixtureCurationDecisions);
}
