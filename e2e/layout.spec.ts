import type { Page } from "@playwright/test";
import { expect, paletteSlugs, tabKey, test } from "./test";

// DESIGN.md: swatch grids 4/6/8 columns, image grids 2/3/(3–4), no
// horizontal page scroll. Palette guides go further than the general rule:
// the palette starts on the first screen, even at 320×568.
const breakpoints = [
  { name: "small mobile", width: 320, height: 568, swatches: 4, images: [2] },
  { name: "mobile", width: 375, height: 812, swatches: 4, images: [2] },
  { name: "tablet", width: 768, height: 1024, swatches: 6, images: [3] },
  { name: "desktop", width: 1440, height: 900, swatches: 8, images: [3, 4] },
] as const;

const columns = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((lists) =>
    lists.map((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length),
  );

test.describe("palette guide layout", () => {
  for (const viewport of breakpoints) {
    for (const [slug, name] of paletteSlugs) {
      test(`${name} at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`/palettes/${slug}`);

        await expect(page.locator("h1")).toHaveCount(1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);

        // The palette starts on the first screen.
        const paletteTop = await page.locator("[data-audit=palette]").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
        expect(paletteTop).toBeLessThan(viewport.height);
        const firstColor = page.locator("[data-audit=palette] li > div").first();
        await expect(firstColor).toBeInViewport({ ratio: 1 });

        // Every swatch grid (palette, best, neutrals, avoid) follows 4/6/8.
        const swatchColumns = await columns(page, "main ul[aria-label$='colors'], main ul[aria-label^='Best']");
        expect(swatchColumns).toHaveLength(4);
        expect(swatchColumns.every((count) => count === viewport.swatches), `swatch columns ${swatchColumns}`).toBe(true);

        // Hair, eyes, metals and gemstones: never one image per row.
        const imageColumns = await columns(page, "main section:has(img) > ul");
        expect(imageColumns).toHaveLength(4);
        for (const count of imageColumns) {
          expect(viewport.images as readonly number[]).toContain(count);
        }

        // On desktop every gallery uses the same tile size, whatever its column count,
        // and running text keeps to the reading width (T14.1).
        if (viewport.name === "desktop") {
          const wide = await page.locator("main p").evaluateAll((paragraphs) =>
            paragraphs
              .filter((p) => (p.textContent ?? "").trim().length > 40 && p.getBoundingClientRect().width > 690)
              .map((p) => `${Math.round(p.getBoundingClientRect().width)}px: ${p.textContent!.trim().slice(0, 40)}`),
          );
          expect(wide).toEqual([]);
          const tileWidths = await page
            .locator("main section:has(img) > ul > li")
            .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().width)));
          expect(Math.max(...tileWidths) - Math.min(...tileWidths), `tile widths ${tileWidths}`).toBeLessThanOrEqual(1);
        }
      });
    }
  }
});

// Season cards (DESIGN.md, "Image grids"): all 12 seasons, each card one link
// with nothing else interactive inside, two columns on mobile.
const seasonGrids = [
  { path: "/tools/seasonal-color-analysis", grid: "#choose-your-season [data-audit=season-grid]" },
  { path: "/palettes", grid: "[data-audit=season-grid]" },
] as const;

test.describe("season cards", () => {
  for (const { path, grid } of seasonGrids) {
    test(`${path}: 12 single-link cards, in order, two columns on mobile`, async ({ page, browserName }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      const cards = page.locator(`${grid} article`);
      await expect(cards).toHaveCount(12);
      await expect(page.getByText(/AI-generated photos/)).toBeVisible();
      const portraits = cards.locator("img");
      await expect(portraits).toHaveCount(12);
      const photos = await portraits.evaluateAll((images: HTMLImageElement[]) =>
        images.map((image) => ({
          alt: image.alt,
          ratio: image.clientWidth / image.clientHeight,
          loading: image.loading,
        })),
      );
      for (const photo of photos) {
        expect(photo.alt.trim()).not.toBe("");
        expect(photo.ratio).toBeCloseTo(0.8, 2);
        expect(photo.loading).toBe("lazy");
      }

      const focusable = "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])";
      const links = page.locator(`${grid} article a`);
      for (let index = 0; index < paletteSlugs.length; index++) {
        const [slug, name] = paletteSlugs[index];
        await expect(cards.nth(index).locator(focusable)).toHaveCount(1);
        await expect(links.nth(index)).toHaveAttribute("href", `/palettes/${slug}`);
        await expect(links.nth(index)).toHaveAccessibleName(`View the ${name} palette`);
      }

      // Every grid holding the cards has two columns on mobile.
      const gridColumns = await cards.evaluateAll((items) =>
        items.map((item) => getComputedStyle(item.closest("ul, section")!).gridTemplateColumns.split(" ").length),
      );
      expect(gridColumns.every((count) => count === 2), `grid columns ${gridColumns}`).toBe(true);

      // Keyboard: Tab moves from one card's link to the next. (Safari's default
      // Tab skips links; Option+Tab reaches them.)
      await links.first().focus();
      await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
      await expect(links.nth(1)).toBeFocused();

      // The whole card is the link's target, not just the name: click the image area.
      await cards.nth(3).click({ position: { x: 20, y: 20 } });
      await expect(page).toHaveURL(`/palettes/${paletteSlugs[3][0]}`);
    });
  }
});

test.describe("FAQ", () => {
  test("questions are flat, full width on a phone, and use the current season names", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/faq");
    const main = page.getByRole("main");

    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Frequently Asked Questions");
    // The intro appears once (in the header), not again as a section heading.
    await expect(main.getByRole("heading", { level: 2, name: "Frequently Asked Questions" })).toHaveCount(0);
    const questions = main.locator("section[aria-labelledby^='faq-']");
    expect(await questions.count()).toBeGreaterThanOrEqual(15);

    // No boxed questions: the answers span the content width (375 − 2×16).
    const widths = await questions.evaluateAll((sections) => sections.map((section) => section.getBoundingClientRect().width));
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(340);
    const boxed = await questions.evaluateAll((sections) =>
      sections.filter((section) => parseFloat(getComputedStyle(section).borderTopLeftRadius) > 0).length,
    );
    expect(boxed).toBe(0);

    await expect(main).toContainText("Clear Spring (also called Bright Spring)");
    await expect(main).toContainText("Clear Winter (also called Bright Winter)");
  });
});

// DESIGN.md: the legal pages follow the FAQ. One left edge for the header and
// the text, editorial headings sized with clamp(1.75rem, 2.4vw, 2.25rem), sections
// divided by rules, and only the legacy spacing markup removed.
test.describe("legal pages", () => {
  const legalPages = [
    { path: "/privacy-policy", sections: 15, first: "1. Who we are" },
    { path: "/terms-and-conditions", sections: 14, first: "1. About these terms" },
  ];
  const viewports = [
    { width: 375, height: 812, heading: 28 },
    { width: 1440, height: 900, heading: 34.56 },
  ];

  for (const legal of legalPages) {
    for (const viewport of viewports) {
      test(`${legal.path} at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(legal.path);
        const main = page.getByRole("main");

        await expect(main.getByRole("heading", { level: 1 })).toHaveCount(1);
        const sections = main.locator(".legal-document h2");
        await expect(sections).toHaveCount(legal.sections);
        await expect(sections.first()).toHaveText(legal.first);
        await expect(main.locator(".legal-document h2 br")).toHaveCount(0);
        const html = await main.locator(".legal-document").innerHTML();
        expect(html, "blank lines made of consecutive <br>s").not.toMatch(/<br>\s*<br>/);

        const lefts = await page.evaluate(() => {
          const left = (element: Element | null | undefined) => Math.round(element!.getBoundingClientRect().left);
          const h1 = document.querySelector("main h1");
          return [
            left(document.querySelector("main nav ol")),
            left(h1),
            left(h1?.parentElement?.querySelector("p")),
            left(document.querySelector(".legal-document h2")),
            left(document.querySelector(".legal-document p")),
          ];
        });
        expect(new Set(lefts).size, `left edges ${lefts}`).toBe(1);

        const sizes = await sections.evaluateAll((headings) => headings.map((h) => parseFloat(getComputedStyle(h).fontSize)));
        // Firefox rounds 34.56px to 34.55px, WebKit reports 34.560001px.
        for (const size of sizes) expect(Math.abs(size - viewport.heading)).toBeLessThan(0.02);
        await expect(sections.first()).toHaveCSS("font-family", /instrument.*serif/i);

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);
      });
    }
  }
});

