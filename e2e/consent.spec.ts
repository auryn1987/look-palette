import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { isTrackerUrl, trackerGlobals } from "@/lib/analytics-routes";
import { CONSENT_STORAGE_KEY, CONSENT_VERSION } from "@/lib/consent";
import { canonical, quick } from "../tests/assessment/fixtures";
import { addHydrationBarrier, installHydrationProbe } from "./hydration";
import { labelledSection } from "./labelled-section";
import { answerUntilResult, resultHeading } from "./quiz";
import { expect, tabKey, test } from "./test";

// These tests need a build with mock vendors: `npm run build:e2e`. Every
// vendor request is answered here by a stub, so nothing reaches Google,
// Microsoft or Meta. The stubs log what the page asks the vendors to do to
// sessionStorage, which survives the reloads that withdrawal triggers.

test.skip(Boolean(process.env.E2E_BASE_URL), "needs a local `npm run build:e2e` build with mock vendors");

const quiz = "/tools/seasonal-color-analysis/quiz";
const buildHint = "the consent banner is missing: build with `npm run build:e2e`";

type Vendor = "ga4" | "clarity" | "meta";
type LogEntry = [string, ...unknown[]];

const stubLog = `const log = (entry) => {
  const all = JSON.parse(sessionStorage.getItem("__vendorLog") || "[]");
  all.push(JSON.parse(JSON.stringify(entry)));
  sessionStorage.setItem("__vendorLog", JSON.stringify(all));
};
const cookie = (name) => { document.cookie = name + "=e2e; path=/; max-age=3600"; };`;

const stubs: Record<Vendor, string> = {
  ga4: `${stubLog}
log(["load", "ga4"]);
cookie("_ga"); cookie("_ga_E2EMOCK000");
for (const args of window.dataLayer) log(["gtag", ...Array.from(args)]);
const push = window.dataLayer.push.bind(window.dataLayer);
window.dataLayer.push = (args) => { log(["gtag", ...Array.from(args)]); return push(args); };`,
  clarity: `${stubLog}
log(["load", "clarity"]);
cookie("_clck"); cookie("_clsk");
const queued = (window.clarity && window.clarity.q) || [];
window.clarity = function () { log(["clarity", ...Array.from(arguments)]); };
for (const args of queued) log(["clarity", ...Array.from(args)]);`,
  meta: `${stubLog}
log(["load", "meta"]);
cookie("_fbp");
window.fbq.callMethod = function () { log(["fbq", ...Array.from(arguments)]); };
for (const args of window.fbq.queue) log(["fbq", ...Array.from(args)]);
window.fbq.queue = [];`,
};

function vendorOf(url: string): Vendor | null {
  if (url.includes("googletagmanager.com/gtag/js")) return "ga4";
  if (url.includes("clarity.ms/tag/")) return "clarity";
  if (url.includes("connect.facebook.net/") && url.endsWith("/fbevents.js")) return "meta";
  return null;
}

/** Answers every tracker request with a stub and records it. */
async function mockVendors(page: Page) {
  const requests: string[] = [];
  await page.route(
    (url) => isTrackerUrl(url.href),
    (route) => {
      const url = route.request().url();
      requests.push(url);
      const vendor = vendorOf(url);
      return vendor
        ? route.fulfill({ contentType: "text/javascript", body: `(() => {\n${stubs[vendor]}\n})();` })
        : route.fulfill({ status: 204 });
    },
  );
  return {
    requests,
    loaded: () => [...new Set(requests.map(vendorOf).filter(Boolean))].sort(),
  };
}

const banner = (page: Page) => page.getByRole("region", { name: "Your privacy choices" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Privacy choices" });
const footerChoices = (page: Page) => page.getByRole("contentinfo").getByRole("button", { name: "Privacy choices" });

async function vendorLog(page: Page): Promise<LogEntry[]> {
  return page.evaluate(() => JSON.parse(sessionStorage.getItem("__vendorLog") || "[]"));
}

async function globals(page: Page) {
  return page.evaluate((names) => names.filter((name) => name in window), [...trackerGlobals]);
}

async function storedConsent(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), CONSENT_STORAGE_KEY);
}

async function cookieNames(context: BrowserContext) {
  return (await context.cookies()).map((cookie) => cookie.name).sort();
}

