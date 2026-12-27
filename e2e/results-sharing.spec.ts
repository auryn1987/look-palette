import { paletteSizes } from "@/lib/site-data";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { type Answers, NOT_SURE, assess } from "@/lib/assessment";
import { type SeasonSlug, seasons } from "@/lib/seasons";
import { distinguishingCharacteristic, relatedSeasons } from "@/lib/seasons/compare";
import { canonical, quick } from "../tests/assessment/fixtures";
import { answerUntilResult, resultHeading } from "./quiz";
import { expect, paletteSlugs, test } from "./test";
import { allowClipboard } from "./clipboard";
import { labelledSection } from "./labelled-section";

const quiz = "/tools/seasonal-color-analysis/quiz";
const bannerHeading = "Suggested by your self-assessment";
const disclaimer = "This is an educational self-assessment, not a definitive color analysis.";

const softSummer = quick(canonical["soft-summer"]);
const tie: Answers = {
  hair_colour: NOT_SURE, eye_colour: NOT_SURE, skin_undertone: "golden", contrast: "medium",
  overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "no_difference",
};
const unclear: Answers = {
  hair_colour: "medium_ash_brown", eye_colour: "hazel", skin_undertone: "neutral", contrast: "medium",
  overall_depth: "light", warm_cool_set: "no_difference", bright_muted_set: "no_difference",
};

/** Every answer id and value, for checking that none ever appears in a URL or request. */
function answerTokens(answers: Answers) {
  return Object.entries(answers).flatMap(([question, option]) => [question, `${question}=${option}`]);
}

/** Axe scan of T6 regions. Whole pages are scanned in accessibility.spec.ts. */
async function scan(page: Page, selector = "main") {
  return (await new AxeBuilder({ page }).include(selector).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
    .violations.filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
}

/** Replaces navigator.share (or removes it) before any page script runs. */
async function stubShare(page: Page, mode: "record" | "cancel" | "absent") {
  await page.addInitScript((shareMode) => {
    const target = window as unknown as { __shared: ShareData[] };
    target.__shared = [];
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value:
        shareMode === "absent"
          ? undefined
          : async (data: ShareData) => {
              if (shareMode === "cancel") throw new DOMException("Share canceled", "AbortError");
              target.__shared.push(data);
            },
    });
  }, mode);
}

