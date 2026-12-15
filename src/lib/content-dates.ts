/**
 * When each page's content last changed meaningfully (YYYY-MM-DD), for the
 * sitemap's `lastModified`. Update the date in the same PR as a real content
 * change: new or corrected text, images or data. Never the build date, and
 * not for code-only changes such as styling or refactors.
 */
export const pageContentDates = {
  "": "2026-12-14",
  "/about": "2026-12-10",
  "/contact": "2026-12-10",
  "/faq": "2026-12-15",
  "/palettes": "2026-12-14",
  "/privacy-policy": "2026-12-13",
  "/terms-and-conditions": "2026-12-13",
  "/tools": "2026-12-13",
  "/tools/color-picker": "2026-12-13",
  "/tools/seasonal-color-analysis": "2026-12-14",
} as const;

export type ContentRoute = keyof typeof pageContentDates;

/** The palette guides' shared data (`paletteDetails`, `paletteIntros`). */
export const paletteGuidesContentDate = "2026-12-14";
