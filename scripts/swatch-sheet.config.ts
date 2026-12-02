import { defineConfig } from "@playwright/test";

// Renders docs/images/swatch-spec.png from src/lib/assessment/swatches.ts.
// Run with `npm run swatches:sheet`. No server is needed.
export default defineConfig({
  testDir: ".",
  testMatch: "swatch-sheet.ts",
  reporter: "list",
});
