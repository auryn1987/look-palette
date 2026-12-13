import { expect, type Page } from "@playwright/test";

/**
 * A <section> named by its heading through aria-labelledby, found with CSS
 * rather than getByRole("region", { name }).
 *
 * Firefox's content process crashes ("Page crashed", SIGSEGV) when, in the
 * same document, Playwright resolves the accessible name of such a section
 * (getByRole("region", { name }), or getByLabel() on a page containing one)
 * and axe-core runs, in either order. It reproduces with a one-line static
 * page and no Look Palette code (docs/TESTING.md, "Firefox axe crash").
 * Tests that scan with axe use this helper instead. It still checks that the
 * section is visible and that its labelling heading has the expected name.
 */
export async function labelledSection(page: Page, headingId: string, name: string) {
  const section = page.locator(`section[aria-labelledby="${headingId}"]`);
  await expect(section).toBeVisible();
  await expect(page.locator(`#${headingId}`)).toHaveText(name);
  return section;
}
