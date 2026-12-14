// Shop curation tool (local only): review colourways, see their colour
// evidence and the engine's suggested seasons, and approve or reject them.
//
//   npm run shop:curate -- [--reviewer=name] [--port=4316]
//
// - Serves on 127.0.0.1 only, with no external requests and a strict CSP.
// - Synthetic fixtures only. Changes go through the shop's catalogue and
//   curation stores (src/lib/shop/store), with their retention policy and
//   append-only history, and are saved to the snapshot
//   src/lib/shop/fixture-store.json, which the shop pages read. Real provider
//   records need written retention permission and a private store first
//   (docs/SHOP-ARCHITECTURE.md), and the store refuses them.
// - The rules come from src/lib/shop/curation.ts, the same code the shop
//   uses, so the tool can't record a decision the shop would reject.

import { randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const STORE = join(ROOT, "src/lib/shop/fixture-store.json");
const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const PORT = Number(arg("port", "4316"));
const REVIEWER = arg("reviewer", "owner").trim().slice(0, 60) || "owner";

const { runnerImport } = await import(join(ROOT, "node_modules/vite/dist/node/index.js"));
const viteConfig = { configFile: false, root: ROOT, logLevel: "error", resolve: { alias: { "@": join(ROOT, "src") } } };
const load = async (p) => (await runnerImport(join(ROOT, p), viteConfig)).module;
const { fixtureProducts } = await load("src/lib/shop/fixtures.ts");
const curation = await load("src/lib/shop/curation.ts");
const { syntheticOffer } = await load("src/lib/shop/provider.ts");
const { offerProblem } = await load("src/lib/shop/offers.ts");
const { seasonSlugs, seasons } = await load("src/lib/seasons/index.ts");
const { getSeasonPalette } = await load("src/lib/seasons/palette.ts");
const { describeColor } = await load("src/lib/color-description.ts");
const { shopCategories } = await load("src/lib/shop/categories.ts");
const { createMemoryStores } = await load("src/lib/shop/store/memory.ts");

const variants = new Map(fixtureProducts.flatMap((p) => p.variants.map((v) => [v.id, { product: p, variant: v }])));
const stores = createMemoryStores(JSON.parse(readFileSync(STORE, "utf8")));

function save() {
  const tmp = `${STORE}.${randomUUID()}.tmp`;
  writeFileSync(tmp, JSON.stringify(stores.snapshot(), null, 2) + "\n");
  renameSync(tmp, STORE);
}

const offerLabels = { "not-in-stock": "not in stock", "not-new": "not new", "merchant-not-approved": "merchant not approved", substituted: "substituted colourway" };

async function view() {
  const ledger = await stores.curation.ledger();
  const catalogued = new Set((await stores.catalogue.listColourways()).map((c) => c.variantId));
  return {
    reviewer: REVIEWER,
    rejectionReasons: curation.rejectionReasons,
    palettes: seasonSlugs.map((s) => {
      const p = getSeasonPalette(s);
      return { slug: s, name: seasons[s].name, family: seasons[s].family, swatches: [...p.bestColors, ...p.bestNeutrals] };
    }),
    items: [...variants.values()].filter(({ variant }) => catalogued.has(variant.id)).map(({ product, variant }) => {
      const offer = syntheticOffer(variant);
      const problem = offerProblem(offer, variant);
      const decision = ledger.get(variant.id);
      return {
        id: variant.id,
        product: product.title,
        category: shopCategories[product.category].name,
        colourName: variant.merchantColourName,
        evidence: { source: variant.colour?.source ?? "none", colours: (variant.colour?.colours ?? []).map((c) => ({ ...c, name: describeColor(c.hex) })) },
        state: curation.reviewState(ledger, variant),
        problems: decision ? curation.decisionProblems(decision, variant) : [],
        decision,
        offer: { merchant: offer.merchant, status: problem ? offerLabels[problem] : "publishable" },
        suggestions: curation.seasonSuggestions(variant),
      };
    }),
  };
}

const ALLOWED_HOSTS = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
const headers = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
};
const send = (res, code, type, body) => (res.writeHead(code, { ...headers, "Content-Type": type }), res.end(body));
const json = (res, code, body) => send(res, code, "application/json", JSON.stringify(body));
const readBody = (req) =>
  new Promise((ok, fail) => {
    let body = "";
    req.on("data", (chunk) => ((body += chunk), body.length > 1e5 && req.destroy()));
    req.on("end", () => {
      try {
        ok(JSON.parse(body || "{}"));
      } catch (error) {
        fail(error);
      }
    });
  });
const assets = { "/": ["index.html", "text/html; charset=utf-8"], "/app.js": ["app.js", "text/javascript"], "/app.css": ["app.css", "text/css"] };

const server = http.createServer(async (req, res) => {
  if (!ALLOWED_HOSTS.includes(req.headers.host)) return send(res, 421, "text/plain", "Misdirected");
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method !== "GET") {
    const origin = req.headers.origin;
    const sameOrigin = !origin || ALLOWED_HOSTS.some((h) => origin === `http://${h}`);
    if (!sameOrigin || !String(req.headers["content-type"]).startsWith("application/json")) return send(res, 403, "text/plain", "Forbidden");
  }
  try {
    if (req.method === "GET" && assets[url.pathname]) {
      const [file, type] = assets[url.pathname];
      return send(res, 200, type, readFileSync(join(HERE, file)));
    }
    if (req.method === "GET" && url.pathname === "/api/state") return json(res, 200, await view());

    if (req.method === "POST" && url.pathname === "/api/decision") {
      const body = await readBody(req);
      const entry = variants.get(body.variantId);
      if (!entry || !(await stores.catalogue.getColourway(body.variantId))) {
        return json(res, 400, { problems: ["Only catalogued synthetic fixture colourways can be curated here."] });
      }
      const input =
        body.action === "approve"
          ? { action: "approve", seasons: Array.isArray(body.seasons) ? body.seasons.map(String) : [], checks: { imagery: body.checks?.imagery === true, colour: body.checks?.colour === true }, note: body.note, suggestionsViewed: body.suggestionsViewed === true }
          : body.action === "reject"
            ? { action: "reject", reason: String(body.reason ?? ""), note: body.note, suggestionsViewed: body.suggestionsViewed === true }
            : null;
      if (!input) return json(res, 400, { problems: ["Unknown action."] });
      const now = new Date().toISOString();
      const { decision, problems } = curation.buildDecision(entry.variant, input, { reviewer: REVIEWER, reviewedAt: now, synthetic: true });
      if (problems.length) return json(res, 422, { problems });
      await stores.curation.recordDecision(decision, REVIEWER, now);
      save();
      return json(res, 200, { ok: true });
    }
    if (req.method === "DELETE" && url.pathname === "/api/decision") {
      const body = await readBody(req);
      if (!variants.has(body.variantId)) return json(res, 400, { problems: ["Unknown colourway."] });
      await stores.curation.clearDecision(body.variantId, REVIEWER, new Date().toISOString());
      save();
      return json(res, 200, { ok: true });
    }
    return send(res, 404, "text/plain", "Not found");
  } catch (error) {
    return json(res, 500, { problems: [String(error?.message ?? error).slice(0, 200)] });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Shop curation (synthetic fixtures) on http://127.0.0.1:${PORT} as "${REVIEWER}"`);
  console.log(`Decisions are saved to ${STORE}`);
});
