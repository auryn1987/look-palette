import { afterEach, describe, expect, it, vi } from "vitest";
import { listSeasonPage } from "@/lib/shop/catalogue";
import { type Channel3Transport, channel3Transport, createChannel3Provider } from "@/lib/shop/channel3";
import { buildDecision } from "@/lib/shop/curation";
import { createMemoryStores } from "@/lib/shop/store/memory";
import type { CuratedColourway } from "@/lib/shop/store/types";
import type { ProductVariant } from "@/lib/shop/types";
import { getSeasonProduct } from "@/lib/shop/catalogue";
import { type UsageGuard, createMemoryUsageGuard } from "@/lib/shop/usage";

/*
 * T15.4 step C: the Channel3 provider against synthetic product-detail
 * responses in the documented and observed shape (no network). Ids, labels,
 * domains and prices are invented.
 */

const group = "syn-cardigan-rust";
const siblings = { Rust: group, Black: "syn-cardigan-black", Charcoal: "syn-cardigan-charcoal" } as const;
type Label = keyof typeof siblings;
const at = "2026-12-14T12:00:00.000Z";

function detail(label: Label) {
  return {
    id: siblings[label],
    title: "Synthetic Stitch Cardigan",
    brands: [{ id: "b1", name: "Sample Brand" }],
    colors: [{ hex: label === "Rust" ? "#9A4A2A" : "#222222", percentage: 70 }, { hex: "#5a5a5a", percentage: 20 }],
    variants: {
      selected: [{ name: "Color", label: label as string }],
      options: [{
        name: "Color",
        values: (Object.keys(siblings) as Label[]).map((l) => ({ label: l as string, exists: true, available: null, product_id: siblings[l] as string })),
      }],
    },
    offers: [{
      domain: "www.sample-store.invalid", url: "https://www.buy.trychannel3.com/syn", availability: "InStock",
      condition: "new", price: { currency: "USD", price: 62.95 },
    }],
  };
}

const byId = Object.fromEntries((Object.keys(siblings) as Label[]).map((l) => [siblings[l], l]));
const synthetic: Channel3Transport = async (path) => {
  const id = decodeURIComponent(path.split("?")[0].replace("/v1/products/", ""));
  return byId[id] ? Response.json(detail(byId[id] as Label)) : new Response(null, { status: 404 });
};

const curated = (variantId: string, overrides: Partial<CuratedColourway> = {}): CuratedColourway => ({
  provider: "channel3", productId: group, variantId, category: "knitwear", status: "active", addedBy: "tester", addedAt: at, ...overrides,
});

/** A catalogue that may hold channel3 records: tests only. Convex refuses them until retention is permitted. */
function catalogueWith(...colourways: CuratedColourway[]) {
  const stores = createMemoryStores(undefined, { policy: { storableProviders: ["fixtures", "channel3"] } });
  return Promise.all(colourways.map((c) => stores.catalogue.saveColourway(c))).then(() => stores);
}

async function provider(transport: Channel3Transport = synthetic, options: { concurrency?: number; usage?: ReturnType<typeof createMemoryUsageGuard> } = {}) {
  const stores = await catalogueWith(curated(siblings.Rust), curated(siblings.Black), curated(siblings.Charcoal));
  return createChannel3Provider({ transport, catalogue: stores.catalogue, usage: options.usage ?? createMemoryUsageGuard(), concurrency: options.concurrency });
}

afterEach(() => vi.useRealTimers());

