#!/usr/bin/env node
// Refuses to deploy unless the build output is exactly one Worker with the
// expected name and no routes or domains. Run by the deploy workflows between
// the build and `cf deploy`, so a wrong LOOK_PALETTE_ENV or config change
// cannot send a deploy to another Worker. The deploy tokens are also scoped
// to a single Worker (docs/CLOUDFLARE.md, API tokens).
//
// Usage: node scripts/check-worker-target.mjs look-palette|look-palette-staging
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const WORKER_NAMES = ["look-palette", "look-palette-staging"];
const OUTPUT_WORKERS = ".cloudflare/output/v1/workers";

/** Returns the reasons these built Worker configs must not be deployed as `expected`. */
export function checkWorkerTarget(configs, expected) {
  if (!WORKER_NAMES.includes(expected)) {
    return [`Unknown target ${JSON.stringify(expected)}; expected one of ${WORKER_NAMES.join(", ")}.`];
  }
  if (configs.length !== 1) {
    return [`Expected exactly one Worker in the build output, found ${configs.length}.`];
  }
  const [config] = configs;
  const problems = [];
  if (config.name !== expected) {
    problems.push(`The build is for Worker ${JSON.stringify(config.name)}, not ${JSON.stringify(expected)}.`);
  }
  for (const key of ["routes", "route", "domains"]) {
    if (config[key] !== undefined && config[key] !== null) {
      problems.push(`The build declares ${key}. Hostnames are attached by hand at the approved cutover.`);
    }
  }
  return problems;
}

function readConfigs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((entry) => path.join(dir, entry, "worker.config.json"))
    .filter((file) => existsSync(file))
    .map((file) => JSON.parse(readFileSync(file, "utf8")));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const expected = process.argv[2];
  const problems = checkWorkerTarget(readConfigs(OUTPUT_WORKERS), expected);
  if (problems.length) {
    console.error("Refusing to deploy:");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(`Build output targets ${expected} only.`);
}