// T14.1: on tablet and desktop the 12-season picker is three columns, so each
// row is one family: Spring, Summer, Autumn, Winter.
test.describe("season picker rows", () => {
  const families = [
    ["Clear Spring", "Warm Spring", "Light Spring"],
    ["Light Summer", "Cool Summer", "Soft Summer"],
    ["Soft Autumn", "Warm Autumn", "Deep Autumn"],
    ["Deep Winter", "Cool Winter", "Clear Winter"],
  ];
  for (const width of [375, 768, 1440]) {
    test(`home at ${width}px: four families with direct guide links`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 });
      await page.goto("/");
      const grid = page.locator("[data-audit=season-grid]");
      await expect(grid.locator("li")).toHaveCount(4);
      expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length)).toBe(width <= 1056 ? 2 : 4);
      for (const [index, names] of families.entries()) {
        const family = grid.locator("li").nth(index);
        for (const name of names) {
          await expect(family.getByRole("link", { name: name + " palette", exact: true })).toHaveAttribute("href", `/palettes/${name.toLowerCase().replace(" ", "-")}`);
        }
      }
    });
  }
  for (const path of ["/tools/seasonal-color-analysis"]) {
    for (const width of [768, 1024, 1280, 1440]) {
      test(`${path} at ${width}px: one family per row`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const rows = await page.locator("#choose-your-season [data-audit=season-grid] article").evaluateAll((cards) => {
          const byTop = new Map<number, string[]>();
          for (const card of cards) {
            const top = Math.round(card.getBoundingClientRect().top);
            byTop.set(top, [...(byTop.get(top) ?? []), card.querySelector("h3")!.textContent!.trim().replace(/^View the |palette$/g, "").trim()]);
          }
          return [...byTop.entries()].sort((a, b) => a[0] - b[0]).map(([, names]) => names);
        });
        expect(rows).toEqual(families);
      });
    }
  }
});

