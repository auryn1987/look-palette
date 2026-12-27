import type { Metadata } from "next";
import { IllustrationNote } from "@/components/illustration-note";
import { PageHeader } from "@/components/page-header";
import { SeasonCard } from "@/components/season-card";
import { heroSeasonalPalettes } from "@/lib/data/heroSeasonalPalettes";

export const metadata: Metadata = {
  title: "Seasonal Color Palettes",
  description:
    "Explore the full Look Palette library of Spring, Summer, Autumn, and Winter seasonal color palettes.",
};

export default function PalettesPage() {
  return (
    <div>
      <PageHeader
        title="Seasonal Color Palettes"
        description={
          <>
            <p>
              The twelve-season system adds precision to classic color analysis by pairing warmth, depth, and clarity
              into more useful palette families.
            </p>
            <IllustrationNote photos />
          </>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Palette Guides" }]}
      />
      {/* Each family is one row on desktop: its introduction, then its three
          seasons. Two columns below that, so the four cells form a square
          rather than leaving one card on its own. */}
      <div className="shell section-space space-y-10 lg:space-y-14" data-audit="season-grid">
        {heroSeasonalPalettes.map((season) => (
          <section
            key={season.key}
            id={`family-${season.key}`}
            aria-labelledby={`family-title-${season.key}`}
            className="grid scroll-mt-24 grid-cols-2 max-[19rem]:grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-4"
          >
            <div className="self-center pr-1 sm:pr-4">
              <h2 id={`family-title-${season.key}`} className="section-title">
                {season.name} <em>Palettes</em>
              </h2>
              <p className="mt-2 leading-6 text-stone-600 sm:mt-3 sm:leading-7">
                {season.description}
              </p>
            </div>
            {season.subtypes.map((palette) => (
              <SeasonCard key={palette.slug} season={palette} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
