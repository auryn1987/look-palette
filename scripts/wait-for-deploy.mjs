#!/usr/bin/env node
// Waits until a deployed site serves the build in dist/, so the smoke test
// does not run while Cloudflare is still replacing the previous version (it
// did on 2026-12-27, six seconds after a good deploy). Every build has its own
// random id, which vinext writes into each page. Read-only.
//
// Usage: node scripts/wait-for-deploy.mjs <baseURL> [timeoutSeconds, default 120]
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const BUILD_ID_FILE = "dist/server/BUILD_ID";
const PAGES = ["/", "/faq", "/privacy-policy"];
const INTERVAL_MS = 3_000;
/** Old and new versions are served side by side for a while, so one match is not enough. */
const ROUNDS_NEEDED = 5;

/**
 * Resolves true once every page has shown `buildId` in enough rounds in a row,
 * or false when the time is up.
 *
 * @param {{ baseUrl: string, buildId: string, timeoutMs: number,
 *   fetchPage?: (url: string) => Promise<string>,
 *   sleep?: (ms: number) => Promise<void>, now?: () => number }} options
 */
export async function waitForBuild({ baseUrl, buildId, timeoutMs, fetchPage = fetchHtml, sleep = (ms) => delay(ms), now = Date.now }) {
  const deadline = now() + timeoutMs;
  let matched = 0;
  for (;;) {
    const pages = await Promise.all(PAGES.map((page) => fetchPage(`${baseUrl}${page}`).catch(() => "")));
    matched = pages.every((html) => html.includes(buildId)) ? matched + 1 : 0;
    if (matched >= ROUNDS_NEEDED) return true;
    if (now() + INTERVAL_MS > deadline) return false;
    await sleep(INTERVAL_MS);
  }
}

async function fetchHtml(url) {
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
  return response.status === 200 ? response.text() : "";
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [baseUrl, seconds = "120"] = process.argv.slice(2);
  const timeoutMs = Number(seconds) * 1000;
  if (!baseUrl || !(timeoutMs > 0)) {
    console.error("Usage: node scripts/wait-for-deploy.mjs <baseURL> [timeoutSeconds]");
    process.exit(1);
  }
  const buildId = readFileSync(BUILD_ID_FILE, "utf8").trim();
  if (!buildId) {
    console.error(`${BUILD_ID_FILE} is empty.`);
    process.exit(1);
  }
  const started = Date.now();
  if (!(await waitForBuild({ baseUrl: baseUrl.replace(/\/+$/, ""), buildId, timeoutMs }))) {
    console.error(`${baseUrl} was not consistently serving build ${buildId} after ${seconds} seconds.`);
    process.exit(1);
  }
  console.log(`${baseUrl} is serving build ${buildId} (${Math.round((Date.now() - started) / 1000)}s).`);
}
