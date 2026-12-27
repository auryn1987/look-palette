import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { isTrackerUrl, trackerGlobals } from "@/lib/analytics-routes";
import { CONSENT_STORAGE_KEY, CONSENT_VERSION } from "@/lib/consent";
import { canonical, quick } from "../tests/assessment/fixtures";
import { addHydrationBarrier, installHydrationProbe } from "./hydration";
import { labelledSection } from "./labelled-section";
import { answerUntilResult, resultHeading } from "./quiz";
import { expect, tabKey, test } from "./test";

// These tests need a build with a mock beacon token: `npm run build:e2e`.
// Every request to Cloudflare is answered here by a stub, so nothing reaches
// it. The stub copies what matters about the real beacon (2026.10.1): it reads
// its settings from the script element into `window.__cfBeacon`, reports the
// page, and reports again as the page is hidden while those settings exist.

test.skip(Boolean(process.env.E2E_BASE_URL), "needs a local `npm run build:e2e` build with mock vendors");

const quiz = "/tools/seasonal-color-analysis/quiz";
const buildHint = "the consent banner is missing: build with `npm run build:e2e`";

const beaconScript = "https://static.cloudflareinsights.com/beacon.min.js";
const reportUrl = "https://cloudflareinsights.com/cdn-cgi/rum";

const stub = `(() => {
  const element = document.querySelector("script[data-cf-beacon]");
  if (!element) return;
  window.__cfBeacon = JSON.parse(element.getAttribute("data-cf-beacon"));
  const report = (event) => {
    if (!window.__cfBeacon) return;
    const body = JSON.stringify({ event, token: window.__cfBeacon.token, location: location.origin + location.pathname });
    navigator.sendBeacon("${reportUrl}", body);
  };
  report("load");
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") report("hidden"); });
})();`;

type Report = { event: string; token: string; location: string };

/** Answers every tracker request with a stub and records it. */
async function mockBeacon(page: Page) {
  const requests: string[] = [];
  const reports: Report[] = [];
  await page.route(
    (url) => isTrackerUrl(url.href),
    (route) => {
      const url = route.request().url();
      requests.push(url);
      if (url === beaconScript) {
        return route.fulfill({
          contentType: "text/javascript",
          headers: { "access-control-allow-origin": "*" },
          body: stub,
        });
      }
      const body = route.request().postData();
      if (body) reports.push(JSON.parse(body));
      return route.fulfill({ status: 204 });
    },
  );
  return {
    requests,
    reports,
    /** How many times the beacon script has been requested. */
    loads: () => requests.filter((url) => url === beaconScript).length,
  };
}