async function readPngSize(path: string) {
  const bytes = await readFile(path);
  expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test.describe("guide hand-off banner", () => {
  test("shows on an assessment-origin visit and can be dismissed", async ({ page }) => {
    await page.goto("/palettes/soft-summer?from=assessment");
    // Not getByRole("region"): this test runs axe (e2e/labelled-section.ts).
    const banner = await labelledSection(page, "assessment-origin-heading", bannerHeading);

    await expect(banner).toContainText(disclaimer);
    expect(await scan(page, '[aria-labelledby="assessment-origin-heading"]')).toEqual([]);
    expect(await scan(page, '[aria-labelledby="share-heading"]')).toEqual([]);

    await banner.getByRole("button", { name: /^Dismiss/ }).click();
    await expect(banner).toHaveCount(0);
    await expect(page).toHaveURL("/palettes/soft-summer");
    await expect(page.getByRole("heading", { level: 1, name: "Soft Summer" })).toBeFocused();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Soft Summer" })).toBeVisible();
    await expect(page.getByRole("heading", { name: bannerHeading })).toHaveCount(0);
  });

  for (const [width, height] of [[320, 568], [375, 812]]) {
    test(`the first swatch is on screen from an assessment at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/palettes/soft-summer?from=assessment");
      const banner = page.getByRole("region", { name: bannerHeading });
      await expect(banner).toBeVisible();
      await expect(page.locator("[data-audit=palette] li > div").first()).toBeInViewport({ ratio: 0.5 });
      for (const control of await banner.locator("summary, a, button").all()) {
        expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await banner.locator("summary").focus();
      await page.keyboard.press("Enter");
      await expect(banner.locator("p")).toBeVisible();
      await expect(banner.locator("p")).toContainText(disclaimer);
    });
  }

  test("can be dismissed with the keyboard", async ({ page }) => {
    await page.goto("/palettes/deep-winter?from=assessment");
    const dismiss = page.getByRole("button", { name: /^Dismiss/ });

    await dismiss.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: bannerHeading })).toHaveCount(0);
  });

  test("Retake opens the self-assessment in a fresh, tracker-free document", async ({ page }) => {
    await page.goto("/palettes/soft-summer?from=assessment");
    await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
    await page.getByRole("link", { name: "Retake the self-assessment" }).click();

    await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
    expect(await page.evaluate(() => "marker" in window)).toBe(false);
  });

  test("ignores any other origin value", async ({ page }) => {
    await page.goto("/palettes/soft-summer?from=elsewhere");
    await expect(page.getByRole("heading", { level: 1, name: "Soft Summer" })).toBeVisible();
    await expect(page.getByRole("heading", { name: bannerHeading })).toHaveCount(0);
  });

  for (const [slug, name] of paletteSlugs) {
    test(`a direct visit to ${name} shows no banner`, async ({ page }) => {
      await page.goto(`/palettes/${slug}`);
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
      await expect(page.getByRole("heading", { name: bannerHeading })).toHaveCount(0);
      await expect(page.getByRole("button", { name: `Copy link to the ${name} palette` })).toBeVisible();
    });
  }

  test("the season picker links straight to guides without the banner", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis#choose-your-season");
    await page.locator("#choose-your-season").getByRole("link", { name: /View the Cool Winter palette/ }).click();
    await expect(page).toHaveURL("/palettes/cool-winter");
    await expect(page.getByRole("heading", { name: bannerHeading })).toHaveCount(0);
  });
});

test.describe("close-season comparison", () => {
  test("compares the suggestion with the engine's alternative or a related season", async ({ page }) => {
    const result = assess(softSummer);
    expect(result.status).toBe("ok");
    const expectedSecond = result.alternatives[0]?.season ?? relatedSeasons("soft-summer")[0];

    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);
    const comparison = page.getByRole("region", { name: "Compare close seasons" });

    await expect(comparison.getByTestId("compare-soft-summer")).toContainText("Your suggested season");
    await expect(comparison.getByTestId(`compare-${expectedSecond}`)).toBeVisible();
    await expect(comparison).toContainText(distinguishingCharacteristic("soft-summer", expectedSecond).summary);
    await expect(comparison.getByTestId("compare-soft-summer")).toContainText("(biggest difference)");

    for (const slug of ["soft-summer", expectedSecond] as SeasonSlug[]) {
      await expect(comparison.getByRole("link", { name: `View the ${seasons[slug].name} guide` })).toHaveAttribute(
        "href",
        `/palettes/${slug}?from=assessment`,
      );
    }
  });

  test("switching the compared season works with the keyboard", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);
    const comparison = page.getByRole("region", { name: "Compare close seasons" });
    const radios = comparison.getByRole("radio");
    await expect(radios.nth(1)).toBeAttached();

    const second = await radios.nth(1).getAttribute("value");
    await radios.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(radios.nth(1)).toBeChecked();
    await expect(comparison.getByTestId(`compare-${second}`)).toBeVisible();
    await expect(comparison).toContainText(
      distinguishingCharacteristic("soft-summer", second as SeasonSlug).summary,
    );
  });

  test("a tie compares the joint suggestions without picking one", async ({ page }) => {
    const result = assess(tie);
    expect(result.status).toBe("tie");
    const [a, b] = result.tied;

    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, tie);
    const comparison = page.getByRole("region", { name: "Compare close seasons" });

    const summary = distinguishingCharacteristic(a, b).summary;
    const lead = page.locator("main h1 + p");
    await expect(lead).toHaveText(summary);
    await expect(comparison.getByTestId(`compare-${a}`)).toContainText("Joint suggestion");
    await expect(comparison.getByTestId(`compare-${b}`)).toContainText("Joint suggestion");
    await expect(comparison).toContainText(distinguishingCharacteristic(a, b).summary);
    await expect(page.locator("main")).not.toContainText("Your suggested season");
    await expect(page.locator("main")).not.toContainText(/rather than/);
  });

  test("an unclear result compares the closest palettes without a primary", async ({ page }) => {
    const result = assess(unclear);
    expect(result.status).toBe("no-clear-match");
    const [a, b] = result.alternatives.map(({ season }) => season);

    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, unclear);
    const comparison = page.getByRole("region", { name: "Compare close seasons" });

    await expect(await resultHeading(page)).toHaveText("Your answers sit between several palettes");
    await expect(comparison.getByTestId(`compare-${a}`)).toContainText("One of your closest palettes");
    await expect(comparison.getByTestId(`compare-${b}`)).toContainText("One of your closest palettes");
    await expect(page.locator("main")).not.toContainText("Your suggested season");
  });

  test("needs-more-answers shows no comparison", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, {});
    await expect(page.getByRole("region", { name: "Compare close seasons" })).toHaveCount(0);
  });

  test("fits side by side on a phone without horizontal scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);
    // Not getByRole("region"): this test runs axe (e2e/labelled-section.ts).
    const comparison = await labelledSection(page, "comparison-heading", "Compare close seasons");
    await comparison.scrollIntoViewIfNeeded();

    const columns = comparison.locator('[data-testid^="compare-"]');
    const [left, right] = [await columns.nth(0).boundingBox(), await columns.nth(1).boundingBox()];
    expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0);
    expect(await scan(page)).toEqual([]);
  });
});

test.describe("season-only sharing", () => {
  test("copy link puts only the plain guide URL on the clipboard", async ({ page, context, baseURL, browserName }) => {
    await allowClipboard(context, browserName);
    await stubShare(page, "absent");
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);

    await expect(page.getByRole("button", { name: "Share the Soft Summer palette" })).toHaveCount(0);
    const copy = page.getByRole("button", { name: "Copy link to the Soft Summer palette" });
    await copy.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Link copied." })).toBeVisible();

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(`${new URL(baseURL!).origin}/palettes/soft-summer`);
    expect(answerTokens(softSummer).filter((token) => copied.includes(token))).toEqual([]);
  });

  test("the native share sheet gets only the plain guide URL (mobile)", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubShare(page, "record");
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);

    await page.getByRole("button", { name: "Share the Soft Summer palette" }).click();
    const shared = await page.evaluate(() => (window as unknown as { __shared: ShareData[] }).__shared);

    expect(shared).toEqual([
      {
        title: "Soft Summer color palette",
        text: "Explore the Soft Summer seasonal color palette on Look Palette.",
        url: `${new URL(baseURL!).origin}/palettes/soft-summer`,
      },
    ]);
    const serialised = JSON.stringify(shared);
    expect(answerTokens(softSummer).filter((token) => serialised.includes(token))).toEqual([]);
    expect(serialised).not.toContain("from=");
  });

  test("closing the share sheet is not treated as an error", async ({ page }) => {
    await stubShare(page, "cancel");
    await page.goto("/palettes/light-spring");
    await page.getByRole("button", { name: "Share the Light Spring palette" }).click();

    await expect(page.getByRole("status").filter({ hasText: /copied|blocked/ })).toHaveCount(0);
  });

  test("the guide share link drops the assessment marker", async ({ page, context, baseURL, browserName }) => {
    await allowClipboard(context, browserName);
    await stubShare(page, "absent");
    await page.goto("/palettes/warm-autumn?from=assessment");
    await page.getByRole("button", { name: "Copy link to the Warm Autumn palette" }).click();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${new URL(baseURL!).origin}/palettes/warm-autumn`,
    );
  });

  test("falls back to a selectable link when copying is blocked", async ({ page, baseURL }) => {
    await stubShare(page, "absent");
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) },
      });
    });
    await page.goto("/palettes/cool-summer");
    await page.getByRole("button", { name: "Copy link to the Cool Summer palette" }).click();

    await expect(page.getByRole("textbox", { name: "Link to the Cool Summer palette" })).toHaveValue(
      `${new URL(baseURL!).origin}/palettes/cool-summer`,
    );
  });
});