/** Seeds the stored choice before any page script runs, on every load. */
async function seedConsent(page: Page, raw: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem("__seeded")) {
        localStorage.setItem(key, value);
        sessionStorage.setItem("__seeded", "1");
      }
    },
    [CONSENT_STORAGE_KEY, raw],
  );
}

const record = (analytics: boolean, advertising: boolean, updatedAt = new Date().toISOString()) =>
  JSON.stringify({ version: CONSENT_VERSION, analytics, advertising, updatedAt });

async function markDocument(page: Page) {
  await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
}

async function sameDocument(page: Page) {
  return page.evaluate(() => "marker" in window);
}

async function choose(page: Page, choice: { analytics: boolean; advertising: boolean }) {
  const preferences = dialog(page);
  await expect(preferences).toBeVisible();
  await preferences.getByRole("checkbox", { name: "Analytics" }).setChecked(choice.analytics);
  await preferences.getByRole("checkbox", { name: "Advertising" }).setChecked(choice.advertising);
  await preferences.getByRole("button", { name: "Save my choices" }).click();
  await expect(preferences).toBeHidden();
}

test.describe("first visit", () => {
  test("loads no tracker, pixel or cookie before a choice, on any page", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    const html = await (await page.request.get("/")).text();
    expect(html, "server HTML").not.toMatch(/googletagmanager|clarity\.ms|fbevents|facebook\.com\/tr|E2EMOCK|e2emock/);

    await page.goto("/");
    await expect(banner(page), buildHint).toBeVisible();
    await page.waitForLoadState("networkidle");

    await page.getByRole("banner").getByRole("link", { name: "Palette Guides" }).first().click();
    await expect(page).toHaveURL("/palettes");
    await page.goto("/palettes/deep-winter");
    await page.goto("/tools/color-picker");
    await page.waitForLoadState("networkidle");

    await expect(banner(page)).toBeVisible();
    expect(vendors.requests).toEqual([]);
    expect(await globals(page)).toEqual([]);
    expect(await cookieNames(context)).toEqual([]);
    expect(await storedConsent(page)).toBeNull();
  });

  test("offers Accept all and Reject all with equal prominence", async ({ page }) => {
    await page.goto("/");
    const reject = banner(page).getByRole("button", { name: "Reject all" });
    const accept = banner(page).getByRole("button", { name: "Accept all" });
    const [rejectBox, acceptBox] = [await reject.boundingBox(), await accept.boundingBox()];
    expect(rejectBox!.height).toBe(acceptBox!.height);
    expect(Math.abs(rejectBox!.width - acceptBox!.width)).toBeLessThan(24);
    expect(await reject.evaluate((el) => el.className)).toBe(await accept.evaluate((el) => el.className));
  });
});

