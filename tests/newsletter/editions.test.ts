import { describe, expect, it } from "vitest";
import { newsletterSeasons } from "../../convex/newsletterModel";
import { type NewsletterIssue, editionKeys, missingEditions, renderSeasonalSection } from "@/lib/newsletter/editions";
import { paletteDetails } from "@/lib/data/paletteDetails";
import { seasonSlugs } from "@/lib/seasons";

function issue(): NewsletterIssue {
  const editions = Object.fromEntries(
    editionKeys.map((key) => [
      key,
      [{ kind: "editorial" as const, heading: `Notes for ${key}`, paragraphs: [`Wear ${key} <well> & {{ boldly }}`], link: { label: "Guide", path: `/palettes/${key}` as const } }],
    ]),
  ) as unknown as NewsletterIssue["editions"];
  return {
    issueId: "2027-01",
    subject: "January colour notes",
    preheader: "Your season this month",
    intro: { kind: "editorial", heading: "Hello", paragraphs: ["Intro"] },
    editions,
  };
}

describe("seasonal newsletter editions", () => {
  it("covers exactly the 12 site seasons plus unknown", () => {
    expect(editionKeys).toHaveLength(13);
    expect([...newsletterSeasons]).toEqual([...seasonSlugs]);
    expect(editionKeys).toContain("unknown");
  });

  it("renders one conditional section with a branch per season and an unknown fallback", () => {
    const html = renderSeasonalSection(issue());
    for (const season of newsletterSeasons) {
      expect(html).toContain(`contact.SEASON == "${season}" %}`);
      expect(html).toContain(`Notes for ${season}`);
    }
    expect(html.match(/{% if /g)).toHaveLength(1);
    expect(html.match(/{% elif /g)).toHaveLength(11);
    expect(html).toMatch(/{% else %}\n<h2[^>]*>Notes for unknown<\/h2>/);
    expect(html.trimEnd().endsWith("{% endif %}")).toBe(true);
    expect(html).toContain('href="https://lookpalette.com/palettes/warm-autumn"');
  });

  it("escapes content so it can't inject HTML or template tags", () => {
    const html = renderSeasonalSection(issue());
    expect(html).toContain("&lt;well&gt; &amp; &#123;&#123; boldly &#125;&#125;");
    expect(html).not.toContain("{{ boldly }}");
  });

  it("opens each season's edition with its palette strip, and the guide link as a button", () => {
    const html = renderSeasonalSection(issue());
    const branches = html.split(/{% (?:if|elif|else)[^%]*%}/).slice(1);
    newsletterSeasons.forEach((season, index) => {
      const branch = branches[index];
      expect(branch.indexOf(`Your palette: ${paletteDetails[season].name}`), season).toBeGreaterThanOrEqual(0);
      for (const hex of paletteDetails[season].bestColors) expect(branch, `${season} ${hex}`).toContain(`bgcolor="${hex}"`);
      expect(branch).toMatch(/<td bgcolor="#191510"[^>]*><a href="https:\/\/lookpalette.com\/palettes\//);
    });
    expect(branches[12]).not.toContain("Your palette:");
  });

  it("renders swatches as HTML cells, not images", () => {
    const withSwatches = issue();
    withSwatches.editions["soft-autumn"][0] = { ...withSwatches.editions["soft-autumn"][0], swatches: [{ name: "Muted plum", hex: "#754475" }] } as never;
    const html = renderSeasonalSection(withSwatches);
    expect(html).toContain("background-color:#754475");
    expect(html).toContain(">Muted plum</div>");
    expect(html).not.toMatch(/<img|url\(/);
  });

  it("refuses an issue with a missing edition", () => {
    const incomplete = issue();
    incomplete.editions["deep-winter"] = [];
    expect(missingEditions(incomplete)).toEqual(["deep-winter"]);
    expect(() => renderSeasonalSection(incomplete)).toThrow(/deep-winter/);
  });
});