test.describe("palette download", () => {
  test("each downloaded guide contains the exact displayed colors in order", async ({ page }) => {
    await page.goto("/palettes/soft-summer");
    for (const size of paletteSizes) {
      await page.getByLabel("Palette size").selectOption(String(size));
      const labels = page.locator("[data-audit=palette] li p");
      await expect(labels).toHaveCount(size);
      const displayed = await labels.allInnerTexts();
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Download PNG of the Soft Summer palette" }).click(),
      ]);
      // Read the PNG itself. Sample the centre of every expected cell,
      // independently of the canvas drawing code and the source palette.
      const png = (await readFile(await file.path())).toString("base64");
      const sampled = await page.evaluate(async ({ png, size }) => {
        const image = new Image();
        image.src = "data:image/png;base64," + png;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        const columns = size === 16 ? 4 : size === 24 ? 6 : 8;
        return Array.from({ length: size }, (_, i) => {
          const x = 80 + (i % columns + 0.5) * 920 / columns;
          const y = 260 + (Math.floor(i / columns) + 0.4) * 980 / (size / columns);
          const rgb = context.getImageData(x, y, 1, 1).data.slice(0, 3);
          return "#" + Array.from(rgb, (v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
        });
      }, { png, size });
      expect(sampled, `${size} colors`).toEqual(displayed);
    }
  });

  test("creates a 1080×1350 PNG in the browser from the guide", async ({ page, guard }) => {
    const requests: string[] = [];
    await page.goto("/palettes/clear-winter");
    page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download PNG of the Clear Winter palette" }).click(),
    ]);

    expect(download.suggestedFilename()).toBe("look-palette-clear-winter.png");
    expect(await readPngSize(await download.path())).toEqual({ width: 1080, height: 1350 });
    await expect(page.getByRole("status").filter({ hasText: "Clear Winter palette image downloaded." })).toBeVisible();
    // Nothing is uploaded: no POSTs and no third parties .
    expect(requests.filter((request) => !request.startsWith("GET "))).toEqual([]);
    expect(guard.externalRequests).toEqual([]);
  });

  test("works from the result with the keyboard (mobile)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);

    const button = page.getByRole("button", { name: "Download PNG of the Soft Summer palette" });
    await button.focus();
    const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);

    expect(download.suggestedFilename()).toBe("look-palette-soft-summer.png");
    expect(await readPngSize(await download.path())).toEqual({ width: 1080, height: 1350 });
  });
});

