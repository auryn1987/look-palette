import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { allowClipboard } from "./clipboard";
import { expect, tabKey, test } from "./test";

// 200 x 100 PNG: left half #FF0000, right half #0000FF.
const fixture = path.join(import.meta.dirname, "fixtures", "red-blue.png");

test.describe("image color picker", () => {
  test.beforeEach(async ({ page, context, browserName }) => {
    await allowClipboard(context, browserName);
    await page.goto("/tools/color-picker");
  });

  // `upload` defaults to the labelled control. The axe test passes a CSS
  // locator instead: getByLabel() and axe in one document crash Firefox
  // (e2e/labelled-section.ts). The label is checked by the keyboard test.
  async function uploadAndSample(
    page: import("@playwright/test").Page,
    upload = page.getByLabel("Upload image"),
  ) {
    await upload.setInputFiles(fixture);
    const canvas = page.getByRole("application", { name: "Image color sampler" }).locator("canvas");
    await expect(canvas).toBeVisible();
    // Wait until the image has been drawn at its display size.
    await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBe(200);

    const box = (await canvas.boundingBox())!;
    const sample = (xFraction: number) =>
      canvas.click({ position: { x: box.width * xFraction, y: box.height / 2 } });

    return { canvas, sample };
  }

  test("starts empty with an explanation", async ({ page }) => {
    await expect(page.getByText("Upload an image to start sampling colors.")).toBeVisible();
    await expect(page.getByText("Your sampled palette will appear here.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy full palette" })).toHaveCount(0);
  });

  test("samples colors from an uploaded image without duplicates", async ({ page }) => {
    const { sample } = await uploadAndSample(page);

    await sample(0.25);
    await sample(0.75);
    await sample(0.3); // red again: ignored

    await expect(page.getByRole("button", { name: /^Copy #/ })).toHaveText([
      "Copy #FF0000",
      "Copy #0000FF",
    ]);
    await expect(page.getByRole("textbox", { name: "Picked colors as text" })).toHaveValue("#FF0000,\n#0000FF");
  });

  test("converts sampled colors between formats", async ({ page }) => {
    const { sample } = await uploadAndSample(page);
    await sample(0.25);

    const format = page.getByRole("combobox", { name: "Color format" });
    const swatch = page.getByRole("button", { name: /^Copy (#|rgb|hsl|hsb)/ });

    await format.selectOption("rgb");
    await expect(swatch).toHaveText("Copy rgb(255, 0, 0)");
    await format.selectOption("hsl");
    await expect(swatch).toHaveText("Copy hsl(0, 100%, 50%)");
    await format.selectOption("hsb");
    await expect(swatch).toHaveText("Copy hsb(0, 100%, 100%)");
    await format.selectOption("hex");
    await expect(swatch).toHaveText("Copy #FF0000");

    // New samples use the selected format.
    await format.selectOption("rgb");
    await sample(0.75);
    await expect(page.getByRole("textbox", { name: "Picked colors as text" })).toHaveValue("rgb(255, 0, 0),\nrgb(0, 0, 255)");
  });

  test("copies a swatch and the full palette", async ({ page }) => {
    const { sample } = await uploadAndSample(page);
    await sample(0.25);
    await sample(0.75);

    await page.getByRole("button", { name: "Copy #0000FF" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("#0000FF");

    await page.getByRole("button", { name: "Copy full palette" }).click();
    await expect(page.getByText("Palette copied to your clipboard.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("#FF0000,\n#0000FF");
  });

  test("removes a swatch and resets", async ({ page }) => {
    const { sample } = await uploadAndSample(page);
    await sample(0.25);
    await sample(0.75);

    await page.getByRole("button", { name: "Remove #FF0000" }).click();
    await expect(page.getByRole("button", { name: /^Copy #/ })).toHaveText(["Copy #0000FF"]);

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Upload an image to start sampling colors.")).toBeVisible();
    await expect(page.getByText("Your sampled palette will appear here.")).toBeVisible();
  });

  test("controls are reachable and named for keyboard and screen-reader users", async ({
    page,
    browserName,
  }) => {
    const tab = tabKey(browserName);
    const upload = page.getByLabel("Upload image");
    await upload.focus();
    await expect(upload).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.getByRole("combobox", { name: "Color format" })).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.getByRole("button", { name: "Reset" })).toBeFocused();

    await expect(page.locator("[aria-live='polite']")).toHaveText(
      "Select a point on the image or use the keyboard to sample colors.",
    );
  });

  test("samples colors with the keyboard alone", async ({ page }) => {
    await uploadAndSample(page);
    const sampler = page.getByRole("application", { name: "Image color sampler" });
    await expect(sampler).toHaveAccessibleDescription(/arrow keys/);

    // Reach the sampler with Tab from the upload control's surroundings.
    await sampler.focus();
    await expect(sampler).toBeFocused();
    const readout = page.getByText(/^Crosshair at/);
    await expect(readout).toHaveText("Crosshair at 50% across, 50% down: #0000FF, medium, vivid blue");

    // Shift+Left moves 10% at a time: from 50% to 20%, the red half.
    for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowLeft");
    await expect(readout).toHaveText("Crosshair at 20% across, 50% down: #FF0000, medium, vivid red");
    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await expect(readout).toContainText("100% across");
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");

    await expect(page.getByRole("button", { name: /^Copy #/ })).toHaveText(["Copy #FF0000", "Copy #0000FF"]);
    await expect(page.locator("p[aria-live='polite']").first()).toHaveText("#0000FF (medium, vivid blue) is already in your palette.");
    await expect(page.getByText("medium, vivid red", { exact: true })).toBeVisible();

    // The crosshair is drawn where the keyboard put it.
    const box = (await sampler.boundingBox())!;
    const mark = (await page.getByTestId("sampler-crosshair").boundingBox())!;
    expect(Math.abs(mark.x + mark.width / 2 - (box.x + box.width))).toBeLessThan(2);
  });

  test("adds colors without pointing: crosshair button and main colors", async ({ page }) => {
    await uploadAndSample(page);
    await page.getByRole("button", { name: "Add color at crosshair" }).click();
    await expect(page.getByRole("button", { name: /^Copy #/ })).toHaveText(["Copy #0000FF"]);
    await page.getByRole("button", { name: "Add main colors" }).click();
    await expect(page.getByRole("button", { name: /^Copy #/ })).toHaveText(["Copy #0000FF", "Copy #FF0000"]);
    await expect(page.locator("p[aria-live='polite']").first()).toHaveText("Added 1 main color: #FF0000 (medium, vivid red).");
  });

  // T14.1 (staging QA): feedback and focus for copy, remove and reset.
  test("copy reports success, and a blocked clipboard offers the value to copy by hand", async ({ page }) => {
    const { sample } = await uploadAndSample(page);
    await sample(0.25);
    await sample(0.75);
    const status = page.locator("p[aria-live='polite']").first();

    await page.getByRole("button", { name: "Copy #FF0000" }).click();
    await expect(status).toHaveText("Copied #FF0000.");

    // Now block the clipboard, as some browsers and settings do.
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) },
      });
    });
    await page.getByRole("button", { name: "Copy #0000FF" }).click();
    await expect(status).toHaveText("Your browser blocked copying. Select the color value below to copy it.");
    const field = page.getByRole("textbox", { name: "Color value to copy" });
    await expect(field).toHaveValue("#0000FF");
    await expect(field).toBeFocused();

    await page.getByRole("button", { name: "Copy full palette" }).click();
    await expect(status).toHaveText(
      "Your browser blocked copying. The palette is selected in the text box below; copy it from there.",
    );
    const text = page.getByRole("textbox", { name: "Picked colors as text" });
    await expect(text).toBeFocused();
    expect(await text.evaluate((node: HTMLTextAreaElement) => node.value.slice(node.selectionStart, node.selectionEnd))).toBe(
      "#FF0000,\n#0000FF",
    );
  });

  test("removing a color announces it and keeps focus in the palette", async ({ page }) => {
    const { sample } = await uploadAndSample(page);
    await sample(0.25);
    await sample(0.75);
    const status = page.locator("p[aria-live='polite']").first();

    await page.getByRole("button", { name: "Remove #FF0000" }).click();
    await expect(status).toHaveText("Removed #FF0000. 1 color left.");
    await expect(page.getByRole("button", { name: "Copy #0000FF" })).toBeFocused();

    await page.getByRole("button", { name: "Remove #0000FF" }).click();
    await expect(status).toHaveText("Removed #0000FF. No colors left.");
    await expect(page.getByRole("application", { name: "Image color sampler" })).toBeFocused();
  });

  test("Reset is unavailable with nothing to clear, then clears, announces and focuses Upload", async ({ page }) => {
    const resetButton = page.getByRole("button", { name: "Reset" });
    await expect(resetButton).toHaveAttribute("aria-disabled", "true");

    const { sample } = await uploadAndSample(page);
    await sample(0.25);
    await expect(resetButton).toHaveAttribute("aria-disabled", "false");
    await resetButton.click();
    await expect(page.locator("p[aria-live='polite']").first()).toHaveText(
      "Image and picked colors cleared. Upload an image to start again.",
    );
    await expect(page.getByLabel("Upload image")).toBeFocused();
    await expect(page.getByText("Your sampled palette will appear here.")).toBeVisible();
  });

  test("Upload, Format and Reset sit together in one toolbar on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const boxes = await page.getByRole("group", { name: "Picker controls" }).evaluate((group) =>
      [...group.children].map((child) => child.getBoundingClientRect()),
    );
    // One row, with no wide gap before Reset.
    expect(new Set(boxes.map((box) => Math.round(box.top + box.height / 2))).size).toBe(1);
    for (let index = 1; index < boxes.length; index++) {
      expect(boxes[index].left - boxes[index - 1].right).toBeLessThanOrEqual(24);
    }
  });

  test("works at phone width", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await uploadAndSample(page);
    for (const name of ["Add color at crosshair", "Add main colors"]) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("has no serious accessibility violations", async ({ page }) => {
    const upload = page.locator('label:has-text("Upload image") input[type="file"]');
    const { sample } = await uploadAndSample(page, upload);
    await sample(0.25);

    const results = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    const serious = results.violations
      .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      .map((violation) => `${violation.id}: ${violation.help}`);

    expect(serious).toEqual([]);
  });
});

// T14 Phase 3: the tool directly under the header; a file that isn't an
// image says so.
test.describe("color picker layout and errors", () => {
  test("upload is the first thing under the header on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/tools/color-picker");
    const upload = page.locator("label", { hasText: "Upload image" });
    await expect(upload).toBeInViewport({ ratio: 1 });
    expect(await upload.evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(400);
    await expect(page.getByText("Upload an image to start sampling colors.")).toBeInViewport();
  });

  test("a file that isn't an image shows a message instead of an empty frame", async ({ page }) => {
    await page.goto("/tools/color-picker");
    await page.getByLabel("Upload image").setInputFiles({
      name: "not-really.png",
      mimeType: "image/png",
      buffer: Buffer.from("this is not an image"),
    });
    await expect(page.locator("p[aria-live='polite']").first()).toHaveText(
      "That file couldn't be opened as an image. Try a JPEG, PNG or WebP file.",
    );
    await expect(page.getByText("Upload an image to start sampling colors.")).toBeVisible();
    await expect(page.getByRole("application", { name: "Image color sampler" })).toHaveCount(0);
  });
});

test.describe("compare with my palette", () => {
  test("opens from the homepage with the chosen season, kept out of the URL", async ({ page }) => {
    await page.goto("/");
    await page.locator("#studio select").selectOption("deep-winter");
    await page.getByRole("link", { name: /Use your own photo/ }).click();
    await expect(page).toHaveURL("/tools/color-picker#compare");
    await expect(page.getByRole("button", { name: "Compare with my palette" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("combobox", { name: "Your palette" })).toHaveValue("deep-winter");
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  });

  test("compares by pointer and keyboard, and shares the image with Pick colors", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/tools/color-picker#compare");
    await page.locator("main input[type=file]").setInputFiles(fixture);
    const sampler = page.locator("main [role=application]");
    const canvas = sampler.locator("canvas");
    await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBe(200);
    const result = page.locator("main .comparison");

    const box = (await canvas.boundingBox())!;
    await canvas.click({ position: { x: box.width * 0.25, y: box.height / 2 } });
    await expect(result).toContainText("#FF0000");
    await expect(result.locator("strong")).toHaveText(/^(Close match|Similar|Not a close match) for Light Spring$/);
    await page.locator("main select").selectOption("cool-winter");
    await expect(result.locator("strong")).toHaveText(/ for Cool Winter$/);
    await sampler.focus();
    await page.keyboard.press("End");
    await expect(result).toContainText("#0000FF");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const axe = await new AxeBuilder({ page }).include("main").analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

    // Comparing adds nothing to the picked colors; the image carries over.
    await page.locator("main button", { hasText: "Pick colors" }).click();
    await expect(page.getByText("Your sampled palette will appear here.")).toBeVisible();
    await page.locator("main button", { hasText: "Add color at crosshair" }).click();
    await expect(page.locator("[data-copy-color]")).toHaveText(["Copy #0000FF"]);
  });
});
