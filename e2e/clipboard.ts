import type { BrowserContext } from "@playwright/test";

/**
 * Lets a test copy to and read back from the clipboard.
 *
 * Chromium and Firefox: the real clipboard, with permission granted.
 * WebKit: Playwright can't grant clipboard permissions there ("Unknown
 * permission: clipboard-write"), and reading needs Safari's paste prompt.
 * So on WebKit `navigator.clipboard` is replaced by a stand-in that keeps
 * whatever the site writes and returns it on read. The tests then still
 * check exactly what the site copies; that Safari's own clipboard receives
 * it is checked by hand (docs/TESTING.md, "Manual Safari checks").
 */
export async function allowClipboard(context: BrowserContext, browserName: string) {
  if (browserName === "firefox") return; // Native test profile pref in playwright.config.ts.
  if (browserName !== "webkit") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    return;
  }
  await context.addInitScript(() => {
    let text = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          text = String(value);
        },
        readText: async () => text,
      },
    });
  });
}
