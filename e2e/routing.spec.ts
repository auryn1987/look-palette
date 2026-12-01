import { expect, test } from "./test";

test.describe("redirects and 404s", () => {
  test("trailing slashes redirect permanently to the canonical path", async ({ request }) => {
    for (const path of ["/about/", "/palettes/", "/palettes/soft-summer/"]) {
      const response = await request.get(path, { maxRedirects: 0 });

      expect(response.status(), path).toBe(308);
      expect(response.headers().location, path).toBe(path.replace(/\/$/, ""));
    }
  });

  for (const path of [
    "/a-route-that-does-not-exist",
    "/palettes/not-a-season",
    "/palettes/spring",
  ]) {
    test(`${path} renders the 404 page`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole("heading", { level: 1, name: "That page does not exist." }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Browse Palettes" }).click();
      await expect(page).toHaveURL("/palettes");
    });
  }
});

test.describe("disabled photo analysis", () => {
  test("/api/seasonal-analysis does not exist", async ({ request }) => {
    const get = await request.get("/api/seasonal-analysis");
    const post = await request.post("/api/seasonal-analysis", {
      data: { imageData: "data:image/png;base64,AAAA" },
    });

    expect(get.status()).toBe(404);
    expect(post.status()).toBe(404);
  });

  test("the seasonal analysis page offers early access, not a photo upload", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis");

    await expect(page.locator("input[type=file]")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: /email/i }).first()).toBeVisible();
  });
});

test.describe("form endpoints", () => {
  test("GET /api/subscribe is not allowed", async ({ request }) => {
    expect((await request.get("/api/subscribe")).status()).toBe(405);
  });

  test("the local test server has no database backend", async ({ request }) => {
    // Only meaningful against the server this suite starts, which has no
    // Convex configuration. Skipped for external targets so a preview never
    // receives a write.
    test.skip(Boolean(process.env.E2E_BASE_URL), "external target");

    const response = await request.post("/api/subscribe", {
      data: { email: "e2e-no-backend@example.com", source: "e2e" },
      headers: { "x-forwarded-for": "198.51.100.7" },
    });
    expect(response.status()).toBe(503);
  });
});
