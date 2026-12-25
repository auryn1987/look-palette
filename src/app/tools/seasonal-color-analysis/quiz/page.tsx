import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { QuizExitScript } from "@/components/quiz-exit-script";
import type { SeasonSummary } from "@/components/season-quiz/result-step";
import { SeasonQuiz } from "@/components/season-quiz/season-quiz";
import { TrackerFreeGuard } from "@/components/tracker-free-guard";
import { paletteDetails } from "@/lib/data/paletteDetails";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { isShopPreviewEnabled } from "@/lib/shop/access";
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

// Shown before the quiz starts; once it starts the quiz swaps it for a
// compact header (DESIGN.md, "Quiz").
const header = (
  <PageHeader
    layout="editorial"
    title="Find your season"
    description={
      <p>
        Describe your natural coloring and compare colors near your face.
      </p>
    }
    breadcrumbs={[
      { name: "Home", href: "/" },
      { name: "Seasonal Color Analysis", href: "/tools/seasonal-color-analysis" },
      { name: "Assessment" },
    ]}
  />
);

const loading = (
  <>
    {header}
    <div className="shell section-space">
      <p className="editorial text-stone-600">Loading the self-assessment…</p>
    </div>
  </>
);

export default function SeasonQuizPage() {
  return (
    <div>
      <QuizExitScript />
      <Suspense fallback={loading}>
        <TrackerFreeGuard fallback={loading} header={header}>
          <SeasonQuiz header={header} summaries={summaries} newsletterLink={isNewsletterEnabled()} shopLink={isShopPreviewEnabled()} />
        </TrackerFreeGuard>
      </Suspense>
    </div>
  );
}