const banner = (page: Page) => page.getByRole("region", { name: "Your privacy choice" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Privacy choices" });
const footerChoices = (page: Page) => page.getByRole("contentinfo").getByRole("button", { name: "Privacy choices" });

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

const record = (analytics: boolean, updatedAt = new Date().toISOString()) =>
  JSON.stringify({ version: CONSENT_VERSION, analytics, updatedAt });

async function markDocument(page: Page) {
  await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
}

async function sameDocument(page: Page) {
  return page.evaluate(() => "marker" in window);
}

async function choose(page: Page, analytics: boolean) {
  const preferences = dialog(page);
  await expect(preferences).toBeVisible();
  await preferences.getByRole("checkbox", { name: "Analytics" }).setChecked(analytics);
  await preferences.getByRole("button", { name: "Save my choice" }).click();
  await expect(preferences).toBeHidden();
}

test.describe("first visit", () => {
  test("loads no tracker or cookie before a choice, on any page", async ({ page, context }) => {
    const beacon = await mockBeacon(page);
    const html = await (await page.request.get("/")).text();
    expect(html, "server HTML").not.toMatch(/cloudflareinsights|cf-beacon|googletagmanager|clarity\.ms|fbevents|facebook\.com\/tr|e2emock/);

    await page.goto("/");
    await expect(banner(page), buildHint).toBeVisible();
    await page.waitForLoadState("networkidle");

    await page.getByRole("banner").getByRole("link", { name: "Palette Guides" }).first().click();
    await expect(page).toHaveURL("/palettes");
    await page.goto("/palettes/deep-winter");
    await page.goto("/tools/color-picker");
    await page.waitForLoadState("networkidle");

    await expect(banner(page)).toBeVisible();
    expect(beacon.requests).toEqual([]);
    expect(await globals(page)).toEqual([]);
    expect(await cookieNames(context)).toEqual([]);
    expect(await storedConsent(page)).toBeNull();
  });

  test("offers Decline and Accept with equal prominence", async ({ page }) => {
    await page.goto("/");
    const reject = banner(page).getByRole("button", { name: "Decline" });
    const accept = banner(page).getByRole("button", { name: "Accept" });
    const [rejectBox, acceptBox] = [await reject.boundingBox(), await accept.boundingBox()];
    expect(rejectBox!.height).toBe(acceptBox!.height);
    expect(Math.abs(rejectBox!.width - acceptBox!.width)).toBeLessThan(24);
    expect(await reject.evaluate((el) => el.className)).toBe(await accept.evaluate((el) => el.className));
  });
});

test.describe("choices", () => {
  test("Accept loads Cloudflare Web Analytics once, without cookies", async ({ page, context }) => {
    const beacon = await mockBeacon(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept" }).click();
    await expect(banner(page)).toBeHidden();
    await expect.poll(() => beacon.reports).toMatchObject([{ event: "load", token: "e2emock0000000000000000000000000" }]);
    expect(await storedConsent(page)).toEqual({ version: CONSENT_VERSION, analytics: true, updatedAt: expect.any(String) });
    await expect(page.getByRole("status").filter({ hasText: "Your privacy choice has been saved." })).toBeAttached();
    expect(new Set(beacon.requests)).toEqual(new Set([beaconScript, reportUrl]));
    expect(await cookieNames(context)).toEqual([]);

    // A returning visitor is not asked again, and analytics load at once.
    await page.reload();
    await expect.poll(beacon.loads).toBe(2);
    await expect(banner(page)).toBeHidden();
  });

  test("Decline loads nothing, now or on later visits", async ({ page, context }) => {
    const beacon = await mockBeacon(page);
    await page.goto("/palettes");
    await banner(page).getByRole("button", { name: "Decline" }).click();
    await expect(banner(page)).toBeHidden();
    expect(await storedConsent(page)).toMatchObject({ analytics: false });
    await page.reload();
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(banner(page)).toBeHidden();
    expect(beacon.requests).toEqual([]);
    expect(await globals(page)).toEqual([]);
    expect(await cookieNames(context)).toEqual([]);
  });

  test("accepting later loads analytics without a reload", async ({ page }) => {
    const beacon = await mockBeacon(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Decline" }).click();
    await markDocument(page);
    await footerChoices(page).click();
    await choose(page, true);
    await expect.poll(beacon.loads).toBe(1);
    expect(await sameDocument(page)).toBe(true);
  });

  test("withdrawing stops analytics, sends nothing more and reloads the page", async ({ page }) => {
    const beacon = await mockBeacon(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => globals(page)).toEqual(["__cfBeacon"]);
    await expect.poll(() => beacon.reports.length).toBe(1);

    await markDocument(page);
    beacon.requests.length = 0;
    await footerChoices(page).click();
    await choose(page, false);
    await expect.poll(() => sameDocument(page).catch(() => true)).toBe(false);
    await page.waitForLoadState("networkidle");
    expect(beacon.requests, "nothing is reported as the page reloads").toEqual([]);
    expect(await globals(page)).toEqual([]);
    expect(await storedConsent(page)).toMatchObject({ analytics: false });
  });

  test("withdrawing in another tab stops analytics in this one", async ({ page, context }) => {
    const beacon = await mockBeacon(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => globals(page)).toEqual(["__cfBeacon"]);
    await markDocument(page);

    const other = await context.newPage();
    await installHydrationProbe(other);
    addHydrationBarrier(other);
    await mockBeacon(other);
    await other.goto("/faq");
    await footerChoices(other).click();
    await expect(dialog(other).getByRole("checkbox", { name: "Analytics" })).toBeChecked();
    await choose(other, false);

    await expect.poll(() => sameDocument(page).catch(() => true)).toBe(false);
    await page.waitForLoadState("networkidle");
    expect(await globals(page)).toEqual([]);
    expect(beacon.loads()).toBe(1);
  });
});

test.describe("stored choices", () => {
  const invalid: [string, string][] = [
    ["not JSON", "accepted"],
    ["consent given for the earlier trackers", JSON.stringify({ version: 1, analytics: true, advertising: true, updatedAt: new Date().toISOString() })],
    ["an unknown future version", JSON.stringify({ version: CONSENT_VERSION + 1, analytics: true, updatedAt: new Date().toISOString() })],
    ["a non-boolean choice", JSON.stringify({ version: CONSENT_VERSION, analytics: "yes", updatedAt: new Date().toISOString() })],
    ["an expired choice", record(true, "2024-01-01T00:00:00.000Z")],
  ];

  for (const [name, raw] of invalid) {
    test(`${name} fails safe to no consent`, async ({ page, context }) => {
      const beacon = await mockBeacon(page);
      await seedConsent(page, raw);
      await page.goto("/");
      await expect(banner(page)).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(beacon.requests).toEqual([]);
      expect(await globals(page)).toEqual([]);
      expect(await cookieNames(context)).toEqual([]);
    });
  }

  test("analytics load once per document across client-side navigation", async ({ page }) => {
    const beacon = await mockBeacon(page);
    await seedConsent(page, record(true));
    await page.goto("/");
    await expect.poll(beacon.loads).toBe(1);
    await markDocument(page);
    for (const name of ["Palette Guides", "Color Studio", "Find Your Season"]) {
      await page.getByRole("banner").getByRole("link", { name }).first().click();
      await page.waitForLoadState("networkidle");
    }
    expect(await sameDocument(page)).toBe(true);
    expect(beacon.loads()).toBe(1);
  });

  test("cookies left by the retired trackers are removed, whatever the choice", async ({ page, context, baseURL }) => {
    const host = new URL(baseURL!).hostname;
    await context.addCookies(
      ["_ga", "_ga_VH7XSDP7VY", "_clck", "_clsk", "_fbp", "_fbc", "unrelated"].map((name) => ({
        name, value: "old", domain: host, path: "/",
      })),
    );
    await mockBeacon(page);
    await seedConsent(page, record(true));
    await page.goto("/");
    await expect.poll(() => cookieNames(context)).toEqual(["unrelated"]);
  });

  test("a document with trackers is replaced before the self-assessment shows", async ({ page }) => {
    const beacon = await mockBeacon(page);
    await seedConsent(page, record(true));
    await page.goto("/tools");
    await expect.poll(beacon.loads).toBe(1);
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
    ["Decline", record(false)],
    ["Accept", record(true)],
  ];

  for (const [name, raw] of states) {
    test(`with ${name}`, async ({ page }) => {
      const beacon = await mockBeacon(page);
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
      expect(beacon.requests).toEqual([]);
      expect(await globals(page)).toEqual([]);

      // A later, separate visit follows the stored choice again.
      await page.goto("/palettes");
      await page.waitForLoadState("networkidle");
      expect(beacon.loads()).toBe(name === "Accept" ? 1 : 0);
    });
  }

  test("entering from a page with analytics never reports the self-assessment", async ({ page }) => {
    const beacon = await mockBeacon(page);
    await seedConsent(page, record(true));
    for (const [from, link] of [["/", "Find my season"], ["/tools/seasonal-color-analysis", "Quick: 7 questions"]] as const) {
      await page.goto(from);
      await expect.poll(() => globals(page)).toEqual(["__cfBeacon"]);
      await page.locator("main").getByRole("link", { name: link }).first().click();
      await expect(page).toHaveURL(new RegExp(quiz));
      await page.waitForLoadState("networkidle");
      expect(await globals(page)).toEqual([]);
    }
    expect(beacon.reports.filter(({ location }) => location.includes("/quiz"))).toEqual([]);
  });

  test("choices made on the self-assessment take effect only on later pages", async ({ page }) => {
    const beacon = await mockBeacon(page);
    await page.goto(`${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    await footerChoices(page).click();
    await expect(dialog(page)).toContainText("They never run on this page");
    await choose(page, true);
    await page.locator('label[for="hair_colour-copper"]').click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(beacon.requests).toEqual([]);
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
    const beacon = await mockBeacon(page);
    await page.goto("/");
    await expect(banner(page)).toBeVisible();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("link", { name: "Privacy policy" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("button", { name: "Decline" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(banner(page).getByRole("button", { name: "Accept" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(banner(page)).toBeHidden();
    await expect(page.locator("main")).toBeFocused();
    await expect.poll(beacon.loads).toBe(1);

    // Change the choice with the keyboard alone.
    await footerChoices(page).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page).getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(dialog(page).getByRole("checkbox", { name: "Analytics" })).toBeFocused();
    await page.keyboard.press("Space");
    await dialog(page).getByRole("button", { name: "Save my choice" }).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => storedConsent(page).catch(() => null)).toMatchObject({ analytics: false });
  });

  test("focus stays inside the open preferences and returns to the footer control", async ({ page }) => {
    await seedConsent(page, record(false));
    await page.goto("/faq");
    await footerChoices(page).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("checkbox", { name: "Analytics" })).not.toBeChecked();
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
    const section = await labelledSection(page, "consent-banner-heading", "Your privacy choice");
    expect(await axe(page, "section[aria-labelledby='consent-banner-heading']")).toEqual([]);
    await section.getByRole("button", { name: "Decline" }).click();
    await footerChoices(page).click();
    await expect(dialog(page)).toBeVisible();
    expect(await axe(page, "dialog")).toEqual([]);
  });

  test("on a phone, every choice is reachable and nothing scrolls sideways", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/palettes/deep-winter");
    const region = banner(page);
    await expect(region).toBeVisible();
    for (const name of ["Decline", "Accept"]) {
      const button = region.getByRole("button", { name });
      await expect(button).toBeInViewport();
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // Focused content scrolls clear of the banner (WCAG 2.4.11).
    expect(await page.evaluate(() => parseFloat(document.documentElement.style.scrollPaddingBottom))).toBeGreaterThan(0);

    await region.getByRole("button", { name: "Decline" }).click();
    await expect(region).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.style.scrollPaddingBottom)).toBe("");

    await footerChoices(page).click();
    await expect(dialog(page)).toBeVisible();
    const save = dialog(page).getByRole("button", { name: "Save my choice" });
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await save.click();
    await expect(dialog(page)).toBeHidden();
  });

  test("the open mobile menu makes the banner inert too", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const region = page.locator("[data-consent-banner]");
    await expect(region).toBeVisible();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(region).toHaveJSProperty("inert", true);
    await page.keyboard.press("Escape");
    await expect(region).toHaveJSProperty("inert", false);
  });
});

// T14.1 (staging QA): the banner took 47% of a 375×812 screen.
test.describe("banner size", () => {
  test("is compact on a phone, with Decline and Accept equal and side by side", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/palettes/soft-autumn");
    const region = banner(page);
    await expect(region).toBeVisible();
    const height = (await region.boundingBox())!.height;
    expect(height, `banner height ${height}px`).toBeLessThanOrEqual(812 * 0.35);

    const reject = (await region.getByRole("button", { name: "Decline" }).boundingBox())!;
    const accept = (await region.getByRole("button", { name: "Accept" }).boundingBox())!;
    expect(Math.round(reject.y)).toBe(Math.round(accept.y));
    expect(Math.abs(reject.width - accept.width)).toBeLessThanOrEqual(1);
    expect(reject.height).toBeGreaterThanOrEqual(44);
    await expect(region.getByRole("link", { name: "Privacy policy" })).toBeVisible();
  });
});