describe("Channel3 provider (synthetic responses)", () => {
  it("builds the product from exactly the requested colourways, with provider-measured colours and parsed offers", async () => {
    const send = vi.fn(synthetic);
    const p = await provider(send);
    const product = await p.getProduct(group, [siblings.Rust]);
    expect(product).toMatchObject({ provider: "channel3", id: group, title: "Synthetic Stitch Cardigan", brand: "Sample Brand", category: "knitwear", synthetic: false });
    expect(product?.variants).toEqual([{
      id: group, productId: group, merchantColourName: "Rust", options: { Color: "Rust" },
      colour: { source: "provider", colours: [{ hex: "#9a4a2a", coverage: 0.7 }, { hex: "#5a5a5a", coverage: 0.2 }], reviewedAt: expect.any(String) },
      image: null,
    }]);
    expect(await p.getOffers(group, [siblings.Rust])).toEqual([expect.objectContaining({
      variantId: group, merchant: "Sample Store", merchantId: "sample-store.invalid", condition: "new", availability: "in-stock",
      price: { amountMinor: 6295, currency: "USD" }, selectedOptions: { Color: "Rust" },
      destination: "https://www.buy.trychannel3.com/syn", synthetic: false,
    })]);
    // Product and offers came from one request, with only the id, country and currency.
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(`/v1/products/${group}?country=US&currency=USD`, expect.any(AbortSignal));
  });

  it("never requests colourways outside our catalogue, retired ones or another product's", async () => {
    const send = vi.fn(synthetic);
    const stores = await catalogueWith(
      curated(siblings.Rust), curated(siblings.Black, { status: "retired" }), curated(siblings.Charcoal, { productId: "other" }),
      curated("syn-fixture", { provider: "fixtures" }),
    );
    const p = createChannel3Provider({ transport: send, catalogue: stores.catalogue, usage: createMemoryUsageGuard() });
    await stores.catalogue.retireColourway(siblings.Black, "tester", at);
    expect(await p.getProduct(group, ["unknown", siblings.Black, siblings.Charcoal, "syn-fixture"])).toBeNull();
    expect(await p.getProduct(group)).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it.each<[string, (body: ReturnType<typeof detail>) => void]>([
    ["another id returned (silent relaxation)", (body) => { body.id = siblings.Black; }],
    ["another colour selected", (body) => { body.variants.selected = [{ name: "Color", label: "Black" }]; }],
    ["no selection", (body) => { body.variants.selected = []; }],
    ["an extra selected option", (body) => { body.variants.selected.push({ name: "Size", label: "S" }); }],
    ["two colour options", (body) => { body.variants.options.push(body.variants.options[0]); }],
    ["the colour marked as not existing", (body) => { body.variants.options[0].values[0].exists = false; }],
    ["the option pointing at another product", (body) => { body.variants.options[0].values[0].product_id = "other"; }],
  ])("drops the colourway when the response has %s", async (_, change) => {
    const body = detail("Rust");
    change(body);
    const p = await provider(async () => Response.json(body));
    expect(await p.getProduct(group, [siblings.Rust])).toBeNull();
    expect(await p.getOffers(group, [siblings.Rust])).toEqual([]);
  });

  it("checks sibling colourways against the product group", async () => {
    const outside = detail("Black");
    outside.variants.options[0].values.forEach((v) => { if (v.label !== "Black") v.product_id = "unrelated"; });
    expect(await (await provider(async () => Response.json(outside))).getProduct(group, [siblings.Black])).toBeNull();

    const p = await provider();
    const product = await p.getProduct(group, [siblings.Black, siblings.Charcoal]);
    expect(product?.variants.map((v) => v.merchantColourName)).toEqual(["Black", "Charcoal"]);
    expect(product?.variants.every((v) => v.productId === group)).toBe(true);
  });

  it.each<[string, (offer: Record<string, unknown>) => void, Record<string, unknown>]>([
    ["sold out", (o) => { o.availability = "OutOfStock"; }, { availability: "out-of-stock" }],
    ["unknown stock", (o) => { o.availability = null; }, { availability: "unknown" }],
    ["second-hand", (o) => { o.condition = "used"; }, { condition: "used" }],
    ["no condition", (o) => { delete o.condition; }, { condition: "unknown" }],
    ["a foreign currency", (o) => { o.price = { currency: "AUD", price: 10 }; }, { price: null }],
    ["fractional cents", (o) => { o.price = { currency: "USD", price: 4.567 }; }, { price: null }],
    ["a negative price", (o) => { o.price = { currency: "USD", price: -1 }; }, { price: null }],
    ["a link off Channel3's buy domain", (o) => { o.url = "https://elsewhere.invalid/buy"; }, { destination: null }],
    ["a plain-http buy link", (o) => { o.url = "http://www.buy.trychannel3.com/syn"; }, { destination: null }],
  ])("parses an offer that is %s so the offer policy can refuse it", async (_, change, expected) => {
    const body = detail("Rust");
    change(body.offers[0] as Record<string, unknown>);
    const p = await provider(async () => Response.json(body));
    expect((await p.getOffers(group, [siblings.Rust]))[0]).toMatchObject(expected);
  });

  it("keeps the first HTTPS provider image by URL only, with its alt text", async () => {
    const images = [{ url: "http://cdn.invalid/a.jpg" }, { url: "not a url" }, { url: "https://cdn.invalid/b.jpg", alt_text: "Model wearing the cardigan" }];
    const p = await provider(async () => Response.json({ ...detail("Rust"), images }));
    expect((await p.getProduct(group, [siblings.Rust]))?.variants[0].image).toEqual({ url: "https://cdn.invalid/b.jpg", alt: "Model wearing the cardigan" });
    const noAlt = await provider(async () => Response.json({ ...detail("Rust"), images: [{ url: "https://cdn.invalid/c.jpg" }] }));
    expect((await noAlt.getProduct(group, [siblings.Rust]))?.variants[0].image?.alt).toBe("Synthetic Stitch Cardigan in Rust");
  });

  it("ignores malformed colours instead of guessing", async () => {
    for (const colors of [[{ hex: "red", percentage: 50 }], [{ hex: "#aaaaaa", percentage: 80 }, { hex: "#bbbbbb", percentage: 80 }], "none"]) {
      const body = { ...detail("Rust"), colors };
      const p = await provider(async () => Response.json(body));
      expect((await p.getProduct(group, [siblings.Rust]))?.variants[0].colour).toBeNull();
    }
  });

  it("treats 404s, errors, bad JSON and other statuses as unavailable, keeping valid siblings", async () => {
    const send = vi.fn(async (path: string, signal: AbortSignal) => {
      if (path.includes(siblings.Rust)) throw new Error("transport");
      if (path.includes(siblings.Black)) return new Response("not json", { status: 200 });
      return synthetic(path, signal);
    });
    const p = await provider(send);
    expect((await p.getProduct(group, [siblings.Rust, siblings.Black, siblings.Charcoal]))?.variants.map((v) => v.id)).toEqual([siblings.Charcoal]);
    const missing = await provider(async () => new Response(null, { status: 404 }));
    expect(await missing.getProduct(group, [siblings.Rust])).toBeNull();
    const unavailable = await provider(async () => new Response(null, { status: 503 }));
    expect(await unavailable.getOffers(group, [siblings.Rust])).toEqual([]);
  });

  it("coalesces requests for the same colourway and bounds concurrency", async () => {
    let active = 0;
    let peak = 0;
    const send = vi.fn(async (path: string, signal: AbortSignal) => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--;
      return synthetic(path, signal);
    });
    const p = await provider(send, { concurrency: 2 });
    const all = [siblings.Rust, siblings.Black, siblings.Charcoal];
    await Promise.all([p.getProduct(group, [...all, siblings.Rust]), p.getOffers(group, all)]);
    expect(send).toHaveBeenCalledTimes(3);
    expect(peak).toBe(2);
  });

  it("aborts a stalled request and releases its slot", async () => {
    vi.useFakeTimers();
    const send = vi.fn(synthetic).mockImplementationOnce(() => new Promise(() => {}));
    const p = await provider(send, { concurrency: 1 });
    const result = p.getProduct(group, [siblings.Rust, siblings.Black]);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(send.mock.calls[0][1].aborted).toBe(true);
    expect((await result)?.variants.map((v) => v.id)).toEqual([siblings.Black]);
  });

  it("honours Retry-After and makes no request while paused or over a cap", async () => {
    vi.useFakeTimers();
    const usage = createMemoryUsageGuard();
    const send = vi.fn(synthetic).mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "8" } }));
    expect(await (await provider(send, { usage })).getProduct(group, [siblings.Rust])).toBeNull();
    vi.advanceTimersByTime(7_999);
    expect(await (await provider(send, { usage })).getProduct(group, [siblings.Rust])).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(await (await provider(send, { usage })).getProduct(group, [siblings.Rust])).not.toBeNull();

    const capped = vi.fn(synthetic);
    const one = createMemoryUsageGuard({ dailyRequests: 1 });
    expect((await (await provider(capped, { usage: one })).getProduct(group, [siblings.Rust, siblings.Black]))?.variants).toHaveLength(1);
    expect(capped).toHaveBeenCalledTimes(1);
  });

  it("treats a redirect as unavailable instead of following it", async () => {
    const p = await provider(async () => new Response(null, { status: 302, headers: { location: "https://elsewhere.invalid/" } }));
    expect(await p.getProduct(group, [siblings.Rust])).toBeNull();
  });

  it("uses only fetch options the Workers runtime accepts", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("../src/lib/shop/channel3.ts", import.meta.url), "utf8");
    // workerd: "Invalid redirect value. Use 'follow' or 'manual'" unless fetch_redirect_error is enabled.
    expect(source).not.toMatch(/redirect:\s*["']error["']/);
  });

  it("caps the colourways requested for one product", async () => {
    const send = vi.fn(synthetic);
    const stores = await catalogueWith(curated(siblings.Rust), curated(siblings.Black), curated(siblings.Charcoal));
    const p = createChannel3Provider({ transport: send, catalogue: stores.catalogue, usage: createMemoryUsageGuard(), maxColourways: 2 });
    await p.getProduct(group, [siblings.Rust, siblings.Black, siblings.Charcoal]);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("live transport sends only the API key header, doesn't follow redirects and never sends a user id", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 404 }));
    await channel3Transport("synthetic-key", fetchImpl as unknown as typeof fetch)("/v1/products/x?country=US&currency=USD", new AbortController().signal);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.trychannel3.com/v1/products/x?country=US&currency=USD");
    expect(init).toMatchObject({ method: "GET", redirect: "manual", cache: "no-store", headers: { accept: "application/json", "x-api-key": "synthetic-key" } });
    expect(Object.keys(init.headers as object).sort()).toEqual(["accept", "x-api-key"]);
  });
});