test.describe("choices", () => {
  test("Accept all loads GA4, Clarity and the Meta Pixel with advertising features off", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept all" }).click();
    await expect(banner(page)).toBeHidden();
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4", "meta"]);
    await expect.poll(() => cookieNames(context)).toEqual(["_clck", "_clsk", "_fbp", "_ga", "_ga_E2EMOCK000"]);
    expect(await storedConsent(page)).toMatchObject({ version: CONSENT_VERSION, analytics: true, advertising: true });
    await expect(page.getByRole("status").filter({ hasText: "Your privacy choices have been saved." })).toBeAttached();

    const log = await vendorLog(page);
    expect(log).toContainEqual(["gtag", "consent", "default", {
      analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    }]);
    expect(log).toContainEqual(["gtag", "config", "G-E2EMOCK000", { allow_google_signals: false, allow_ad_personalization_signals: false }]);
    expect(log).toContainEqual(["clarity", "consentv2", { ad_Storage: "denied", analytics_Storage: "granted" }]);
    const fbq = log.filter(([kind]) => kind === "fbq").map((entry) => entry.slice(1, 3).join(" "));
    expect(fbq).toEqual(["consent grant", "set autoConfig", "init 000000000000000", "track PageView"]);

    // A returning visitor is not asked again, and the vendors load at once.
    vendors.requests.length = 0;
    await page.reload();
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4", "meta"]);
    await expect(banner(page)).toBeHidden();
  });

  test("Reject all loads nothing, now or on later visits", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    await page.goto("/palettes");
    await banner(page).getByRole("button", { name: "Reject all" }).click();
    await expect(banner(page)).toBeHidden();
    expect(await storedConsent(page)).toMatchObject({ analytics: false, advertising: false });
    await page.reload();
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(banner(page)).toBeHidden();
    expect(vendors.requests).toEqual([]);
    expect(await globals(page)).toEqual([]);
    expect(await cookieNames(context)).toEqual([]);
  });

  test("analytics only loads GA4 and Clarity, not the Meta Pixel", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Choose" }).click();
    await choose(page, { analytics: true, advertising: false });
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4"]);
    await page.waitForLoadState("networkidle");
    expect(await globals(page)).not.toContain("fbq");
    expect(await cookieNames(context)).not.toContain("_fbp");
    expect(await storedConsent(page)).toMatchObject({ analytics: true, advertising: false });
  });

  test("advertising only loads the Meta Pixel, not GA4 or Clarity", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Choose" }).click();
    await choose(page, { analytics: false, advertising: true });
    await expect.poll(vendors.loaded).toEqual(["meta"]);
    await page.waitForLoadState("networkidle");
    expect(await globals(page)).toEqual(expect.not.arrayContaining(["gtag", "dataLayer", "clarity"]));
    expect(await cookieNames(context)).toEqual(["_fbp"]);
  });

  test("granting later loads vendors without a reload", async ({ page }) => {
    const vendors = await mockVendors(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Reject all" }).click();
    await markDocument(page);
    await footerChoices(page).click();
    await choose(page, { analytics: true, advertising: false });
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4"]);
    expect(await sameDocument(page)).toBe(true);
  });

  test("withdrawing stops the vendors, removes their cookies and reloads the page", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept all" }).click();
    await expect.poll(() => cookieNames(context)).toEqual(["_clck", "_clsk", "_fbp", "_ga", "_ga_E2EMOCK000"]);

    // Withdraw analytics only.
    await markDocument(page);
    vendors.requests.length = 0;
    await footerChoices(page).click();
    await choose(page, { analytics: false, advertising: true });
    await expect.poll(() => sameDocument(page).catch(() => true)).toBe(false);
    await page.waitForLoadState("networkidle");
    expect(await cookieNames(context)).toEqual(["_fbp"]);
    expect(vendors.loaded()).toEqual(["meta"]);
    expect(await globals(page)).toEqual(expect.not.arrayContaining(["gtag", "clarity"]));
    let log = await vendorLog(page);
    expect(log).toContainEqual(["gtag", "consent", "update", { analytics_storage: "denied" }]);
    expect(log).toContainEqual(["clarity", "consentv2", { ad_Storage: "denied", analytics_Storage: "denied" }]);

    // Then withdraw everything.
    await markDocument(page);
    vendors.requests.length = 0;
    await footerChoices(page).click();
    await dialog(page).getByRole("button", { name: "Reject all" }).click();
    await expect.poll(() => sameDocument(page).catch(() => true)).toBe(false);
    await page.waitForLoadState("networkidle");
    log = await vendorLog(page);
    expect(log).toContainEqual(["fbq", "consent", "revoke"]);
    expect(vendors.requests).toEqual([]);
    expect(await globals(page)).toEqual([]);
    expect(await cookieNames(context)).toEqual([]);
  });

  test("withdrawing in another tab stops the vendors in this one", async ({ page, context }) => {
    const vendors = await mockVendors(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept all" }).click();
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4", "meta"]);
    await markDocument(page);

    const other = await context.newPage();
    await installHydrationProbe(other);
    addHydrationBarrier(other);
    await mockVendors(other);
    await other.goto("/faq");
    await footerChoices(other).click();
    await dialog(other).getByRole("button", { name: "Reject all" }).click();

    await expect.poll(() => sameDocument(page).catch(() => true)).toBe(false);
    await page.waitForLoadState("networkidle");
    expect(await globals(page)).toEqual([]);
    expect(await cookieNames(context)).toEqual([]);
  });
});

