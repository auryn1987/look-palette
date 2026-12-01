import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./test";

// 200 x 100 PNG: left half #FF0000, right half #0000FF.
const fixture = path.join(__dirname, "fixtures", "red-blue.png");

test.describe("image color picker", () => {
  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/tools/color-picker");
  });

  async function uploadAndSample(page: import("@playwright/test").Page) {
    await page.getByLabel("Upload image").setInputFiles(fixture);
    const canvas = page.getByRole("img", { name: /Click a point to sample/ });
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
  }) => {
    const upload = page.getByLabel("Upload image");
    await upload.focus();
    await expect(upload).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("combobox", { name: "Color format" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Reset" })).toBeFocused();

    await expect(page.locator("[aria-live='polite']")).toHaveText(
      "Upload an image and click anywhere on it to sample a color.",
    );
  });

  test("has no serious accessibility violations", async ({ page }) => {
    const { sample } = await uploadAndSample(page);
    await sample(0.25);

    const results = await new AxeBuilder({ page })
      .include("main .space-y-8")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const serious = results.violations
      .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      .map((violation) => `${violation.id}: ${violation.help}`);

    expect(serious).toEqual([]);
  });
});
