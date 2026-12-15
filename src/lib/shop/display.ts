/**
 * Customer-facing names for provider data. Display only: the raw values
 * (`merchantId`, `merchantColourName`, `options`) stay as the provider sent
 * them, because they identify the exact colourway and merchant.
 */

/** Retailer names as the retailers write them, keyed by merchant id (a domain, live). */
const merchantNames: Record<string, string> = {
  "colehaan.com": "Cole Haan",
  "us.gobicashmere.com": "Gobi Cashmere",
  "vince.com": "Vince",
};

// Country and storefront prefixes that aren't part of a retailer's name.
const domainPrefixes = /^(www|shop|store|us|uk|eu|ca|au|en)\./;

function capitalise(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * The retailer's name for display, e.g. "Cole Haan" for colehaan.com. Without
 * a listed name, a readable fallback from the domain ("example-store.com" →
 * "Example Store"); a merchant must have a listed name before approval.
 */
export function merchantDisplayName(merchantId: string) {
  const id = merchantId.trim().toLowerCase();
  const listed = merchantNames[id];
  if (listed) return listed;
  let host = id;
  while (domainPrefixes.test(host)) host = host.replace(domainPrefixes, "");
  const name = host.split(".")[0];
  return name ? name.split("-").filter(Boolean).map(capitalise).join(" ") : merchantId;
}

/** True when a merchant has a listed display name (required before approval). */
export function hasMerchantName(merchantId: string) {
  return merchantId.trim().toLowerCase() in merchantNames;
}

const minorWords = new Set(["and", "with", "of", "on", "in", "the", "a"]);

/**
 * The retailer's color label with natural capitalization: "INSIGNIA BLUE" and
 * "insignia blue" become "Insignia Blue". Labels already in mixed case are
 * the retailer's own styling and are kept, e.g. "McQueen Red".
 */
export function colourLabel(label: string) {
  const clean = label.trim().replace(/\s+/g, " ");
  const letters = clean.replace(/[^\p{L}]/gu, "");
  if (!letters || (letters !== letters.toUpperCase() && letters !== letters.toLowerCase())) return clean;
  let first = true;
  return clean.toLowerCase().replace(/\p{L}[\p{L}']*/gu, (word) => {
    const keepLower = !first && minorWords.has(word);
    first = false;
    return keepLower ? word : capitalise(word);
  });
}