test.describe("stored choices", () => {
  const invalid: [string, string][] = [
    ["not JSON", "accepted"],
    ["an outdated version", JSON.stringify({ version: 0, analytics: true, advertising: true, updatedAt: new Date().toISOString() })],
    ["an unknown future version", JSON.stringify({ version: CONSENT_VERSION + 1, analytics: true, advertising: true, updatedAt: new Date().toISOString() })],
    ["non-boolean categories", JSON.stringify({ version: CONSENT_VERSION, analytics: "yes", advertising: 1, updatedAt: new Date().toISOString() })],
    ["an expired choice", record(true, true, "2024-01-01T00:00:00.000Z")],
  ];

  for (const [name, raw] of invalid) {
    test(`${name} fails safe to no consent`, async ({ page, context }) => {
      const vendors = await mockVendors(page);
      await seedConsent(page, raw);
      await page.goto("/");
      await expect(banner(page)).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(vendors.requests).toEqual([]);
      expect(await globals(page)).toEqual([]);
      expect(await cookieNames(context)).toEqual([]);
    });
  }

  test("vendors load once per document across client-side navigation", async ({ page }) => {
    const vendors = await mockVendors(page);
    await seedConsent(page, record(true, true));
    await page.goto("/");
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4", "meta"]);
    await markDocument(page);
    for (const name of ["Palette Guides", "Color Picker", "Find Your Season"]) {
      await page.getByRole("banner").getByRole("link", { name }).first().click();
      await page.waitForLoadState("networkidle");
    }
    expect(await sameDocument(page)).toBe(true);
    expect(vendors.requests.filter((url) => vendorOf(url)).length).toBe(3);
  });

  test("leftover vendor cookies are removed when their category is not consented", async ({ page, context, baseURL }) => {
    const host = new URL(baseURL!).hostname;
    await context.addCookies(
      ["_ga", "_ga_VH7XSDP7VY", "_clck", "_clsk", "_fbp", "_fbc", "unrelated"].map((name) => ({
        name, value: "old", domain: host, path: "/",
      })),
    );
    await mockVendors(page);
    await page.goto("/");
    await expect.poll(() => cookieNames(context)).toEqual(["unrelated"]);
  });

  test("a document with trackers is replaced before the self-assessment shows", async ({ page }) => {
    const vendors = await mockVendors(page);
    await seedConsent(page, record(true, true));
    await page.goto("/tools");
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4", "meta"]);
    await markDocument(page);
    await page.evaluate((href) => (window as unknown as { next: { router: { push: (h: string) => void } } }).next.router.push(href), `${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(await sameDocument(page)).toBe(false);
    expect(await globals(page)).toEqual([]);
  });
});

test.describe("the self-assessment stays tracker-free", () => {
  const states: [string, string | null][] = [
    ["no choice", null],
    ["Reject all", record(false, false)],
    ["Accept all", record(true, true)],
    ["analytics only", record(true, false)],
    ["advertising only", record(false, true)],
  ];

  for (const [name, raw] of states) {
    test(`with ${name}`, async ({ page }) => {
      const vendors = await mockVendors(page);
      if (raw) await seedConsent(page, raw);

      await page.goto(`${quiz}?mode=quick`);
      await expect(page.getByText("Question 1 of 7")).toBeVisible();
      await expect(banner(page)).toHaveCount(0);
      await answerUntilResult(page, quick(canonical["soft-summer"]));
      await expect(await resultHeading(page)).toContainText("Soft Summer");

      // The hand-off page names the suggested season and comes straight from
      // the quiz, so it never loads trackers either, nor does anything
      // reached from it without a full page load.
      await page.getByRole("link", { name: "Explore your palette: Soft Summer" }).click();
      await expect(page).toHaveURL("/palettes/soft-summer?from=assessment");
      await expect(page.getByRole("heading", { name: "Suggested by your self-assessment" })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Dismiss the self-assessment note" }).click();
      await page.getByRole("banner").getByRole("link", { name: "Palette Guides" }).first().click();
      await expect(page).toHaveURL("/palettes");
      await page.waitForLoadState("networkidle");
      expect(vendors.requests).toEqual([]);
      expect(await globals(page)).toEqual([]);

      // A later, separate visit follows the stored choice again.
      await page.goto("/palettes");
      await page.waitForLoadState("networkidle");
      const expected = { "no choice": [], "Reject all": [], "Accept all": ["clarity", "ga4", "meta"], "analytics only": ["clarity", "ga4"], "advertising only": ["meta"] }[name];
      expect(vendors.loaded()).toEqual(expected);
    });
  }

  test("choices made on the self-assessment take effect only on later pages", async ({ page }) => {
    const vendors = await mockVendors(page);
    await page.goto(`${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    await footerChoices(page).click();
    await expect(dialog(page)).toContainText("Nothing optional runs on this page");
    await dialog(page).getByRole("button", { name: "Accept all" }).click();
    await page.locator('label[for="hair_colour-copper"]').click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(vendors.requests).toEqual([]);
    expect(await globals(page)).toEqual([]);
  });
});

test.describe("accessibility", () => {
  async function axe(page: Page, selector: string) {
    return (await new AxeBuilder({ page }).include(selector).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
      .violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  }

  test("the banner is reached first by keyboard and works without a mouse", async ({ page, browserName }) => {
    const tab = tabKey(browserName);
    const vendors = await mockVendors(page);
    await page.goto("/");
    await expect(banner(page)).toBeVisible();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("link", { name: "Privacy policy" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("button", { name: "Reject all" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("button", { name: "Accept all" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("button", { name: "Choose" })).toBeFocused();

    // Escape closes the preferences and returns focus to the opener.
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(banner(page).getByRole("button", { name: "Choose" })).toBeFocused();

    // Choose analytics with the keyboard alone.
    await page.keyboard.press("Enter");
    await page.keyboard.press(tab);
    await expect(dialog(page).getByRole("checkbox", { name: "Analytics" })).toBeFocused();
    await page.keyboard.press("Space");
    await dialog(page).getByRole("button", { name: "Save my choices" }).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeHidden();
    await expect(banner(page)).toBeHidden();
    await expect(page.locator("main")).toBeFocused();
    await expect.poll(vendors.loaded).toEqual(["clarity", "ga4"]);
  });

  test("focus stays inside the open preferences and returns to the footer control", async ({ page }) => {
    await seedConsent(page, record(false, true));
    await page.goto("/faq");
    await footerChoices(page).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("checkbox", { name: "Analytics" })).not.toBeChecked();
    await expect(dialog(page).getByRole("checkbox", { name: "Advertising" })).toBeChecked();
    // The page behind a modal dialog is inert: Tab cycles through the dialog
    // and the browser's own controls (where activeElement is <body>), never
    // the page.
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(
        await dialog(page).evaluate((el) => el.contains(document.activeElement) || document.activeElement === document.body),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(footerChoices(page)).toBeFocused();
  });

  test("banner and preferences pass automated WCAG checks", async ({ page }) => {
    await page.goto("/");
    // Not banner(): getByRole("region") and axe in one document crash
    // Firefox (e2e/labelled-section.ts).
    const section = await labelledSection(page, "consent-banner-heading", "Your privacy choices");
    expect(await axe(page, "section[aria-labelledby='consent-banner-heading']")).toEqual([]);
    await section.getByRole("button", { name: "Choose" }).click();
    await expect(dialog(page)).toBeVisible();
    expect(await axe(page, "dialog")).toEqual([]);
  });

  test("on a phone, every choice is reachable and nothing scrolls sideways", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/palettes/deep-winter");
    const region = banner(page);
    await expect(region).toBeVisible();
    for (const name of ["Reject all", "Accept all", "Choose"]) {
      const button = region.getByRole("button", { name });
      await expect(button).toBeInViewport();
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // Focused content scrolls clear of the banner (WCAG 2.4.11).
    expect(await page.evaluate(() => parseFloat(document.documentElement.style.scrollPaddingBottom))).toBeGreaterThan(0);

    await region.getByRole("button", { name: "Choose" }).click();
    await expect(dialog(page)).toBeVisible();
    const save = dialog(page).getByRole("button", { name: "Save my choices" });
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await save.click();
    await expect(region).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.style.scrollPaddingBottom)).toBe("");
  });
});

// T14.1 (staging QA): the banner took 47% of a 375×812 screen.
test.describe("banner size", () => {
  test("is compact on a phone, with Reject all and Accept all equal and side by side", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/palettes/soft-autumn");
    const region = banner(page);
    await expect(region).toBeVisible();
    const height = (await region.boundingBox())!.height;
    expect(height, `banner height ${height}px`).toBeLessThanOrEqual(812 * 0.35);

    const reject = (await region.getByRole("button", { name: "Reject all" }).boundingBox())!;
    const accept = (await region.getByRole("button", { name: "Accept all" }).boundingBox())!;
    expect(Math.round(reject.y)).toBe(Math.round(accept.y));
    expect(Math.abs(reject.width - accept.width)).toBeLessThanOrEqual(1);
    expect(reject.height).toBeGreaterThanOrEqual(44);
    await expect(region.getByRole("button", { name: "Choose" })).toBeVisible();
    await expect(region.getByRole("link", { name: "Privacy policy" })).toBeVisible();
  });
});
