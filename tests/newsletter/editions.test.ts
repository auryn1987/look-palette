import { describe, expect, it } from "vitest";
import { newsletterSeasons } from "../../convex/newsletterModel";
import { type NewsletterIssue, editionKeys, missingEditions, renderSeasonalSection } from "@/lib/newsletter/editions";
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
    expect(html).toMatch(/{% else %}\n<h2>Notes for unknown<\/h2>/);
    expect(html.trimEnd().endsWith("{% endif %}")).toBe(true);
    expect(html).toContain('href="https://lookpalette.com/palettes/warm-autumn"');
  });

  it("escapes content so it can't inject HTML or template tags", () => {
    const html = renderSeasonalSection(issue());
    expect(html).toContain("&lt;well&gt; &amp; &#123;&#123; boldly &#125;&#125;");
    expect(html).not.toContain("{{ boldly }}");
  });

  it("refuses an issue with a missing edition", () => {
    const incomplete = issue();
    incomplete.editions["deep-winter"] = [];
    expect(missingEditions(incomplete)).toEqual(["deep-winter"]);
    expect(() => renderSeasonalSection(incomplete)).toThrow(/deep-winter/);
  });
});
