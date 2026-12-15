import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

function listFiles(dir: string, pattern: RegExp): string[] {
  return readdirSync(path.join(root, dir), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) =>
      path.relative(root, path.join(entry.parentPath, entry.name)),
    );
}

// Files whose text is rendered on public pages. The legacy About page is
// read from look-palette-main at build time; the Privacy Policy and Terms of
// Use come from content/legal (T14.5).
const publicFiles = [
  ...listFiles("src/app", /\.tsx$/),
  ...listFiles("src/components", /\.tsx$/),
  ...listFiles("content/blog", /\.md$/),
  ...listFiles("content/legal", /\.md$/),
  "look-palette-main/src/routes/about/+page.svelte",
];

const forbidden: Array<[string, RegExp]> = [
  ["unsubstantiated user count", /helping thousands|thousands of (people|users|customers)/i],
  ["unsubstantiated scientific claim", /science-based|the science of/i],
  ["unsubstantiated team claim", /founded by a team/i],
  ["questionnaire that does not exist", /comprehensive questionnaire/i],
  ["internal migration wording", /\bmigrat(ion|ed)\b|next\.js rebuild/i],
  ["internal implementation detail", /\bsupabase\b/i],
  ["email address with the brand name as its domain", /\w@look ?palette(?!\w|\.\w)/i],
  ["public contact address other than hey@lookpalette.com", /\b(?!hey@)[\w.+-]+@lookpalette\.com/i],
  // The assessment, palette guides and color picker are live; only shopping
  // is upcoming.
  ["assessment described as early access", /still in early access|analysis early access|early access for (personalized )?seasonal/i],
  ["generic early-access call to action", /"(Get|Join) Early Access"/],
  // The old green (#1f4a46) was replaced by the header ink site-wide.
  ["retired green colour", /-brand(-soft)?\b|#1f4a46|#d8ebe6/i],
];

// The newsletter is not launched: its pages and forms are absent from
// production (src/lib/newsletter/access.ts). Only these files may offer it,
// and each of them must check the launch gate or live behind the gated
// /newsletter layout.
const newsletterFiles = [
  /^src\/app\/newsletter\//,
  /^src\/components\/newsletter\//,
  /^src\/app\/palettes\/\[palette\]\/page\.tsx$/,
  /^src\/components\/season-quiz\/(result-step|season-quiz)\.tsx$/,
  /^src\/app\/tools\/seasonal-color-analysis\/quiz\/page\.tsx$/,
];
const newsletterOffer = /(subscribe to|sign up for|join|get) (our|the) newsletter|our newsletter|newsletter-signup-form|href="\/newsletter/i;

describe("unlaunched newsletter", () => {
  it("is offered only from gated files", () => {
    const matches = publicFiles.filter(
      (file) =>
        !newsletterFiles.some((pattern) => pattern.test(file)) &&
        newsletterOffer.test(readFileSync(path.join(root, file), "utf8")),
    );

    expect(matches).toEqual([]);
  });

  it("is rendered by pages outside /newsletter only behind the launch gate", () => {
    for (const file of [
      "src/app/palettes/[palette]/page.tsx",
      "src/app/tools/seasonal-color-analysis/quiz/page.tsx",
    ]) {
      expect(readFileSync(path.join(root, file), "utf8")).toMatch(/isNewsletterEnabled\(\)/);
    }
    // The layout and each page: vinext renders a page alongside its layout,
    // so a layout-only gate would still put the page into the RSC payload.
    for (const file of listFiles("src/app/newsletter", /^(layout|page)\.tsx$/)) {
      expect(readFileSync(path.join(root, file), "utf8"), file).toMatch(
        /if \(!isNewsletterEnabled\(\)\) notFound\(\);/,
      );
    }
  });

  it("keeps the shopping-updates waitlist separate from the newsletter", () => {
    const waitlistForm = readFileSync(path.join(root, "src/components/early-access-form.tsx"), "utf8");
    const newsletterForm = readFileSync(
      path.join(root, "src/components/newsletter/newsletter-signup-form.tsx"),
      "utf8",
    );
    expect(waitlistForm).not.toMatch(/newsletter/i);
    expect(newsletterForm).not.toContain("/api/subscribe\"");
    expect(newsletterForm).toContain("/api/newsletter/subscribe");
    // No analytics events from the newsletter form.
    expect(newsletterForm).not.toMatch(/gtag|fbq|clarity/);
  });
});

// The shop prototype (preview builds only) may link within itself; nothing
// else may link to it until shopping launches.
const shopFiles = /^src\/(app|components)\/shop\//;

describe("public content", () => {
  it.each(forbidden)("contains no %s", (_label, pattern) => {
    const matches = publicFiles.filter((file) =>
      pattern.test(readFileSync(path.join(root, file), "utf8")),
    );

    expect(matches).toEqual([]);
  });
});

// Entry points into the shop (src/components/shop/shop-links.tsx) appear only
// behind `isShopPreviewEnabled()`, decided on the server: the layout and pages
// check it and pass a boolean down to components that default to off.
const shopEntryUsers: Record<string, RegExp> = {
  "src/app/layout.tsx": /<SiteHeader shopLink=\{isShopPreviewEnabled\(\)\} \/>/,
  "src/app/palettes/[palette]/page.tsx": /\{isShopPreviewEnabled\(\) \? <ShopPalettePanel /,
  "src/app/tools/seasonal-color-analysis/quiz/page.tsx": /shopLink=\{isShopPreviewEnabled\(\)\}/,
  "src/components/site-header.tsx": /shopLink = false/,
  "src/components/season-quiz/season-quiz.tsx": /shopLink = false/,
  "src/components/season-quiz/result-step.tsx": /shopLink = false/,
};

describe("hidden shop prototype", () => {
  it("offers shop entry points only from gated files", () => {
    const users = publicFiles.filter(
      (file) =>
        !shopFiles.test(file) &&
        /shop\/shop-links["']|ShopPalettePanel|ShopSeasonLink|shopNavLink/.test(readFileSync(path.join(root, file), "utf8")),
    );
    expect(users.sort()).toEqual([
      "src/app/palettes/[palette]/page.tsx",
      "src/components/season-quiz/result-step.tsx",
      "src/components/site-header.tsx",
    ]);
    for (const [file, gate] of Object.entries(shopEntryUsers)) {
      expect(readFileSync(path.join(root, file), "utf8"), file).toMatch(gate);
    }
  });


  it("is not linked from any public page outside the prototype", () => {
    const matches = publicFiles.filter(
      (file) =>
        !shopFiles.test(file) &&
        /href=\{?["'`]\/shop\b/.test(readFileSync(path.join(root, file), "utf8")),
    );

    expect(matches).toEqual([]);
  });
});