// DESIGN.md, "Interactive elements": standalone controls, navigation,
// footer links and social icons are at least 44px tall (a pseudo-element
// hit area counts). Links inside running text are exempt (WCAG 2.5.8), and
// so is the unlaunched newsletter form (not in production).
test.describe("touch targets", () => {
  const paths = [
    "/",
    "/palettes",
    "/palettes/soft-autumn",
    "/tools",
    "/tools/seasonal-color-analysis",
    "/tools/seasonal-color-analysis/quiz?mode=quick",
    "/tools/color-picker",
    "/faq",
    "/about",
    "/contact",
  ];
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    test(`controls are at least 44px tall at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const small: string[] = [];
      for (const path of paths) {
        await page.goto(path);
        if (path.includes("quiz")) await expect(page.getByText("Question 1 of 7")).toBeVisible();
        small.push(
          ...(await page.evaluate(() => {
            const out: string[] = [];
            const selector = "a[href], button, input:not([type=hidden]), select, textarea, summary";
            for (const element of document.querySelectorAll<HTMLElement>(selector)) {
              const rect = element.getBoundingClientRect();
              if (!rect.width || !rect.height || getComputedStyle(element).visibility === "hidden") continue;
              if (element.closest("[data-testid=palette-newsletter]")) continue;
              // Radios and checkboxes inside a (sized) label, and visually hidden inputs.
              if (element.matches("input[type=radio], input[type=checkbox], input[type=file]") && (element.closest("label") || rect.width <= 1)) continue;
              const block = element.closest("p, li, dd, td");
              if (element.tagName === "A" && block && block.textContent!.trim().length > element.textContent!.trim().length + 15) continue;
              let height = rect.height;
              for (const pseudo of ["::before", "::after"]) {
                const style = getComputedStyle(element, pseudo);
                if (style.content !== "none" && style.position === "absolute") {
                  height = Math.max(height, rect.height - parseFloat(style.top) - parseFloat(style.bottom));
                }
              }
              // A stretched card link: the whole card is the target.
              if (element.matches("article a")) height = element.closest("article")!.getBoundingClientRect().height;
              if (height < 43.5) {
                const name = (element.getAttribute("aria-label") || element.textContent || element.getAttribute("name") || "").trim();
                out.push(`${location.pathname} ${element.tagName.toLowerCase()} "${name.slice(0, 40)}" ${Math.round(height)}px`);
              }
            }
            return out;
          })),
        );
      }
      expect(small).toEqual([]);
    });
  }
});

// T14.1 (staging QA): skip link, iOS zoom-safe selects, safe-area viewport.
test.describe("page shell", () => {
  test("Skip to content is an early Tab stop, visible when focused, and lands on main", async ({ page, browserName }) => {
    await page.goto("/palettes/soft-autumn");
    const decline = page.getByRole("button", { name: "Decline" });
    if (await decline.isVisible()) {
      // Answer the banner, then start again with focus at the top of the page.
      await decline.click();
      await expect(page.locator("main")).toBeFocused();
      await page.reload();
    }
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).not.toBeInViewport();
    await page.keyboard.press(tabKey(browserName));
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main")).toBeFocused();
    await page.keyboard.press(tabKey(browserName));
    // The next stop is inside main, not back in the header.
    expect(await page.evaluate(() => document.querySelector("main")!.contains(document.activeElement))).toBe(true);
  });

  test("selects use 16px text on a phone, so iOS doesn't zoom", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    for (const path of ["/palettes/soft-autumn", "/tools/color-picker"]) {
      await page.goto(path);
      // The unlaunched newsletter form (preview builds only) is out of scope:
      // its season select is a newsletter-milestone follow-up (docs/TESTING.md).
      const sizes = await page.locator("main select:not([data-testid=palette-newsletter] select)").evaluateAll((selects) =>
        selects.map((select) => ({ font: parseFloat(getComputedStyle(select).fontSize), height: select.getBoundingClientRect().height })),
      );
      expect(sizes.length).toBeGreaterThan(0);
      for (const { font, height } of sizes) {
        expect(font).toBeGreaterThanOrEqual(16);
        expect(height).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("the viewport allows safe-area insets and keeps zoom", async ({ page }) => {
    await page.goto("/");
    const content = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(content).toContain("viewport-fit=cover");
    expect(content).not.toMatch(/user-scalable=no|maximum-scale=1/);
  });
});

for (const width of [360, 390, 768, 1024, 1280, 1440, 1660]) {
  test(`home at ${width}px: spaced links and unclipped signup`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const button = page.locator("#shopping-updates button");
    expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(button).toHaveCSS(
      "background-color",
      await page
        .locator(".hero-actions a")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    );
    const targets = await page
      .locator(".season-links a, .quick-view, footer a, footer button")
      .evaluateAll((links) => links.map((el) => el.getBoundingClientRect().toJSON()));
    for (const [i, rect] of targets.entries()) {
      expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
      for (const other of targets.slice(i + 1)) {
        expect(
          rect.right <= other.left ||
            rect.left >= other.right ||
            rect.bottom <= other.top ||
            rect.top >= other.bottom,
        ).toBeTruthy();
      }
    }
    const groups = page.locator(".footer-pages > div");
    await expect(groups.locator("h2")).toHaveText(["Explore", "Look Palette", "Legal"]);
    const columns = await groups.evaluateAll((nodes) =>
      nodes.map((node) => Array.from(node.children, (child) => child.getBoundingClientRect().toJSON())),
    );
    expect(new Set(columns.map(([heading]) => heading.left)).size).toBe(width < 640 ? 2 : 3);
    for (const column of columns) {
      for (const [i, link] of column.slice(1).entries()) {
        expect(link.left).toBe(column[0].left);
        expect(link.top).toBeGreaterThanOrEqual(column[i].bottom);
      }
    }
    for (const row of await page.locator(".season-links").all()) {
      const gaps = await row.evaluate((el) => {
        const words = Array.from(el.querySelectorAll("a"), (a) => {
          const range = document.createRange();
          range.selectNodeContents(a);
          return range.getBoundingClientRect();
        });
        return words
          .slice(1)
          .flatMap((word, i) => (Math.abs(word.top - words[i].top) < 1 ? [word.left - words[i].right] : []));
      });
      if (gaps.length > 1) expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
    }
  });
}

test("wide pages share the header edge and reading columns stay centred", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/palettes", "/palettes/soft-summer", "/tools", "/about", "/blog", "/faq", "/tools/seasonal-color-analysis/quiz"]) {
    await page.goto(path);
    const logo = (await page.locator("header .wardrobe-logo").boundingBox())!;
    // While the quiz hydrates, a hidden second copy of its header exists for a frame or two.
    const title = (await page.locator("main h1").filter({ visible: true }).boundingBox())!;
    expect(logo.x).toBeCloseTo(57.6, 1);
    if (path === "/faq" || path.endsWith("/quiz")) {
      expect(title.width, path).toBe(720);
      expect(title.x, path).toBe(360);
    } else {
      expect(title.x, path).toBe(logo.x);
    }
  }
});
