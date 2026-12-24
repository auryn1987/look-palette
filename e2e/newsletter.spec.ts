import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { NEWSLETTER_CONSENT } from "../convex/newsletterModel";
import { canonical, quick } from "../tests/assessment/fixtures";
import { answerUntilResult } from "./quiz";
import { expect, paletteSlugs, tabKey, test } from "./test";

// The newsletter is not launched: production 404s it (smoke test,
// tests/newsletter/provider.test.ts). These tests run against local builds,
// and against an external preview only when E2E_NEWSLETTER_PREVIEW=1 says the
// target has it (e.g. the Cloudflare staging Worker in CI).
//
// No test reaches the real API: the guard in ./test aborts every newsletter
// write, and each test that submits fulfils the request itself.
test.skip(
  Boolean(process.env.E2E_BASE_URL) && process.env.E2E_NEWSLETTER_PREVIEW !== "1",
  "the newsletter is not launched; production must 404 (see smoke)",
);

const ACCEPTED = "Check your inbox. If this address can join, we’ve sent a link to confirm your subscription.";
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const phone = { width: 390, height: 844 };

async function mockSubscribe(page: Page, respond: (route: Route) => Promise<void> | void) {
  const bodies: unknown[] = [];
  await page.route("**/api/newsletter/subscribe", async (route) => {
    bodies.push(route.request().postDataJSON());
    await respond(route);
  });
  return bodies;
}

const accept = (route: Route) => route.fulfill({ status: 202, json: { message: ACCEPTED } });

/** The newsletter form (the footer has the separate shopping-updates form). */
const form = (page: Page) => page.getByTestId("newsletter-form");

async function a11y(page: Page) {
  return (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => v.id);
}