test.describe("privacy", () => {
  test("results, comparison, sharing and download send nothing anywhere", async ({ page, context, guard, browserName }) => {
    await allowClipboard(context, browserName);
    const requests: { method: string; url: string; body: string | null }[] = [];
    page.on("request", (request) => requests.push({ method: request.method(), url: request.url(), body: request.postData() }));

    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, softSummer);
    const comparison = page.getByRole("region", { name: "Compare close seasons" });
    await comparison.locator("fieldset label").nth(1).click();
    await expect(comparison.getByRole("radio").nth(1)).toBeChecked();
    await page.getByRole("button", { name: "Copy link to the Soft Summer palette" }).click();
    await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download PNG of the Soft Summer palette" }).click(),
    ]);
    await page.getByRole("link", { name: "Explore your palette: Soft Summer" }).click();
    await expect(page.getByRole("heading", { name: bannerHeading })).toBeVisible();

    const tokens = answerTokens(softSummer);
    expect(requests.filter((r) => r.method !== "GET")).toEqual([]);
    expect(requests.filter((r) => tokens.some((token) => r.url.includes(token)))).toEqual([]);
    expect(guard.externalRequests).toEqual([]);
    expect(page.url()).toMatch(/\/palettes\/soft-summer\?from=assessment$/);
    expect(await page.evaluate(() => Object.keys(window.localStorage))).toEqual([]);
  });
});

test("My palette changes only on request from a result or guide", async ({ page }) => {
  const favorite = () => page.evaluate(() => localStorage.getItem("look-palette:favorite"));
  await page.goto(`${quiz}?mode=quick`);
  await answerUntilResult(page, softSummer);
  expect(await favorite()).toBeNull();
  await page.getByRole("button", { name: "Save as my palette: Soft Summer" }).click();
  expect(await favorite()).toBe("soft-summer");
  await page.goto("/palettes/warm-autumn");
  expect(await favorite()).toBe("soft-summer");
  await page.getByRole("button", { name: "Save as my palette: Warm Autumn" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Remove from My palette: Warm Autumn" }).click();
  expect(await favorite()).toBeNull();
});
