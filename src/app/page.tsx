import type { Metadata } from "next";
import Link from "next/link";
import { EarlyAccessForm } from "@/components/early-access-form";
import { MarketingHero } from "@/components/marketing-hero";
import { SeasonPicker } from "@/components/season-picker";

export const metadata: Metadata = {
  title: { absolute: "Look Palette: Seasonal Color Palettes and Free Color Analysis" },
  description:
    "Choose clothing in colors that suit your seasonal palette. Know your season? Open its free palette guide. Not sure? Take the free self-assessment: no photo, account or email needed.",
};

// Plain <a>, not <Link>: a full page load means the quiz starts in a document
// without analytics (see TrackerFreeGuard).
const quizHref = "/tools/seasonal-color-analysis/quiz";

const availableNow = [
  {
    title: "Free self-assessment",
    description:
      "Answer questions about your natural coloring and compare color sets near your face to get a suggested season. No photo, account or email needed.",
    href: "/tools/seasonal-color-analysis",
    linkLabel: "How the assessment works",
  },
  {
    title: "12 palette guides",
    description:
      "Each season's best colors, neutrals and metals, with the hair, eye and skin characteristics behind them.",
    href: "/palettes",
    linkLabel: "Browse the palette guides",
  },
  {
    title: "Image color picker",
    description:
      "Sample exact colors from your own photos, screenshots or inspiration images and export them as swatches. It picks colors from an image; it doesn't work out your season.",
    href: "/tools/color-picker",
    linkLabel: "Open the color picker",
  },
] as const;

export default function HomePage() {
  return (
    <div>
      <MarketingHero
        image="/hero/hero-spring-clear.avif"
        title="Discover the colors that look best on you"
        description="Look Palette helps you choose clothing in colors that suit your seasonal palette. Start with the season you already know, or find it with our free self-assessment."
      >
        <div className="mt-4 grid gap-2.5 sm:mt-8 sm:gap-4 md:grid-cols-2">
          <section
            aria-labelledby="path-known-season"
            className="flex flex-col rounded-[1.25rem] bg-white px-4 py-3.5 sm:rounded-3xl sm:p-6"
          >
            <h2 id="path-known-season" className="text-xl font-semibold text-stone-950 sm:text-2xl">
              I know my season
            </h2>
            <p className="mt-1.5 flex-1 leading-6 text-stone-600 sm:mt-2 sm:leading-7">
              Pick from all 12 seasons and open your palette guide straight away.
              No quiz, account or email needed.
            </p>
            <Link className="button-primary mt-3 text-base! sm:mt-5" href="#choose-your-season">
              Choose my season
            </Link>
          </section>

          <section
            aria-labelledby="path-find-season"
            className="flex flex-col rounded-[1.25rem] bg-white px-4 py-3.5 sm:rounded-3xl sm:p-6"
          >
            <h2 id="path-find-season" className="text-xl font-semibold text-stone-950 sm:text-2xl">
              Find my season
            </h2>
            <p className="mt-1.5 flex-1 leading-6 text-stone-600 sm:mt-2 sm:leading-7">
              Take the free self-assessment, available now. No photo needed:
              answer 7 or 14 questions in your browser for a suggested season
              and its palette guide.
            </p>
            <a className="button-primary mt-3 text-base! sm:mt-5" href={quizHref}>
              Take the free assessment
            </a>
          </section>
        </div>
      </MarketingHero>

      <section
        id="choose-your-season"
        className="shell section-space scroll-mt-24"
        aria-labelledby="choose-your-season-heading"
      >
        <div className="mb-6 sm:mb-8">
          <p className="eyebrow text-accent">I know my season</p>
          <h2 id="choose-your-season-heading" className="mt-2 text-3xl font-semibold text-stone-950 sm:mt-3 sm:text-4xl">
            Choose your season
          </h2>
          <p className="measure mt-3 text-base leading-7 text-stone-600 sm:mt-4 sm:text-lg sm:leading-8">
            The 12-season system groups palettes by warmth, depth and clarity.
            Pick yours to open its palette guide. Not sure?{" "}
            <a className="font-semibold text-ink underline underline-offset-4" href={quizHref}>
              Find it with the free assessment
            </a>
            .
          </p>
        </div>
        <SeasonPicker />
      </section>

      {/* One level of cards: the section is a heading and a list, not a
          panel around more panels (DESIGN.md, "Cards and nesting"). */}
      <section className="shell pb-10 sm:pb-12 lg:pb-16" aria-labelledby="available-now-heading">
        <p className="eyebrow text-accent">Free to use today</p>
        <h2 id="available-now-heading" className="mt-2 text-3xl font-semibold text-stone-950 sm:mt-3 sm:text-4xl">
          Available now
        </h2>
        <ul className="mt-6 grid gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3">
          {availableNow.map((item) => (
            <li key={item.href} className="card flex flex-col">
              <h3 className="text-xl font-semibold text-stone-950 sm:text-2xl">{item.title}</h3>
              <p className="mt-2 flex-1 leading-7 text-stone-600 sm:mt-3">{item.description}</p>
              <p className="mt-2 text-sm font-semibold text-ink sm:mt-3">
                <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" href={item.href}>
                  {item.linkLabel} -&gt;
                </Link>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="shopping-updates"
        // Focus target for the footer's link to this form (FooterSignup).
        tabIndex={-1}
        className="shell scroll-mt-24 pb-10 outline-none sm:pb-12 lg:pb-16"
        aria-labelledby="shopping-updates-heading"
      >
        {/* Desktop: the explanation on the left, the form on the right. */}
        <div className="overflow-hidden rounded-[1.25rem] bg-ink px-4 py-8 text-white sm:px-10 sm:py-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-12">
          <div className="measure">
            <p className="eyebrow text-white/72">In development</p>
            <h2 id="shopping-updates-heading" className="mt-2 text-3xl font-semibold sm:mt-3 sm:text-4xl">
              Shopping for your palette is coming
            </h2>
            <p className="mt-4 text-base leading-7 text-white/78 sm:text-lg sm:leading-8">
              We&apos;re building a way to browse clothing in colors that suit
              your season, starting from any of the 12 seasons, with no
              assessment needed. It isn&apos;t available yet.
            </p>
            <p className="mt-4 leading-7 text-white/78">
              Optional: leave your email and we&apos;ll let you know when
              seasonal shopping is ready to try. You don&apos;t need to join to
              use the assessment, palette guides or color picker.
            </p>
          </div>
          <div className="mt-6 max-w-2xl sm:mt-8 lg:mt-0">
            <EarlyAccessForm source="home" buttonLabel="Notify me" />
          </div>
        </div>
      </section>
    </div>
  );
}
