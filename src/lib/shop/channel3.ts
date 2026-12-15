/**
 * Channel3 shopping provider (T15.4 step C). Server code only: the transport
 * carries the API key. Not activated anywhere: nothing in the app creates
 * this provider or reads a key, and live requests need owner approval
 * (docs/CHANNEL3-READINESS.md). Tested with synthetic responses in the
 * documented and observed shape.
 *
 * How it maps (CHANNEL3-READINESS.md §8): each colourway is its own Channel3
 * product, so `ProductVariant.id` is that colourway's product id and one free
 * product-detail request returns its title, colours, sibling list and offers.
 * Our `Product.id` groups sibling colourways (it is one of their ids).
 *
 * Safeguards:
 * - Only colourways in our catalogue as active `channel3` records of that
 *   product are requested; anything else is skipped without a request.
 * - A response is used only if it is exactly that colourway: the returned id,
 *   the single selected colour and its option entry must all agree, and the
 *   colourway must belong to the requested product group.
 * - Every request is reserved with the `UsageGuard` first; concurrency is
 *   bounded, each request times out, 429 pauses further requests and a
 *   failure only hides that colourway.
 * - Requests carry the product id, country and currency only: never a
 *   season, visitor data or `x-user-id`.
 * - Offers are parsed for the offer policy (`offers.ts`), which still decides
 *   what is shown (exact colourway, in stock, new, approved merchant).
 *
 * Create one provider per page request: it reuses responses for that
 * request's lifetime (so product and offers come from the same fetch) and
 * must not be shared across requests.
 */

import { colourLabel, merchantDisplayName } from "./display";
import type { ShopProvider } from "./provider";
import type { CatalogueStore } from "./store/types";
import type { ColourEvidence, Offer, Product, ProductVariant } from "./types";
import type { UsageGuard } from "./usage";

export const CHANNEL3_API_BASE = "https://api.trychannel3.com";
const BUY_LINK_HOSTS = ["buy.trychannel3.com", "www.buy.trychannel3.com"];

/** Sends one GET for a path under the API base. */
export type Channel3Transport = (path: string, signal: AbortSignal) => Promise<Response>;

/**
 * The live transport. Only the API key header is added. Redirects are not
 * followed (`manual`: a 3xx is "unavailable"); Workers reject
 * the "error" redirect mode without the fetch_redirect_error compatibility flag.
 */
export function channel3Transport(apiKey: string, fetchImpl: typeof fetch = fetch): Channel3Transport {
  return (path, signal) =>
    fetchImpl(`${CHANNEL3_API_BASE}${path}`, {
      method: "GET",
      headers: { accept: "application/json", "x-api-key": apiKey },
      cache: "no-store",
      redirect: "manual",
      signal,
    });
}

export interface Channel3ProviderOptions {
  transport: Channel3Transport;
  usage: UsageGuard;
  /** Our catalogue: decides which colourways may be requested and their category. */
  catalogue: CatalogueStore;
  concurrency?: number;
  timeoutMs?: number;
  /** Most colourways requested for one product. */
  maxColourways?: number;
  now?: () => Date;
}

