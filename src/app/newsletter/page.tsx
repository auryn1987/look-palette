import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { NewsletterSignupForm } from "@/components/newsletter/newsletter-signup-form";
import { PageHeader } from "@/components/page-header";
import { isNewsletterEnabled } from "@/lib/newsletter/access";

export function generateMetadata(): Metadata {
  return isNewsletterEnabled()
    ? { title: "Newsletter", description: "Colour and style notes for your season, by email from Look Palette." }
    : {};
}

const issueContents = [
  "Colors to try this season, chosen for your palette",
  "How to wear your neutrals, metals and accents",
  "New palette guides and articles when they are published",
];

export default function NewsletterPage() {
  // Gated here as well as in the layout, so a production build renders
  // nothing from this page, not even in its RSC payload.
  if (!isNewsletterEnabled()) notFound();

  return (
    <div>
      <PageHeader
        title="The Look Palette newsletter"
        description="Color and style notes written for your season, by email. Free, and you can unsubscribe at any time."
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Newsletter" }]}
        stone
      />
      <div className="shell section-space">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <section aria-labelledby="newsletter-contents-heading" className="space-y-5">
            <h2 id="newsletter-contents-heading" className="section-title">
              What each issue covers
            </h2>
            <ul className="space-y-3 leading-7 text-stone-700">
              {issueContents.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 bg-ink" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="leading-7 text-stone-700">
              Everyone gets the same issue, with a section written for the season you choose. If you
              don&apos;t know your season yet, you&apos;ll get a general edition with tips for finding it.
            </p>
            <p className="leading-7 text-stone-700">
              Not sure of your season?{" "}
              <Link href="/tools/seasonal-color-analysis" className="text-link font-semibold">
                Try the free self-assessment
              </Link>{" "}
              or{" "}
              <Link href="/palettes" className="text-link font-semibold">
                browse the 12 palette guides
              </Link>
              .
            </p>
          </section>
          <section aria-labelledby="newsletter-signup-heading" className="surface p-6 sm:p-8">
            <h2 id="newsletter-signup-heading" className="section-title">
              Get the newsletter
            </h2>
            <div className="mt-6">
              <NewsletterSignupForm source="newsletter-page" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
