#!/usr/bin/env node
// Builds Look Palette for Cloudflare Workers (vinext), refusing anything that
// could mix environments. See docs/CLOUDFLARE.md.
//
// Usage: LOOK_PALETTE_ENV=preview|production node scripts/cloudflare-build.mjs
//
// - LOOK_PALETTE_ENV must be `production` or `preview`. Pages are prerendered
//   here, so this value decides what they contain, and cloudflare.config.ts
//   declares the same value on the Worker.
// - Vercel variables, the e2e analytics mock and (in production) the shop
//   preview flag are refused.
// - Local dotenv files are refused: vinext loads them like Next.js does, and
//   `.env.local` holds CONVEX_PROD_URL. Build from CI or a clean checkout.
// - After the build, no Convex URL may appear anywhere in the output. The
//   Worker reads it from its secret at runtime.
// - The security headers are added to the static assets' `_headers` file
//   (the Worker adds them to its own responses).
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { staticAssetHeadersFile } from "../worker/security-headers.mjs";

export const ALLOWED_TARGETS = ["production", "preview"];
const DOTENV_FILES = [".env", ".env.local", ".env.production", ".env.production.local"];

/** Returns the reasons this environment must not be built, if any. */
export function checkBuildEnvironment(env, { root = process.cwd(), fileExists = existsSync } = {}) {
  const problems = [];
  const target = env.LOOK_PALETTE_ENV;

  if (!ALLOWED_TARGETS.includes(target)) {
    problems.push(`LOOK_PALETTE_ENV must be one of ${ALLOWED_TARGETS.join(", ")} (got ${target ? JSON.stringify(target) : "nothing"}).`);
  }
  if (env.VERCEL || env.VERCEL_ENV) {
    problems.push("Vercel variables are set. Cloudflare builds must not run with VERCEL or VERCEL_ENV.");
  }
  if (env.LOOK_PALETTE_E2E_MOCK_ANALYTICS) {
    problems.push("LOOK_PALETTE_E2E_MOCK_ANALYTICS is for local browser tests only.");
  }
  if (target === "production" && env.LOOK_PALETTE_SHOP_PREVIEW) {
    problems.push("LOOK_PALETTE_SHOP_PREVIEW must not be set for a production build.");
  }
  for (const file of DOTENV_FILES) {
    if (fileExists(path.join(root, file))) {
      problems.push(`${file} exists. Build from CI or a clean checkout so local values cannot leak into the build.`);
    }
  }
  return problems;
}

// Convex deployment hostnames look like `word-word-123.convex.cloud`, with an
// optional region (`word-word-123.ap-southeast-2.convex.cloud`). Source
// maps are checked only for known hosts: they embed the convex package's
// sources, whose doc comments use made-up deployments as examples.
const CONVEX_HOST_PATTERN = /\b[a-z]+-[a-z]+-\d+(?:\.[a-z0-9-]+)?\.convex\.(?:cloud|site)\b/i;
const CONVEX_URL_VARIABLES = ["CONVEX_PROD_URL", "CONVEX_PREVIEW_URL", "CONVEX_URL", "NEXT_PUBLIC_CONVEX_URL"];

/** Hosts of any Convex URLs present in this environment. */
export function convexHostsFrom(env) {
  const hosts = [];
  for (const name of CONVEX_URL_VARIABLES) {
    try {
      if (env[name]) hosts.push(new URL(env[name].trim()).host);
    } catch {
      // Not a URL; nothing to look for.
    }
  }
  return hosts;
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      yield* walk(full);
    } else {
      yield full;
    }
  }
}

/**
 * Returns output files that contain a Convex deployment hostname, or any of
 * the given hosts (the Convex URLs in the build environment, if any).
 */
export function findConvexUrls(outputDir, knownHosts = []) {
  const hits = [];
  for (const file of walk(outputDir)) {
    if (!/\.(m?js|json|html|rsc|txt|map)$/.test(file)) {
      continue;
    }
    const text = readFileSync(file, "utf8");
    const looksLikeDeployment = !file.endsWith(".map") && CONVEX_HOST_PATTERN.test(text);
    if (looksLikeDeployment || knownHosts.some((host) => text.includes(host))) {
      hits.push(path.relative(process.cwd(), file));
    }
  }
  return hits;
}

export const ASSETS_DIR = ".cloudflare/output/v1/workers/default/assets";

/**
 * Appends the security headers to the `_headers` file in the assets
 * directory, keeping vinext's own rules (immutable caching for /_next/static).
 */
export function addStaticAssetHeaders(assetsDir = ASSETS_DIR) {
  if (!existsSync(assetsDir)) throw new Error(`No static assets directory at ${assetsDir}.`);
  const file = path.join(assetsDir, "_headers");
  const existing = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (existing.includes(staticAssetHeadersFile())) return;
  const separator = !existing ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  appendFileSync(file, separator + staticAssetHeadersFile());
}

function main() {
  const problems = checkBuildEnvironment(process.env);
  if (problems.length) {
    console.error("Refusing to build for Cloudflare:");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }

  console.log(`Building for Cloudflare: LOOK_PALETTE_ENV=${process.env.LOOK_PALETTE_ENV}`);
  const build = spawnSync("npx", ["vite", "build"], { stdio: "inherit", env: process.env });
  if (build.status !== 0) {
    process.exit(build.status ?? 1);
  }

  addStaticAssetHeaders();

  const hits = findConvexUrls(".cloudflare/output", convexHostsFrom(process.env));
  if (hits.length) {
    console.error("A Convex URL was built into the output:");
    for (const hit of hits) console.error(`  - ${hit}`);
    process.exit(1);
  }
  console.log("Output contains no Convex URLs.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
