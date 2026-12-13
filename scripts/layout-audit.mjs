// Responsive layout audit (T14, DESIGN.md "Checking work").
//
//   node scripts/layout-audit.mjs <baseURL> <outDir> [--screenshots] [--browser=chromium|webkit]
//
// For every page and viewport it records the page height, where the page's
// key content starts (document y and whether it is in the first viewport),
// horizontal overflow and the narrowest body-text column. With
// --screenshots it also saves first-viewport and full-page PNGs at 375×812
// and 1440×900. Results go to <outDir>/measurements.json.
//
// Read-only: it never submits a form. Run it against a local build, not
// production.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "@playwright/test";

const [baseURL, outDir] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const screenshots = process.argv.includes("--screenshots");
const browserName = process.argv.find((arg) => arg.startsWith("--browser="))?.split("=")[1] ?? "chromium";

if (!baseURL || !outDir) {
  console.error("Usage: node scripts/layout-audit.mjs <baseURL> <outDir> [--screenshots] [--browser=chromium|webkit]");
  process.exit(1);
}

const viewports = [
  [320, 568],
  [375, 812],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
];
const screenshotViewports = new Set(["375x812", "1440x900"]);

const seasons = [
  "clear-spring", "warm-spring", "light-spring",
  "light-summer", "cool-summer", "soft-summer",
  "soft-autumn", "warm-autumn", "deep-autumn",
  "deep-winter", "cool-winter", "clear-winter",
];
// One guide per family gets screenshots; all 12 are measured.
const screenshotSeasons = new Set(["light-spring", "cool-summer", "soft-autumn", "deep-winter"]);

const quiz = "/tools/seasonal-color-analysis/quiz";
// Quick-mode answers that end in a tie (e2e/assessment.spec.ts), so the
// result screen shows two seasons.
const tieAnswers = {
  hair_colour: "not_sure", eye_colour: "not_sure", skin_undertone: "golden", contrast: "medium",
  overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "no_difference",
};

// Key content: the first selector that matches wins. `[data-audit=…]` hooks
// are tried first so the same script measures the old and new layouts.
const pages = [
  { name: "home", path: "/", key: ["[data-audit=season-grid]", "#choose-your-season"] },
  { name: "palettes", path: "/palettes", key: ["[data-audit=season-grid]", "main a[href^='/palettes/']"] },
  ...seasons.map((slug) => ({
    name: `palette-${slug}`,
    path: `/palettes/${slug}`,
    key: ["[data-audit=palette] li > div"],
    screenshot: screenshotSeasons.has(slug),
  })),
  {
    name: "assessment-guide",
    path: "/palettes/soft-summer?from=assessment",
    ready: "#assessment-origin-heading",
    key: ["[data-audit=palette] li > div"],
  },
  { name: "analysis", path: "/tools/seasonal-color-analysis", key: ["[data-audit=assessment-start]", "main a:text-is('Quick: 7 questions')"] },
  { name: "quiz-intro", path: quiz, key: ["[data-audit=assessment-start]", "main button:has-text('Quick assessment')"] },
  {
    name: "quiz-question",
    path: `${quiz}?mode=quick`,
    ready: "form[novalidate] input[type=radio]",
    key: ["main button[type=submit]:text-is('Continue')"],
  },
  {
    name: "quiz-comparison",
    path: `${quiz}?mode=quick`,
    ready: "form[novalidate] input[type=radio]",
    answers: Object.fromEntries(Object.entries(tieAnswers).slice(0, 5)),
    key: ["main button[type=submit]:text-is('Continue')"],
  },
  {
    name: "quiz-result",
    path: `${quiz}?mode=quick`,
    ready: "form[novalidate] input[type=radio]",
    answers: tieAnswers,
    key: ["main h2"],
  },
  { name: "color-picker", path: "/tools/color-picker", key: ["[data-audit=tool]", "main input[type=file]"] },
  { name: "faq", path: "/faq", key: ["main h3, main h2:not(:text-is('Frequently Asked Questions'))"] },
  { name: "blog", path: "/blog", key: ["main ul a[href^='/blog/']"] },
  { name: "blog-article", path: "/blog/how-seasonal-color-analysis-works", key: ["main article p, main p"] },
  { name: "tools", path: "/tools", key: ["main h2"] },
  { name: "about", path: "/about", key: ["main h2"] },
  { name: "accounts", path: "/dashboard", key: ["main a"] },
  { name: "contact", path: "/contact", key: ["main form, main input[type=email]"] },
];