describe("season pages with a live-shaped provider", () => {
  async function sources(extraProducts: number, live: { transport?: Channel3Transport; usage?: UsageGuard } = {}) {
    const ids = [siblings.Rust, siblings.Black];
    const stores = await catalogueWith(...ids.map((id) => curated(id)), ...Array.from({ length: extraProducts }, (_, i) => curated(`syn-extra-${i}`, { productId: `syn-extra-${i}` })));
    const send = vi.fn(synthetic);
    const p = createChannel3Provider({ transport: send, catalogue: stores.catalogue, usage: createMemoryUsageGuard() });
    // Rust approved for deep autumn from its provider-measured colours; Black reviewed and rejected.
    const product = await p.getProduct(group, ids);
    const variant = (id: string) => product!.variants.find((v) => v.id === id) as ProductVariant;
    const approve = buildDecision(variant(siblings.Rust), { action: "approve", seasons: ["deep-autumn"], checks: { imagery: true, colour: true }, suggestionsViewed: false }, { reviewer: "tester", reviewedAt: at, synthetic: false });
    const reject = buildDecision(variant(siblings.Black), { action: "reject", reason: "not-suitable", suggestionsViewed: false }, { reviewer: "tester", reviewedAt: at, synthetic: false });
    await stores.curation.recordDecision(approve.decision, "tester", at);
    await stores.curation.recordDecision(reject.decision, "tester", at);
    send.mockClear();
    if (live.transport) send.mockImplementation(live.transport);
    // One provider per page request, as on the site.
    const provider = () => createChannel3Provider({ transport: send, catalogue: stores.catalogue, usage: live.usage ?? createMemoryUsageGuard() });
    return {
      send,
      sources: { provider: provider(), catalogue: stores.catalogue, curation: stores.curation },
      request: () => ({ provider: provider(), catalogue: stores.catalogue, curation: stores.curation, approvedMerchants: ["sample-store.invalid"] }),
    };
  }

  it("requests only colourways approved for the season, and nothing for other seasons", async () => {
    const { send, sources: s } = await sources(30);
    const page = await listSeasonPage(s, "deep-autumn");
    expect(send.mock.calls.map(([path]) => path.split("?")[0])).toEqual([`/v1/products/${group}`]);
    // Real merchants aren't approved yet, so the offer policy shows nothing.
    expect(page.cards).toEqual([]);
    send.mockClear();
    await listSeasonPage(s, "cool-winter");
    expect(send).not.toHaveBeenCalled();
  });

  it("shows a fresh, exact, in-stock offer from an approved merchant, refetched for every page request", async () => {
    let price = 62.95;
    const { send, request } = await sources(0, {
      transport: async () => Response.json({ ...detail("Rust"), offers: [{ ...detail("Rust").offers[0], price: { currency: "USD", price } }] }),
    });
    const [card] = (await listSeasonPage(request(), "deep-autumn")).cards;
    expect(card.offer).toMatchObject({ variantId: group, price: { amountMinor: 6295 }, destination: "https://www.buy.trychannel3.com/syn", synthetic: false });
    price = 49;
    const [again] = (await listSeasonPage(request(), "deep-autumn")).cards;
    expect(again.offer.price).toEqual({ amountMinor: 4900, currency: "USD" });
    expect(send).toHaveBeenCalledTimes(2);
    const detailView = await getSeasonProduct(request(), "deep-autumn", group);
    expect(detailView?.approved.map((v) => v.offer.price?.amountMinor)).toEqual([4900]);
  });

  it.each<[string, Channel3Transport]>([
    ["sold out", async () => Response.json({ ...detail("Rust"), offers: [{ ...detail("Rust").offers[0], availability: "OutOfStock" }] })],
    ["second-hand only", async () => Response.json({ ...detail("Rust"), offers: [{ ...detail("Rust").offers[0], condition: "used" }] })],
    ["priced in another currency", async () => Response.json({ ...detail("Rust"), offers: [{ ...detail("Rust").offers[0], price: { currency: "CAD", price: 80 } }] })],
    ["without a valid buy link", async () => Response.json({ ...detail("Rust"), offers: [{ ...detail("Rust").offers[0], url: "https://elsewhere.invalid" }] })],
    ["from an unapproved merchant", async () => Response.json({ ...detail("Rust"), offers: [{ ...detail("Rust").offers[0], domain: "other.invalid" }] })],
    ["substituted by another colourway", async () => Response.json(detail("Black"))],
    ["no longer listed (404)", async () => new Response(null, { status: 404 })],
    ["failing at the provider", async () => { throw new Error("down"); }],
    ["rate limited", async () => new Response(null, { status: 429, headers: { "Retry-After": "5" } })],
  ])("hides the product when its only approved colourway is %s", async (_, transport) => {
    const { request } = await sources(0, { transport });
    expect((await listSeasonPage(request(), "deep-autumn")).cards).toEqual([]);
    expect(await getSeasonProduct(request(), "deep-autumn", group)).toBeNull();
  });

  it("makes no request and shows nothing while usage is refused (kill switch or limits)", async () => {
    const refuse: UsageGuard = { reserve: async () => false, pause: async () => {} };
    const { send, request } = await sources(0, { usage: refuse });
    expect((await listSeasonPage(request(), "deep-autumn")).cards).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });
});
