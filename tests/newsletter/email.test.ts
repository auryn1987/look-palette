import { describe, expect, it } from "vitest";
import { NEWSLETTER_NAME, newsletterFooter, renderIssueEmail } from "@/lib/newsletter/email";
import { issue } from "@/lib/newsletter/issues/2027-01";

describe("newsletter email", () => {
  it("refuses to render for sending without a postal address", () => {
    expect(newsletterFooter.postalAddress).toBeNull();
    expect(() => renderIssueEmail(issue)).toThrow(/postal address/);
  });

  it("has the branded header, preheader, footer and Brevo placeholders", () => {
    const html = renderIssueEmail(issue, { postalAddressPlaceholder: "[address]" });
    expect(html).toContain(NEWSLETTER_NAME);
    expect(html).toContain("January 2027");
    expect(html).toContain(issue.preheader);
    expect(html).toContain('bgcolor="#191510"');
    expect(html).toContain("[address]");
    expect(html).toContain("ABN 38 181 104 715");
    expect(html).toContain('href="{{ unsubscribe }}"');
    expect(html).toContain("#t={{ contact.LP_PREF_TOKEN }}");
    expect(html).toContain('href="https://lookpalette.com/privacy-policy"');
  });

  it("loads nothing from elsewhere: no images, fonts or stylesheets", () => {
    const html = renderIssueEmail(issue, { postalAddressPlaceholder: "[address]" });
    expect(html).not.toMatch(/<img|<link|@import|url\(|<script|<style/i);
    expect(html).not.toMatch(/src=/i);
  });
});