/** Answers quick-mode questions in order until `answers` runs out (or the result shows). */
async function answerQuestions(page, answers) {
  for (let step = 0; step < Object.keys(answers).length; step++) {
    const radio = page.locator("form[novalidate] input[type=radio]").first();
    await radio.waitFor({ state: "attached" });
    const id = await radio.getAttribute("name");
    await page.locator(`label[for="${id}-${answers[id] ?? "not_sure"}"]`).click();
    await page.locator("main button[type=submit]").filter({ hasText: "Continue" }).click();
    await page.locator(`input[name="${id}"]`).first().waitFor({ state: "detached" });
  }
}

async function measure(page, keySelectors, viewportHeight) {
  let key = null;
  for (const selector of keySelectors) {
    const locator = page.locator(selector).first();
    if ((await locator.count()) > 0) {
      const box = await locator.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { top: rect.top + window.scrollY, viewportTop: rect.top, bottom: rect.bottom + window.scrollY };
      });
      key = {
        selector,
        top: Math.round(box.top),
        screens: Number((box.top / viewportHeight).toFixed(2)),
        // Sticky/fixed content (e.g. a bottom bar) is visible regardless of its document position.
        inFirstViewport: box.viewportTop >= 0 && box.viewportTop < viewportHeight,
      };
      break;
    }
  }

  const layout = await page.evaluate(() => {
    const doc = document.documentElement;
    const paragraphs = [...document.querySelectorAll("main p")]
      .filter((p) => p.textContent.trim().length > 120 && p.offsetParent !== null)
      .map((p) => p.getBoundingClientRect().width);
    const h1 = document.querySelector("main h1");
    const header = document.querySelector("body > div > header, header.sticky");
    return {
      height: Math.round(doc.scrollHeight),
      horizontalOverflow: doc.scrollWidth > doc.clientWidth,
      narrowestTextColumn: paragraphs.length ? Math.round(Math.min(...paragraphs)) : null,
      widestTextColumn: paragraphs.length ? Math.round(Math.max(...paragraphs)) : null,
      h1Count: document.querySelectorAll("h1").length,
      h1Bottom: h1 ? Math.round(h1.getBoundingClientRect().bottom + window.scrollY) : null,
      siteHeaderHeight: header ? Math.round(header.getBoundingClientRect().height) : null,
    };
  });

  return { ...layout, key };
}

const browserType = browserName === "webkit" ? webkit : chromium;
const browser = await browserType.launch();
const results = { baseURL, browser: browserName, capturedAt: new Date().toISOString(), pages: {} };
mkdirSync(outDir, { recursive: true });

for (const spec of pages) {
  results.pages[spec.name] = { path: spec.path };
  for (const [width, height] of viewports) {
    const viewportKey = `${width}x${height}`;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      hasTouch: width < 1024,
      isMobile: false,
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text().slice(0, 200)));
    page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${String(error).slice(0, 200)}`));

    await page.goto(new URL(spec.path, baseURL).href, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    if (spec.ready) await page.locator(spec.ready).first().waitFor({ state: "attached" });
    if (spec.answers) await answerQuestions(page, spec.answers);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);

    const result = await measure(page, spec.key, height);
    if (!result.key && spec.key[0] === "[data-audit=palette] li > div") {
      throw new Error(`No painted swatch on ${spec.path} at ${viewportKey}`);
    }
    results.pages[spec.name][viewportKey] = { ...result, consoleErrors };

    if (screenshots && screenshotViewports.has(viewportKey) && spec.screenshot !== false) {
      const base = path.join(outDir, `${spec.name}--${viewportKey}`);
      await page.screenshot({ path: `${base}--viewport.png` });
      await page.screenshot({ path: `${base}--full.png`, fullPage: true });
    }
    await context.close();
  }
  const m = results.pages[spec.name]["375x812"];
  const d = results.pages[spec.name]["1440x900"];
  console.log(
    `${spec.name.padEnd(22)} 375: ${String(m.height).padStart(6)}px key@${m.key?.top ?? "—"} | 1440: ${String(d.height).padStart(6)}px key@${d.key?.top ?? "—"}`,
  );
}

await browser.close();
writeFileSync(path.join(outDir, "measurements.json"), `${JSON.stringify(results, null, 2)}\n`);
console.log(`Wrote ${path.join(outDir, "measurements.json")}`);
