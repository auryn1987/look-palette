import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// DESIGN.md, "Quiz" and "Sticky and fixed controls" (T14 Phase 3).
const quiz = "/tools/seasonal-color-analysis/quiz";

async function dismissConsent(page: Page) {
  const reject = page.getByRole("button", { name: "Reject all" });
  if (await reject.isVisible()) await reject.click();
}

async function answerNotSure(page: Page, count: number) {
  for (let step = 0; step < count; step++) {
    const radio = page.locator("form[novalidate] input[type=radio]").first();
    const id = await radio.getAttribute("name");
    await page.locator(`label[for="${id}-not_sure"]`).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator(`input[name="${id}"]`)).toHaveCount(0);
  }
}

const box = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, height: rect.height, position: getComputedStyle(element).position };
  });

test.describe("assessment layout", () => {
  test("the intro has the page header and both start buttons on the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(quiz);
    await dismissConsent(page);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your season");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Quick assessment/ })).toBeInViewport({ ratio: 1 });
  });

  test("once started, a compact header and full-width answer rows at least 56px tall", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${quiz}?mode=quick`);
    await dismissConsent(page);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "I already know my season" })).toBeInViewport();
    // The question starts high on the screen.
    expect((await box(page, "form[novalidate] h2")).top).toBeLessThan(260);

    const rows = page.locator("form[novalidate] label");
    const sizes = await rows.evaluateAll((labels) =>
      labels.map((label) => ({ width: label.getBoundingClientRect().width, height: label.getBoundingClientRect().height })),
    );
    expect(sizes.length).toBeGreaterThan(5);
    for (const { width, height } of sizes) {
      expect(height).toBeGreaterThanOrEqual(56);
      expect(width).toBeGreaterThanOrEqual(340);
    }
  });

  test("Back and Continue stay on screen and never cover an answer", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${quiz}?mode=quick`);
    await dismissConsent(page);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();

    const bar = await box(page, ".quiz-actions");
    expect(bar.position).toBe("sticky");
    expect(bar.bottom).toBeLessThanOrEqual(812);
    await expect(page.getByRole("button", { name: "Continue" })).toBeInViewport({ ratio: 1 });

    // Scrolled to the end of the question, the bar rests below the last answer.
    await page.evaluate(() => {
      const form = document.querySelector("form[novalidate]")!.getBoundingClientRect();
      window.scrollTo({ top: form.bottom + window.scrollY - window.innerHeight, behavior: "instant" });
    });
    const lastAnswer = page.locator("form[novalidate] label").last();
    await expect(lastAnswer).toBeInViewport({ ratio: 1 });
    const lastBottom = await lastAnswer.evaluate((element) => element.getBoundingClientRect().bottom);
    const barTop = await page.locator(".quiz-actions").evaluate((element) => element.getBoundingClientRect().top);
    expect(lastBottom).toBeLessThanOrEqual(barTop);

    // Keyboard: every answer that takes focus is fully clear of the sticky
    // site header and the bar.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.locator("form[novalidate] input[type=radio]").first().focus();
    const count = await page.locator("form[novalidate] input[type=radio]").count();
    for (let index = 0; index < count; index++) {
      // Polled: the page scrolls smoothly to the focused answer.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const label = document.activeElement!.closest("label")!.getBoundingClientRect();
              const header = document.querySelector("header")!.getBoundingClientRect();
              const actions = document.querySelector(".quiz-actions")!.getBoundingClientRect();
              return label.top >= header.bottom - 1 && label.bottom <= actions.top + 1;
            }),
          { message: `answer ${index + 1} hidden behind a sticky bar` },
        )
        .toBe(true);
      // ...and shows a focus ring.
      const ring = await page.evaluate(() => getComputedStyle(document.activeElement!.nextElementSibling!).outlineStyle);
      expect(ring, `answer ${index + 1} focus ring`).not.toBe("none");
      await page.keyboard.press("ArrowDown");
    }
    // Arrow keys select as they move, as native radios do.
    await expect(page.locator("form[novalidate] input[type=radio]:checked")).toHaveCount(1);
  });

  test("Set A and Set B stay side by side on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${quiz}?mode=quick`);
    await dismissConsent(page);
    await answerNotSure(page, 5);
    await expect(page.getByText("Question 6 of 7")).toBeVisible();

    // Both measured at once: the page may still be scrolling to the question.
    const [setA, setB] = await page.evaluate(() =>
      ["Set A", "Set B"].map((name) => {
        const label = [...document.querySelectorAll("form[novalidate] label")].find((element) => element.textContent?.includes(name))!;
        const rect = label.getBoundingClientRect();
        return { top: Math.round(rect.top), width: rect.width };
      }),
    );
    expect(setA.top).toBe(setB.top);
    expect(setA.width).toBeGreaterThanOrEqual(150);
  });

  test("short landscape screens and 320px: no sticky bar where there's no room, no overflow", async ({ page }) => {
    for (const viewport of [{ width: 812, height: 375 }, { width: 568, height: 320 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      await page.goto(`${quiz}?mode=quick`);
      await dismissConsent(page);
      await expect(page.getByText("Question 1 of 7")).toBeVisible();
      const { position } = await box(page, ".quiz-actions");
      expect(position, `${viewport.width}×${viewport.height}`).toBe(viewport.width < 640 && viewport.height >= 440 ? "sticky" : "static");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test("on desktop the first question and Continue fit on one screen", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect((await box(page, ".quiz-actions")).position).toBe("static");
    await expect(page.getByRole("button", { name: "Continue" })).toBeInViewport({ ratio: 1 });
  });
});
