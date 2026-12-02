import type { Metadata } from "next";
import Link from "next/link";
import { EarlyAccessForm } from "@/components/early-access-form";
import { PageHero } from "@/components/page-hero";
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

const productPreviews = [
  {
    name: "Soft camel knit",
    palette: "Warm Autumn",
    note: "Easy everyday neutrals chosen to work with rich, golden coloring.",
    colors: ["#eadcbe", "#d8997a", "#d6bc94"],
  },
  {
    name: "Berry wrap dress",
    palette: "Cool Summer",
    note: "Muted cool tones that feel polished without overpowering soft contrast.",
    colors: ["#e8a2b4", "#904c90", "#99bee3"],
  },
  {
    name: "Forest overshirt",
    palette: "Deep Autumn",
    note: "Deeper shades that echo earthy warmth and stronger natural contrast.",
    colors: ["#7b1313", "#9e7200", "#007da1"],
  },
  {
    name: "Clear blue blouse",
    palette: "Clear Spring",
    note: "Bright, fresh color picks designed to keep clear coloring looking lively.",
    colors: ["#fccd63", "#019cd9", "#ea2282"],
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
      <PageHero
        title="Find your seasonal color palette"
        description="Already know your season? Go straight to your palette. Not sure? Take our free self-assessment. It runs in your browser, with no photos, account or email needed."
        image="/hero/hero-image-seasonal-color.avif"
        tone="light"
        actions={
          <>
            <Link className="button-primary" href="#choose-your-season">
              Choose my season
            </Link>
            <a
              className="button-secondary border-stone-300! bg-white! text-stone-900!"
              href={quizHref}
            >
              Take the free assessment
            </a>
          </>
        }
      />

      <section className="shell section-space" aria-labelledby="pathways-heading">
        <h2 id="pathways-heading" className="sr-only">
          Choose how to start
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface flex flex-col rounded-4xl p-6 sm:p-8">
            <p className="eyebrow text-accent">I know my season</p>
            <h3 className="mt-3 text-3xl font-semibold text-stone-950">Go straight to your palette</h3>
            <p className="mt-4 flex-1 leading-7 text-stone-600">
              Choose from all 12 seasons to see your best colors, neutrals, metals and
              styling guidance. No questions needed.
            </p>
            <div className="mt-6">
              <Link className="button-primary" href="#choose-your-season">
                Choose my season
              </Link>
            </div>
          </div>

          <div className="surface flex flex-col rounded-4xl p-6 sm:p-8">
            <p className="eyebrow text-accent">Help me find my season</p>
            <h3 className="mt-3 text-3xl font-semibold text-stone-950">Take the free self-assessment</h3>
            <p className="mt-4 flex-1 leading-7 text-stone-600">
              Start with the quick version for a preliminary suggestion, or take the full
              version for a more considered one. Your answers stay on your device.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a className="button-primary" href={`${quizHref}?mode=quick`}>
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
        </div>
      </section>

      <section
        id="choose-your-season"
        className="shell section-space scroll-mt-24 pt-0"
        aria-labelledby="choose-your-season-heading"
      >
        <div className="mb-10 max-w-3xl">
          <p className="eyebrow text-accent">I know my season</p>
          <h2 id="choose-your-season-heading" className="mt-3 text-4xl font-semibold text-stone-950">
            Choose your season
          </h2>
          <p className="mt-4 text-lg leading-8 text-stone-600">
            The 12-season system groups palettes by warmth, depth and clarity. Pick
            yours to explore its colors and characteristics.
          </p>
        </div>
        <SeasonPicker />
      </section>

      <section className="shell section-space pt-0" aria-labelledby="how-it-works-heading">
        <div className="surface rounded-4xl px-6 py-10 sm:px-10">
          <div className="max-w-3xl">
            <p className="eyebrow text-accent">Help me find my season</p>
            <h2 id="how-it-works-heading" className="mt-3 text-4xl font-semibold text-stone-950">
              How the self-assessment works
            </h2>
            <p className="mt-4 text-lg leading-8 text-stone-600">
              Seasonal color analysis looks at how warm or cool, light or deep, and
              soft or bright your natural coloring is, and how much contrast there is
              between your features.
            </p>
          </div>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {steps.map((item) => (
              <div key={item.step} className="rounded-[1.75rem] border border-black/10 bg-white p-6">
                <p className="font-display text-5xl text-accent" aria-hidden="true">
                  {item.step}
                </p>
                <h3 className="mt-4 text-2xl font-semibold text-stone-950">{item.title}</h3>
                <p className="mt-3 leading-7 text-stone-600">{item.description}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <p className="max-w-3xl text-sm leading-7 text-stone-600">{ASSESSMENT_DISCLAIMER}</p>
            <a className="button-primary shrink-0" href={`${quizHref}?mode=quick`}>
              Start the self-assessment
            </a>
          </div>
        </div>
      </section>

      <section className="shell section-space pt-0">
        <div className="surface rounded-4xl px-6 py-10 sm:px-10">
          <div className="max-w-3xl">
            <p className="eyebrow text-accent">Coming Soon</p>
            <h2 className="mt-3 text-4xl font-semibold text-stone-950">
              Know your colors. Shop with confidence.
            </h2>
            <p className="mt-4 text-lg leading-8 text-stone-600">
              We&apos;re building Look Palette to go beyond discovering your
              season. You&apos;ll be able to explore clothing selected to complement
              your palette, making it easier to find colors that work for you.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {productPreviews.map((item) => (
              <div
                key={item.name}
                className="overflow-hidden rounded-[1.75rem] border border-black/10 bg-white"
              >
                <div className="flex h-44 items-end bg-linear-[160deg,#f8f3ea,#ede3d5] p-5">
                  <div className="w-full rounded-[1.25rem] border border-black/10 bg-white/85 p-4 backdrop-blur">
                    <p className="eyebrow text-accent">Preview</p>
                    <h3 className="mt-2 text-xl font-semibold text-stone-950">{item.name}</h3>
                    <p className="mt-2 text-sm font-medium text-stone-600">Best for {item.palette}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3" aria-hidden="true">
                  {item.colors.map((color) => (
                    <div key={color} className="h-4" style={{ backgroundColor: color }} />
                  ))}
                </div>
                <div className="p-5">
                  <p className="text-sm leading-7 text-stone-600">{item.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="early-access" className="shell section-space scroll-mt-24 pt-0">
        <div className="overflow-hidden rounded-4xl bg-ink px-6 py-10 text-white sm:px-10">
          <div className="max-w-3xl">
            <p className="eyebrow text-white/72">Early Access</p>
            <h2 className="mt-3 text-4xl font-semibold">Hear when shopping launches</h2>
            <p className="mt-4 text-lg leading-8 text-white/78">
              Optional. This list is for Look Palette&apos;s upcoming seasonal
              shopping features: we&apos;ll email you when they&apos;re ready to
              try. You don&apos;t need to join to use the free assessment or the
              palette guides.
            </p>
          </div>
          <div className="mt-8 max-w-2xl">
            <EarlyAccessForm
              source="seasonal-analysis-footer"
              buttonLabel="Get Early Access"
              placeholder="Enter your email"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
