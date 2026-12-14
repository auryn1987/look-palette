import type { Metadata } from "next";
import { IllustrationNote } from "@/components/illustration-note";
import Link from "next/link";
import { EarlyAccessForm } from "@/components/early-access-form";
import { PageHeader } from "@/components/page-header";
import { SeasonPicker } from "@/components/season-picker";
import { ASSESSMENT_DISCLAIMER } from "@/components/season-quiz/copy";

const steps = [
  {
    step: "01",
    title: "Describe your natural coloring",
    description:
      "Answer simple questions about your hair, eyes and skin undertone. Every question has a “Not sure” option.",
  },
  {
    step: "02",
    title: "Compare colors near your face",
    description:
      "Hold pairs of color sets near your face in daylight and choose the one that makes your skin look clearer and more even.",
  },
  {
    step: "03",
    title: "See your suggested season",
    description:
      "Get a suggested season with close alternatives, an explanation of your warm or cool, light or deep and soft or bright characteristics, and a link to its palette guide.",
  },
] as const;

export const metadata: Metadata = {
  title: "Free Seasonal Color Analysis",
  description:
    "Find your seasonal color palette. Choose your season if you already know it, or take Look Palette's free self-assessment. No photos, account or email needed.",
};

// Plain <a>, not <Link>: a full page load means the quiz starts in a document
// without analytics (see TrackerFreeGuard).
const quizHref = "/tools/seasonal-color-analysis/quiz";

export default function SeasonalColorAnalysisPage() {
  return (
    <div>
      <PageHeader
        title="Find your seasonal color palette"
        description={
          <p>
            Not sure of your season? Take our free self-assessment. It runs in your browser, with no photos,
            account or email needed. Already know it? Go straight to your palette.
          </p>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Tools", href: "/tools" }, { name: "Seasonal Color Analysis" }]}
      />

      {/* The two ways to start, straight after the header: the start buttons
          appear once, here (DESIGN.md, "Layout principles"). */}
      <section className="shell pt-6 pb-10 sm:pt-8 sm:pb-12 lg:pb-16" aria-labelledby="pathways-heading">
        <h2 id="pathways-heading" className="sr-only">
          Choose how to start
        </h2>
        <div className="grid gap-3 sm:gap-5 lg:grid-cols-2">
          {/* This page's own task, the self-assessment, comes first; visitors
              who know their season have the card beside it (below on a
              phone) and the full season list further down. */}
          <div className="card flex flex-col">
            <p className="eyebrow text-accent">Help me find my season</p>
            <h3 className="mt-2 text-2xl font-semibold text-stone-950 sm:mt-3 sm:text-3xl">Take the free self-assessment</h3>
            <p className="mt-3 flex-1 leading-7 text-stone-600 sm:mt-4">
              Start with the quick version for a preliminary suggestion, or take the full
              version for a more considered one. Your answers stay on your device.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row">
              <a className="button-primary" href={`${quizHref}?mode=quick`} data-audit="assessment-start">
                Quick: 7 questions
              </a>
              <a
                className="button-secondary border-stone-300! bg-white! text-stone-900!"
                href={`${quizHref}?mode=full`}
              >
                Full: 14 questions
              </a>
            </div>
          </div>
          <div className="card flex flex-col">
            <p className="eyebrow text-accent">I know my season</p>
            <h3 className="mt-2 text-2xl font-semibold text-stone-950 sm:mt-3 sm:text-3xl">Go straight to your palette</h3>
            <p className="mt-3 flex-1 leading-7 text-stone-600 sm:mt-4">
              Choose from all 12 seasons to see your best colors, neutrals, metals and
              styling guidance. No questions needed.
            </p>
            <div className="mt-5 sm:mt-6">
              <Link className="button-primary" href="#choose-your-season">
                Choose my season
              </Link>
            </div>
          </div>

        </div>
      </section>

      <section
        id="choose-your-season"
        className="shell scroll-mt-24 pb-10 sm:pb-12 lg:pb-16"
        aria-labelledby="choose-your-season-heading"
      >
        <div className="mb-6 sm:mb-8">
          <p className="eyebrow text-accent">I know my season</p>
          <h2 id="choose-your-season-heading" className="mt-2 text-3xl font-semibold text-stone-950 sm:mt-3 sm:text-4xl">
            Choose your season
          </h2>
          <p className="measure mt-3 text-base leading-7 text-stone-600 sm:mt-4 sm:text-lg sm:leading-8">
            The 12-season system groups palettes by warmth, depth and clarity. Pick
            yours to explore its colors and characteristics.
          </p>
          <IllustrationNote />
        </div>
        <SeasonPicker />
      </section>

      {/* A heading and one level of cards, not cards inside a panel. */}
      <section className="shell pb-10 sm:pb-12 lg:pb-16" aria-labelledby="how-it-works-heading">
        <p className="eyebrow text-accent">Help me find my season</p>
        <h2 id="how-it-works-heading" className="mt-2 text-3xl font-semibold text-stone-950 sm:mt-3 sm:text-4xl">
          How the self-assessment works
        </h2>
        <p className="measure mt-3 text-base leading-7 text-stone-600 sm:mt-4 sm:text-lg sm:leading-8">
          Seasonal color analysis looks at how warm or cool, light or deep, and
          soft or bright your natural coloring is, and how much contrast there is
          between your features.
        </p>
        <ol className="mt-6 grid gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3">
          {steps.map((item) => (
            <li key={item.step} className="card">
              <p className="font-display text-4xl text-accent sm:text-5xl" aria-hidden="true">
                {item.step}
              </p>
              <h3 className="mt-3 text-xl font-semibold text-stone-950 sm:mt-4 sm:text-2xl">{item.title}</h3>
              <p className="mt-2 leading-7 text-stone-600 sm:mt-3">{item.description}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-col gap-4 sm:mt-8 lg:flex-row lg:items-center lg:justify-between">
          <p className="measure text-sm leading-7 text-stone-600">{ASSESSMENT_DISCLAIMER}</p>
          <a className="button-primary shrink-0" href={`${quizHref}?mode=quick`}>
            Start quick assessment
          </a>
        </div>
      </section>

      <section
        id="early-access"
        // Focus target for the footer's link to this form (FooterSignup).
        tabIndex={-1}
        className="shell scroll-mt-24 pb-10 outline-none sm:pb-12 lg:pb-16"
        aria-labelledby="early-access-heading"
      >
        {/* Desktop: the explanation on the left, the form on the right. */}
        <div className="overflow-hidden rounded-[1.25rem] bg-ink px-4 py-8 text-white sm:px-10 sm:py-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-12">
          <div className="measure">
            <p className="eyebrow text-white/72">In development</p>
            <h2 id="early-access-heading" className="mt-2 text-3xl font-semibold sm:mt-3 sm:text-4xl">
              Hear when shopping launches
            </h2>
            <p className="mt-4 text-base leading-7 text-white/78 sm:text-lg sm:leading-8">
              We&apos;re building a way to browse clothing in colors that suit
              your season. It isn&apos;t available yet.
            </p>
            <p className="mt-4 leading-7 text-white/78">
              Optional. This list is for Look Palette&apos;s upcoming seasonal
              shopping features: we&apos;ll email you when they&apos;re ready to
              try. You don&apos;t need to join to use the free assessment or the
              palette guides.
            </p>
          </div>
          <div className="mt-6 max-w-2xl sm:mt-8 lg:mt-0">
            <EarlyAccessForm
              source="seasonal-analysis-footer"
              buttonLabel="Notify me"
              placeholder="Enter your email"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
