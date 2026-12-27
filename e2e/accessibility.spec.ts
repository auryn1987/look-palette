import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { CONSENT_STORAGE_KEY, CONSENT_VERSION } from "@/lib/consent";
import { expect, paletteSlugs, test } from "./test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const viewports = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

async function violations(page: Page) {
  return (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`,
  );
}

test.describe("automated WCAG 2.2 AA checks (axe, every impact level)", () => {
  const pages = [
    "/",
    "/about",
    "/contact",
    "/faq",
    "/privacy-policy",
    "/terms-and-conditions",
    "/tools",
    "/tools/color-picker",
    "/tools/seasonal-color-analysis",
    "/tools/seasonal-color-analysis/quiz?mode=quick",
    "/palettes",
    ...paletteSlugs.map(([slug]) => `/palettes/${slug}`),
    "/palettes/soft-summer?from=assessment",
    "/blog",
    "/blog/how-seasonal-color-analysis-works",
    "/no-such-page",
  ];

  for (const viewport of viewports) {
    for (const path of pages) {
      test(`${path} (${viewport.name})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await violations(page)).toEqual([]);
      });
    }
  }
});

/**
 * Measure the actual rendered contrast of each guide header. The text is
 * hidden, the area behind it is captured, and every sampled pixel is checked
 * against the text colour.
 */
test.describe("palette guide headings on stone", () => {
  // A returning visitor: the consent banner (when built in) would otherwise
  // cover the text being measured on a phone.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(([key, version]) =>
      localStorage.setItem(
        key,
        JSON.stringify({ version, analytics: false, updatedAt: new Date().toISOString() }),
      ),
      [CONSENT_STORAGE_KEY, CONSENT_VERSION] as const,
    );
  });

  for (const viewport of viewports) {
    for (const [slug, name] of paletteSlugs) {
      test(`${name} (${viewport.name}) meets 4.5:1 everywhere`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`/palettes/${slug}`);
        await page.waitForLoadState("networkidle");
        // Check the breadcrumb links, current page, H1 and introduction.
        const texts = page
          .locator("main header[data-variant=plain]")
          .locator("nav a, nav [aria-current=page], h1, p");
        await expect(texts).toHaveCount(5);

        for (const text of await texts.all()) {
          const color = await text.evaluate((element) => {
            // Normalise any CSS colour to rgba via a canvas.
            const context = document.createElement("canvas").getContext("2d")!;
            context.fillStyle = getComputedStyle(element).color;
            context.fillRect(0, 0, 1, 1);
            return [...context.getImageData(0, 0, 1, 1).data];
          });
          const box = (await text.boundingBox())!;
          await text.evaluate((element) => ((element as HTMLElement).style.visibility = "hidden"));
          const shot = (await page.screenshot({ clip: box })).toString("base64");
          await text.evaluate((element) => ((element as HTMLElement).style.visibility = ""));

          const worst = await page.evaluate(
            async ([png, [r, g, b, a]]) => {
              const image = new Image();
              image.src = `data:image/png;base64,${png}`;
              await image.decode();
              const canvas = document.createElement("canvas");
              canvas.width = image.width;
              canvas.height = image.height;
              const context = canvas.getContext("2d")!;
              context.drawImage(image, 0, 0);
              const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
              const linear = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
              const luminance = (red: number, green: number, blue: number) =>
                0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
              const alpha = a / 255;
              let min = Infinity;
              for (let i = 0; i < data.length; i += 4) {
                const [br, bg, bb] = [data[i], data[i + 1], data[i + 2]];
                const fg = luminance(r * alpha + br * (1 - alpha), g * alpha + bg * (1 - alpha), b * alpha + bb * (1 - alpha));
                const bgL = luminance(br, bg, bb);
                min = Math.min(min, (Math.max(fg, bgL) + 0.05) / (Math.min(fg, bgL) + 0.05));
              }
              return min;
            },
            [shot, color] as const,
          );
          expect(worst, `${await text.evaluate((e) => e.tagName)} on ${slug}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});

test.describe("email fields", () => {
  // The footer form on most pages; on the home page (T14) the footer links to
  // the in-page form instead, so that one is checked there.
  for (const [path, where] of [["/palettes", "footer"], ["/", "home page"]] as const) {
    test(`the early-access field (${where}) has a visible label, autocomplete and an announced result`, async ({ page }) => {
      await page.route("**/api/subscribe", (route) =>
        route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "Enter a valid email address." }) }),
      );
      await page.goto(path);
      const form = where === "footer" ? page.getByRole("contentinfo") : page.locator("#shopping-updates");
      const email = form.getByRole("textbox", { name: "Email address" });
      await expect(email).toBeVisible();
      await expect(form.getByText("Email address", { exact: true })).toBeVisible();
      await expect(email).toHaveAttribute("autocomplete", "email");
      await expect(email).toHaveAttribute("type", "email");

      await email.fill("someone@example.com");
      await form.getByRole("button", { name: path === "/" ? /Get launch updates/ : "Notify me" }).click();
      const status = form.getByRole("status");
      await expect(status).toHaveText("Enter a valid email address.");
      await expect(email).toHaveAttribute("aria-invalid", "true");
      // The error first, then the collection notice (T14.5).
      await expect(email).toHaveAccessibleDescription(
        /^Enter a valid email address\. We'll use your email only to tell you once when shopping launches\./,
      );
    });
  }

  test("every early-access field on the landing page is labelled", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis");
    const fields = page.locator("input[type=email]");
    expect(await fields.count()).toBeGreaterThan(0);
    for (const field of await fields.all()) {
      await expect(field).toHaveAccessibleName("Email address");
    }
  });

  test("the contact form fields identify their purpose", async ({ page }) => {
    await page.goto("/contact");
    const main = page.getByRole("main");
    await expect(main.getByRole("textbox", { name: "First name" })).toHaveAttribute("autocomplete", "given-name");
    await expect(main.getByRole("textbox", { name: "Last name" })).toHaveAttribute("autocomplete", "family-name");
    await expect(main.getByRole("textbox", { name: "Email" })).toHaveAttribute("autocomplete", "email");
    await expect(main.getByRole("status")).toBeAttached();
  });

  test("fields show a visible focus indicator", async ({ page }) => {
    await page.goto("/contact");
    const email = page.getByRole("main").getByRole("textbox", { name: "Email" });
    await email.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(email).toBeFocused();
    expect(await email.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
  });
});
