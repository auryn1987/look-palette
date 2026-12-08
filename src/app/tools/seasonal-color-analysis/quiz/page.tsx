import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import { QuizExitScript } from "@/components/quiz-exit-script";
import type { SeasonSummary } from "@/components/season-quiz/result-step";
import { SeasonQuiz } from "@/components/season-quiz/season-quiz";
import { TrackerFreeGuard } from "@/components/tracker-free-guard";
import { paletteDetails } from "@/lib/data/paletteDetails";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { type SeasonSlug, seasonSlugs } from "@/lib/seasons";

export const metadata: Metadata = {
  title: "Seasonal Color Self-Assessment",
  description:
    "A free self-assessment that suggests your seasonal color palette. It runs in your browser: no photos, account or email needed.",
  // The landing page is the canonical, indexable page for this topic.
  robots: { index: false, follow: true },
};

// Only the few fields the result needs, so the full palette guide data stays
// out of the client bundle.
const summaries = {} as Record<SeasonSlug, SeasonSummary>;
for (const slug of seasonSlugs) {
  const { subtitle, bestColors, bestNeutrals } = paletteDetails[slug];
  summaries[slug] = { subtitle, bestColors, bestNeutrals };
}

const loading = <p className="text-stone-600">Loading the self-assessment…</p>;

export default function SeasonQuizPage() {
  return (
    <div>
      <QuizExitScript />
      <PageHero
        title="Find your season"
        description="Answer a few questions about your natural coloring and compare color sets near your face. Free, and your answers stay on your device."
        image="/hero/hero-image-seasonal-color.avif"
        tone="light"
      />
      <div className="shell section-space">
        <Suspense fallback={loading}>
          <TrackerFreeGuard fallback={loading}>
            <SeasonQuiz summaries={summaries} newsletterLink={isNewsletterEnabled()} />
          </TrackerFreeGuard>
        </Suspense>
      </div>
    </div>
  );
}
