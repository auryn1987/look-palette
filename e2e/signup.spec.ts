import { expect, tabKey, test } from "./test";

// DESIGN.md, "Email signup": one shopping-updates form per page. Pages with
// their own form leave out the footer form; the analysis page links to its own.
const inPage = [
  { path: "/", anchor: "#shopping-updates", source: "home" },
  { path: "/tools/seasonal-color-analysis", anchor: "#early-access", source: "seasonal-analysis-footer" },
] as const;

test.describe("shopping-updates signup", () => {
  test("the homepage has one form and no footer link to it", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("input[type=email]")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).not.toContainText("Shopping updates");
  });

  for (const { path, anchor, source } of inPage) {
    if (path !== "/") test(`${path} has one form; the footer links to it`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      // The consent banner (on when consent mode is) covers the footer on a phone.
      const reject = page.getByRole("button", { name: "Reject all" });
      if (await reject.isVisible()) await reject.click();
      await expect(page.locator("input[type=email]")).toHaveCount(1);
      const footer = page.getByRole("contentinfo");
      await expect(footer.locator("input")).toHaveCount(0);
      await expect(footer).toContainText("Shopping updates");

      const link = footer.getByRole("link", { name: "Notify me when shopping launches" });
      await expect(link).toHaveAttribute("href", anchor);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${anchor}$`));

      // Once the (smooth) scroll settles, the section starts below the sticky
      // site header rather than behind it.
      const headerBottom = await page.locator("header").first().evaluate((el) => el.getBoundingClientRect().bottom);
      await expect
        .poll(() => page.locator(anchor).evaluate((el) => Math.round(el.getBoundingClientRect().top)))
        .toBeGreaterThanOrEqual(Math.round(headerBottom));
      await expect(page.locator(anchor).getByRole("textbox", { name: "Email address" })).toBeInViewport();

      // Tab from the target goes into the form.
      await expect(page.locator(anchor)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.locator(anchor).getByRole("textbox", { name: "Email address" })).toBeFocused();
    });

    if (path !== "/") test(`${path}: the footer link works from the keyboard`, async ({ page, browserName }) => {
      await page.goto(path);
      const reject = page.getByRole("button", { name: "Reject all" });
      if (await reject.isVisible()) {
        await reject.click();
        // The banner returns focus to <main> once it closes; let that happen
        // before focusing the link, or it takes focus away mid-test.
        await expect(page.locator("main")).toBeFocused();
      }
      const link = page.getByRole("contentinfo").getByRole("link", { name: "Notify me when shopping launches" });
      await link.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`${anchor}$`));
      await expect(page.locator(anchor)).toBeFocused();
      await page.keyboard.press(tabKey(browserName));
      await expect(page.locator(anchor).getByRole("textbox", { name: "Email address" })).toBeFocused();
    });

    test(`${path}: the in-page form still submits with its source`, async ({ page }) => {
      let body: unknown;
      await page.route("**/api/subscribe", async (route) => {
        body = route.request().postDataJSON();
        await route.fulfill({ json: { message: "Thanks. We'll let you know." } });
      });
      await page.goto(path);
      const form = page.locator(anchor);
      await form.getByRole("textbox", { name: "Email address" }).fill("someone@example.com");
      await form.getByRole("button", { name: path === "/" ? /Get launch updates/ : "Notify me" }).click();
      await expect(form.getByRole("status")).toHaveText("Thanks. We'll let you know.");
      expect(body).toMatchObject({ email: "someone@example.com", source });
    });
  }

  for (const { path, anchor } of inPage) {
    test(`${path}: on desktop the waitlist text and form sit side by side`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      const section = page.locator(anchor);
      const heading = await section.getByRole("heading", { level: 2 }).boundingBox();
      const field = await section.getByRole("textbox", { name: "Email address" }).boundingBox();
      expect(field!.x).toBeGreaterThan(heading!.x + heading!.width);
    });
  }

  for (const path of ["/palettes", "/palettes/soft-autumn", "/faq", "/tools/color-picker"]) {
    test(`${path} keeps the footer form`, async ({ page }) => {
      await page.goto(path);
      const footer = page.getByRole("contentinfo");
      await expect(footer.getByRole("textbox", { name: "Email address" })).toBeVisible();
      await expect(footer.getByRole("link", { name: "Notify me when shopping launches" })).toHaveCount(0);
    });
  }
});

// T14.5: each collection form says what the details are for and links to the
// Privacy Policy, before anything is sent.
test.describe("collection notices", () => {
  for (const path of ["/", "/tools/seasonal-color-analysis", "/faq"]) {
    test(`${path}: the shopping-updates form has a notice and a policy link`, async ({ page }) => {
      await page.goto(path);
      const form = page.locator("form").filter({ has: page.getByRole("textbox", { name: "Email address" }) });
      await expect(form).toHaveCount(1);
      await expect(form).toContainText("We'll use your email only to tell you once when shopping launches.");
      await expect(form.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy-policy");
      const notice = form.getByText("We'll use your email only to tell you once when shopping launches.");
      const noticeId = await notice.getAttribute("id");
      expect(noticeId).toBeTruthy();
      await expect(form.getByRole("textbox", { name: "Email address" })).toHaveAttribute(
        "aria-describedby",
        new RegExp(`(^| )${noticeId}( |$)`),
      );
    });
  }

  test("/contact: the contact form has a notice and a policy link", async ({ page }) => {
    await page.goto("/contact");
    const form = page.getByRole("main").locator("form").filter({ has: page.getByRole("button", { name: "Send message" }) });
    await expect(form).toContainText("We use your name, email and message only to read and reply to your message.");
    await expect(form.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy-policy");
  });
});
