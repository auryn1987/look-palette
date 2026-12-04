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

// Files whose text is rendered on public pages. The legacy About, Privacy
// and Terms pages are read from look-palette-main at build time.
const publicFiles = [
  ...listFiles("src/app", /\.tsx$/),
  ...listFiles("src/components", /\.tsx$/),
  "look-palette-main/src/routes/about/+page.svelte",
  "look-palette-main/src/routes/privacy-policy/+page.svelte",
  "look-palette-main/src/routes/terms-and-conditions/+page.svelte",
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
];

describe("public content", () => {
  it.each(forbidden)("contains no %s", (_label, pattern) => {
    const matches = publicFiles.filter((file) =>
      pattern.test(readFileSync(path.join(root, file), "utf8")),
    );

    expect(matches).toEqual([]);
  });
});