interface VerifiedColourway {
  title: string;
  brand: string;
  variant: ProductVariant;
  offers: Offer[];
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function parseColours(value: unknown, fetchedAt: string): ColourEvidence | null {
  if (!Array.isArray(value)) return null;
  const colours = value.flatMap((entry) => {
    if (!record(entry) || typeof entry.hex !== "string" || !/^#[0-9a-f]{6}$/i.test(entry.hex)) return [];
    const percentage = entry.percentage;
    if (typeof percentage !== "number" || !(percentage > 0) || percentage > 100) return [];
    return [{ hex: entry.hex.toLowerCase(), coverage: percentage / 100 }];
  });
  const total = colours.reduce((sum, colour) => sum + colour.coverage, 0);
  if (colours.length === 0 || total > 1.001) return null;
  return { colours, source: "provider", reviewedAt: fetchedAt };
}

/** The first HTTPS product image, by URL only: never downloaded or processed. */
function parseImage(value: unknown, fallbackAlt: string): ProductVariant["image"] {
  if (!Array.isArray(value)) return null;
  for (const entry of value) {
    if (!record(entry)) continue;
    try {
      const url = new URL(text(entry.url));
      if (url.protocol === "https:") return { url: url.toString(), alt: text(entry.alt_text).slice(0, 200) || fallbackAlt };
    } catch {
      // Not a usable URL; try the next image.
    }
  }
  return null;
}

function merchantId(domain: string) {
  return domain.toLowerCase().replace(/^www\./, "");
}

function buyLink(value: unknown) {
  try {
    const url = new URL(text(value));
    return url.protocol === "https:" && BUY_LINK_HOSTS.includes(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseOffer(value: unknown, variant: ProductVariant, fetchedAt: string): Offer | null {
  if (!record(value)) return null;
  const domain = text(value.domain);
  if (!domain) return null;
  let price: Offer["price"] = null;
  if (record(value.price) && value.price.currency === "USD" && typeof value.price.price === "number") {
    const amountMinor = Math.round(value.price.price * 100);
    if (Number.isSafeInteger(amountMinor) && amountMinor > 0 && amountMinor / 100 === value.price.price) price = { amountMinor, currency: "USD" };
  }
  return {
    variantId: variant.id,
    merchant: merchantDisplayName(merchantId(domain)),
    merchantId: merchantId(domain),
    condition: value.condition === "new" ? "new" : value.condition === "used" ? "used" : "unknown",
    price,
    availability: value.availability === "InStock" ? "in-stock" : value.availability === "OutOfStock" ? "out-of-stock" : "unknown",
    selectedOptions: { ...variant.options },
    destination: buyLink(value.url),
    fetchedAt,
    synthetic: false,
  };
}

/** The colourway in a product-detail response, or null unless it is exactly the one requested, in that product group. */
export function parseColourwayDetail(data: unknown, id: string, productId: string, fetchedAt: string): VerifiedColourway | null {
  if (!record(data) || data.id !== id || !text(data.title) || !record(data.variants)) return null;
  const { selected, options } = data.variants;
  if (!Array.isArray(selected) || selected.length !== 1 || !Array.isArray(options)) return null;
  const choice = selected[0];
  if (!record(choice) || choice.name !== "Color" || !text(choice.label)) return null;
  const label = text(choice.label);

  const colourOptions = options.filter((option) => record(option) && option.name === "Color");
  if (colourOptions.length !== 1 || !Array.isArray(colourOptions[0].values)) return null;
  const values = (colourOptions[0].values as unknown[]).filter(record);
  const own = values.filter((value) => text(value.label) === label);
  if (own.length !== 1 || own[0].exists !== true) return null;
  if (own[0].product_id != null && own[0].product_id !== id) return null;
  if (productId !== id && !values.some((value) => value.product_id === productId)) return null;

  const brands = Array.isArray(data.brands) ? data.brands : [];
  const variant: ProductVariant = {
    id,
    productId,
    merchantColourName: label,
    options: { Color: label },
    colour: parseColours(data.colors, fetchedAt),
    image: parseImage(data.images, `${text(data.title)} in ${colourLabel(label)}`),
  };
  const offers = (Array.isArray(data.offers) ? data.offers : [])
    .map((offer: unknown) => parseOffer(offer, variant, fetchedAt))
    .filter((offer): offer is Offer => offer !== null);
  return { title: text(data.title), brand: record(brands[0]) ? text(brands[0].name) : "", variant, offers };
}

export function createChannel3Provider(options: Channel3ProviderOptions): ShopProvider {
  const { transport, usage, catalogue } = options;
  const concurrency = options.concurrency ?? 2;
  const timeoutMs = options.timeoutMs ?? 3_000;
  const maxColourways = options.maxColourways ?? 8;
  const now = options.now ?? (() => new Date());

  const results = new Map<string, Promise<VerifiedColourway | null>>();
  let active = 0;
  const queue: Array<() => void> = [];

  async function request(id: string, productId: string): Promise<VerifiedColourway | null> {
    if (active >= concurrency) await new Promise<void>((resolve) => queue.push(resolve));
    else active++;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      if (!(await usage.reserve("detail"))) return null;
      const read = async () => {
        const query = new URLSearchParams({ country: "US", currency: "USD" });
        const response = await transport(`/v1/products/${encodeURIComponent(id)}?${query}`, controller.signal);
        if (response.status === 429) {
          const delay = Number(response.headers.get("Retry-After"));
          await usage.pause(Number.isSafeInteger(delay) && delay > 0 ? delay : 5);
        }
        // 404: a listed sibling that no longer exists; treated as unavailable.
        if (response.status !== 200) return null;
        return parseColourwayDetail(await response.json(), id, productId, now().toISOString());
      };
      const expired = new Promise<null>((resolve) => controller.signal.addEventListener("abort", () => resolve(null)));
      return await Promise.race([read(), expired]);
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
      const next = queue.shift();
      if (next) next();
      else active--;
    }
  }

  /** A colourway we curate under this product, fetched at most once per provider. */
  async function colourway(id: string, productId: string) {
    const key = `${productId}\n${id}`;
    let result = results.get(key);
    if (!result) {
      result = (async () => {
        // A failed catalogue lookup hides this colourway rather than the page.
        const curated = await catalogue.getColourway(id).catch(() => null);
        if (!curated || curated.provider !== "channel3" || curated.status !== "active" || curated.productId !== productId) return null;
        return request(id, productId);
      })();
      results.set(key, result);
    }
    return result;
  }

  const requested = (ids: string[] | undefined) => [...new Set(ids ?? [])].slice(0, maxColourways);

  return {
    id: "channel3",
    synthetic: false,
    async getProduct(productId, variantIds) {
      const ids = requested(variantIds);
      const verified = (await Promise.all(ids.map((id) => colourway(id, productId)))).filter((c): c is VerifiedColourway => c !== null);
      if (verified.length === 0) return null;
      const curated = await catalogue.getColourway(verified[0].variant.id).catch(() => null);
      if (!curated) return null;
      const product: Product = {
        provider: "channel3",
        id: productId,
        title: verified[0].title,
        brand: verified[0].brand,
        category: curated.category,
        variants: verified.map((c) => c.variant),
        synthetic: false,
      };
      return product;
    },
    async getOffers(productId, variantIds) {
      const verified = await Promise.all(requested(variantIds).map((id) => colourway(id, productId)));
      return verified.flatMap((c) => c?.offers ?? []);
    },
  };
}
