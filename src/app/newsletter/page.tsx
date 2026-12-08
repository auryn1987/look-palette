import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { NewsletterSignupForm } from "@/components/newsletter/newsletter-signup-form";
import { PageHero } from "@/components/page-hero";
import { isNewsletterEnabled } from "@/lib/newsletter/access";

export function generateMetadata(): Metadata {
  return isNewsletterEnabled()
    ? { title: "Newsletter", description: "Colour and style notes for your season, by email from Look Palette." }
    : {};
}

const issueContents = [
  "Colours to try this season, chosen for your palette",
  "How to wear your neutrals, metals and accents",
  "New palette guides and articles when they are published",
];

export default function NewsletterPage() {
  // Gated here as well as in the layout, so a production build renders
  // nothing from this page, not even in its RSC payload.
  if (!isNewsletterEnabled()) notFound();

  return (
    <div>
      <PageHero
        title="The Look Palette newsletter"
        description="Colour and style notes written for your season, by email. Free, and you can unsubscribe at any time."
        image="/hero/hero-image-seasonal-style.avif"
        tone="light"
      />
      <div className="shell section-space">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <section aria-labelledby="newsletter-contents-heading" className="space-y-5">
            <h2 id="newsletter-contents-heading" className="text-2xl font-semibold text-stone-950">
              What each issue covers
            </h2>
            <ul className="space-y-3 leading-7 text-stone-700">
              {issueContents.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" />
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
              <Link href="/tools/seasonal-color-analysis" className="font-semibold text-stone-950 underline underline-offset-4">
                Try the free self-assessment
              </Link>{" "}
              or{" "}
              <Link href="/palettes" className="font-semibold text-stone-950 underline underline-offset-4">
                browse the 12 palette guides
              </Link>
              .
            </p>
          </section>
          <section aria-labelledby="newsletter-signup-heading" className="surface rounded-4xl p-6 sm:p-8">
            <h2 id="newsletter-signup-heading" className="text-2xl font-semibold text-stone-950">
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
