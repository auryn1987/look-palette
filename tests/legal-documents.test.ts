import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyticsSuspended } from "@/lib/app-environment";
import { parseMarkdown } from "@/lib/blog/markdown";
import { formatLegalDate, getLegalDocument, type LegalSlug } from "@/lib/legal/documents";

// T14.5: the replacement Privacy Policy and Terms of Use
// (docs/legal-review/). These checks keep the retired retail template, its
// unfilled placeholders and review markers out of the published text.
const root = path.resolve(import.meta.dirname, "..");
const read = (slug: string) => readFileSync(path.join(root, "content/legal", `${slug}.md`), "utf8");
const slugs: LegalSlug[] = ["privacy-policy", "terms-of-use"];

// Phrases from the old template (purchases, accounts, delivery, unfilled
// "30" placeholders, the wrong brand) and from the old privacy policy.
const retired: Array<[string, RegExp]> = [
  ["retail purchase services", /purchase services|purchase price|listed for sale/i],
  ["payments", /paypal|credit card|payment gateway/i],
  ["returns and warranties", /returns policy|warranty claim|refund on the return/i],
  ["delivery", /delivery service/i],
  ["accounts", /registered member|preferred username|\bmember\b/i],
  ["unfilled template placeholders", /president of the 30|held in 30|if 30 have elapsed/i],
  ["old brand", /season\s+palette/i],
  ["unnamed overseas countries", /WORLDWIDE/],
  ["unused ad service", /adwords/i],
  ["broad legacy clauses", /independent legal advice|full indemnity basis|exclusive venue/i],
  ["blanket APP compliance claim", /adhere to the australian privacy principles/i],
  ["company form the operator does not have", /pty\.? ?ltd|proprietary limited/i],
];

// Draft and review markers must never be published.
const markers = /\[\[|\[(OWNER|LEGAL|CONFIRM|VERIFY|LAUNCH|OPERATIONAL)\b|TODO|TBD|reviewer note/i;

describe("legal documents", () => {
  it("are the only files in content/legal", () => {
    expect(readdirSync(path.join(root, "content/legal")).sort()).toEqual(["privacy-policy.md", "terms-of-use.md"]);
  });

  for (const slug of slugs) {
    describe(slug, () => {
      const source = read(slug);

      it("parses with the safe Markdown subset", () => {
        expect(() => parseMarkdown(source)).not.toThrow();
      });

      it("contains no draft markers or placeholders", () => {
        expect(source).not.toMatch(markers);
      });

      for (const [label, pattern] of retired) {
        it(`does not contain ${label}`, () => {
          expect(source).not.toMatch(pattern);
        });
      }

      it("identifies the operator and the contact address", () => {
        expect(source).toContain("sole trader");
        expect(source).toContain("ABN 38 181 104 715");
        expect(source).toContain("VIA VENTURES");
        expect(source).toContain("hey@lookpalette.com");
      });

      it("has a valid last-updated date", () => {
        const { lastUpdated } = getLegalDocument(slug);
        expect(lastUpdated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(formatLegalDate(lastUpdated)).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
      });
    });
  }

  it("numbers the sections in order", () => {
    for (const slug of slugs) {
      const headings = getLegalDocument(slug).blocks.filter((block) => block.type === "heading" && block.level === 2);
      const numbers = headings.map((block) =>
        block.type === "heading" && block.children[0]?.type === "text" ? Number.parseInt(block.children[0].value, 10) : NaN,
      );
      expect(numbers).toEqual(numbers.map((_, index) => index + 1));
    }
  });

  it("keeps the privacy commitments the audit verified", () => {
    const privacy = read("privacy-policy");
    expect(privacy).toMatch(/answers are scored by code running in your web\s+browser/);
    expect(privacy).toMatch(/image\s+is not uploaded to Look Palette/);
    expect(privacy).toMatch(/does \*\*not\*\* sign you up for a newsletter/);
    expect(privacy).toMatch(/stored in the\s+\*\*United States\*\*/);
  });

  it("describes analytics as optional exactly when the site offers them", () => {
    const privacy = read("privacy-policy");
    expect(/### 3\.4 If you allow analytics/.test(privacy)).toBe(!analyticsSuspended);
    expect(privacy).toMatch(/Analytics never run on the self-assessment/);
    expect(privacy).not.toMatch(/not currently use\s+analytics/);
  });

  it("preserves non-excludable consumer rights in the Terms of Use", () => {
    expect(read("terms-of-use")).toMatch(/Australian Consumer Law/);
  });

  it("formats dates in American English", () => {
    expect(formatLegalDate("2026-12-11")).toBe("December 11, 2026");
  });
});