test.describe("newsletter page", () => {
  test("offers all 12 seasons and 'I don't know my season yet', grouped by family", async ({ page }) => {
    await page.goto("/newsletter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Look Palette newsletter");
    const season = form(page).getByLabel("Your season");
    await expect(season).toHaveValue("");
    for (const [slug, name] of paletteSlugs) {
      await expect(season.locator(`option[value="${slug}"]`)).toHaveText(name);
    }
    await expect(season.locator('option[value="unknown"]')).toHaveText("I don’t know my season yet");
    await expect(season.locator("optgroup")).toHaveCount(4);
    await expect(form(page).getByRole("checkbox", { name: NEWSLETTER_CONSENT.text })).not.toBeChecked();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("explains each missing field and sends nothing until all are valid", async ({ page }) => {
    const bodies = await mockSubscribe(page, accept);
    await page.goto("/newsletter");
    await form(page).getByRole("button", { name: "Subscribe" }).click();

    const email = form(page).getByLabel("Email address");
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText(/Choose your season, or/)).toBeVisible();
    await expect(page.getByText("Tick the box to confirm you want the newsletter.")).toBeVisible();

    // Consent is never implied.
    await email.fill("person@example.com");
    await form(page).getByLabel("Your season").selectOption("unknown");
    await form(page).getByRole("button", { name: "Subscribe" }).click();
    await expect(form(page).getByRole("checkbox")).toBeFocused();
    expect(bodies).toEqual([]);
  });

  for (const [slug, name] of [...paletteSlugs, ["unknown", "I don’t know my season yet"] as const]) {
    test(`subscribes with ${name}, explicit consent and the current consent version`, async ({ page }) => {
      const bodies = await mockSubscribe(page, accept);
      await page.goto("/newsletter");
      await form(page).getByLabel("Email address").fill("person@example.com");
      await form(page).getByLabel("Your season").selectOption(slug);
      await form(page).getByRole("checkbox").check();
      await form(page).getByRole("button", { name: "Subscribe" }).click();

      const sent = page.getByTestId("newsletter-sent");
      await expect(sent).toContainText("Check your inbox");
      await expect(sent).toContainText("You won't receive the newsletter until you click the confirmation link");
      await expect(sent).toBeFocused();
      expect(bodies).toEqual([
        {
          email: "person@example.com",
          season: slug,
          source: "newsletter-page",
          consent: true,
          consentTextVersion: NEWSLETTER_CONSENT.version,
        },
      ]);
    });
  }

  test("shows the same confirmation whether or not the address was already subscribed", async ({ page }) => {
    // The server's answer is identical in both cases (tests/newsletter/routes.test.ts),
    // so the page has nothing to distinguish them by.
    await mockSubscribe(page, accept);
    await page.goto("/newsletter");
    await form(page).getByLabel("Email address").fill("person@example.com");
    await form(page).getByLabel("Your season").selectOption("deep-winter");
    await form(page).getByRole("checkbox").check();
    await form(page).getByRole("button", { name: "Subscribe" }).click();
    await expect(page.getByTestId("newsletter-sent")).not.toContainText(/already/i);
  });

  for (const [status, error] of [
    [429, "Too many requests. Please try again later."],
    [503, "The newsletter isn’t available right now. Please try again later."],
  ] as const) {
    test(`reports a ${status} from the API and keeps the form`, async ({ page }) => {
      await mockSubscribe(page, (route) => route.fulfill({ status, json: { error } }));
      await page.goto("/newsletter");
      await form(page).getByLabel("Email address").fill("person@example.com");
      await form(page).getByLabel("Your season").selectOption("soft-summer");
      await form(page).getByRole("checkbox").check();
      await form(page).getByRole("button", { name: "Subscribe" }).click();
      await expect(page.getByRole("status").filter({ hasText: error })).toBeVisible();
      await expect(form(page).getByLabel("Email address")).toHaveValue("person@example.com");
    });
  }

  test("reports a network failure", async ({ page }) => {
    await mockSubscribe(page, (route) => route.abort("failed"));
    await page.goto("/newsletter");
    await form(page).getByLabel("Email address").fill("person@example.com");
    await form(page).getByLabel("Your season").selectOption("soft-summer");
    await form(page).getByRole("checkbox").check();
    await form(page).getByRole("button", { name: "Subscribe" }).click();
    await expect(page.getByRole("status").filter({ hasText: /try again/i })).toBeVisible();
  });

  for (const viewport of [{ width: 1280, height: 900 }, phone]) {
    test(`has no WCAG 2.2 AA violations and no horizontal scroll at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/newsletter");
      await page.waitForLoadState("networkidle");
      expect(await a11y(page)).toEqual([]);
      await form(page).getByRole("button", { name: "Subscribe" }).click();
      expect(await a11y(page)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("a field focused after a failed submit is not hidden by the sticky header (phone)", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto("/newsletter");
    await form(page).getByRole("button", { name: "Subscribe" }).click();
    const email = form(page).getByLabel("Email address");
    await expect(email).toBeFocused();
    const headerBottom = await page.locator("header").first().evaluate((el) => el.getBoundingClientRect().bottom);
    // The site scrolls smoothly, so wait for the field to settle.
    await expect
      .poll(() => email.evaluate((el) => el.getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(headerBottom);
  });

  test("can be completed with the keyboard alone", async ({ page, browserName }) => {
    const bodies = await mockSubscribe(page, accept);
    await page.goto("/newsletter");
    await form(page).getByLabel("Email address").focus();
    await page.keyboard.type("person@example.com");
    await page.keyboard.press(tabKey(browserName));
    await expect(form(page).getByLabel("Your season")).toBeFocused();
    await form(page).getByLabel("Your season").selectOption("light-spring");
    await page.keyboard.press(tabKey(browserName));
    await expect(form(page).getByRole("checkbox")).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("newsletter-sent")).toBeVisible();
    expect(bodies).toHaveLength(1);
  });
});

test.describe("newsletter on palette guides", () => {
  for (const [slug, name] of paletteSlugs) {
    test(`${name} preselects ${name}, which can be changed`, async ({ page }) => {
      const bodies = await mockSubscribe(page, accept);
      await page.goto(`/palettes/${slug}`);
      const section = page.getByTestId("palette-newsletter");
      await expect(section.getByRole("heading", { level: 2 })).toHaveText(`${name} colour notes by email`);
      await expect(section.getByLabel("Your season")).toHaveValue(slug);
      await expect(section.getByRole("checkbox")).not.toBeChecked();

      await section.getByLabel("Email address").fill("person@example.com");
      await section.getByLabel("Your season").selectOption("unknown");
      await section.getByRole("checkbox").check();
      await section.getByRole("button", { name: "Subscribe" }).click();
      await expect(section.getByTestId("newsletter-sent")).toBeVisible();
      expect(bodies).toEqual([expect.objectContaining({ season: "unknown", source: "palette-guide" })]);
    });
  }
});

test.describe("newsletter link on assessment results", () => {
  test("is a plain link to /newsletter that carries nothing from the assessment", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis/quiz?mode=quick");
    await answerUntilResult(page, quick(canonical["soft-summer"]));
    const card = page.getByTestId("result-newsletter");
    await expect(card).toContainText("your answers here are not shared");
    const link = card.getByRole("link", { name: "Get the newsletter" });
    await expect(link).toHaveAttribute("href", "/newsletter");

    // Leaving the tracker-free quiz is a full page load, and the newsletter
    // page has no season preselected.
    await link.click();
    await expect(page).toHaveURL(/\/newsletter$/);
    await expect(form(page).getByLabel("Your season")).toHaveValue("");
  });
});

test.describe("newsletter preferences page", () => {
  const token = "A".repeat(43);

  test("reads the token from the fragment, hides it, and never sends it in a URL", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    const bodies: unknown[] = [];
    await page.route("**/api/newsletter/preferences", async (route) => {
      const body = route.request().postDataJSON() as { action: string };
      bodies.push(body);
      if (body.action === "view") {
        return route.fulfill({ json: { maskedEmail: "p•••••@example.com", season: "warm-autumn", status: "subscribed" } });
      }
      if (body.action === "update-season") return route.fulfill({ json: { season: "deep-autumn", status: "subscribed" } });
      return route.fulfill({ json: { status: "unsubscribed" } });
    });

    await page.goto(`/newsletter/preferences#t=${token}`);
    await expect(page.getByText("p•••••@example.com")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("");
    expect(requests.some((url) => url.includes(token))).toBe(false);

    await expect(page.getByLabel("Your season")).toHaveValue("warm-autumn");
    await page.getByLabel("Your season").selectOption("deep-autumn");
    await page.getByRole("button", { name: "Save season" }).click();
    await expect(page.getByText("Saved. Future issues will use this season.")).toBeVisible();

    await page.getByRole("button", { name: "Unsubscribe" }).click();
    await page.getByRole("button", { name: "Yes, unsubscribe me" }).click();
    await expect(page.getByText("You're unsubscribed")).toBeVisible();

    expect(bodies).toEqual([
      { token, action: "view" },
      { token, action: "update-season", season: "deep-autumn" },
      { token, action: "unsubscribe" },
    ]);
  });

  test("explains a missing link", async ({ page }) => {
    await page.goto("/newsletter/preferences");
    await expect(page.getByText(/Open this page from the .Manage preferences. link/)).toBeVisible();
  });

  test("explains an expired link", async ({ page }) => {
    await page.route("**/api/newsletter/preferences", (route) =>
      route.fulfill({ status: 404, json: { error: "This link isn\u2019t valid any more." } }),
    );
    await page.goto(`/newsletter/preferences#t=${token}`);
    await expect(page.getByText("This link isn\u2019t valid any more.")).toBeVisible();
  });
});
