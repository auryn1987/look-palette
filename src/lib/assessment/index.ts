/**
 * Browser-only 12-season self-assessment. Pure functions over static data: no
 * network, storage or AI calls. Consumers only need the resulting season slug.
 */
export * from "./types";
export * from "./questions";
export { personProfiles } from "./profiles";
export {
  RUBRIC_VERSION,
  assess,
  decide,
  nextFollowUp,
  rankSeasons,
  summarise,
  thresholds,
  type Thresholds,
} from "./score";
