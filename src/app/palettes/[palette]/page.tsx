import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssessmentOriginBanner } from "@/components/assessment-origin-banner";
import { NewsletterSignupForm } from "@/components/newsletter/newsletter-signup-form";
import { PaletteActions } from "@/components/palette-actions";
import { PaletteSizeGrid } from "@/components/palette-size-grid";
import { SwatchGrid } from "@/components/swatch-grid";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { isSeasonSlug } from "@/lib/seasons";
import { allPaletteSummaries, getPaletteDetail } from "@/lib/site-data";
import { startCase } from "@/lib/utils";

const lightTextPaletteNames = new Set([
  "Deep Winter",
  "Clear Winter",
  "Warm Autumn",
  "Warm Spring",
  "Cool Summer",
  "Cool Winter",
]);

export async function generateStaticParams() {
  return allPaletteSummaries.map((palette) => ({ palette: palette.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ palette: string }>;
}): Promise<Metadata> {
  const { palette } = await params;
  const detail = getPaletteDetail(palette);

  if (!detail) {
    return {};
  }

  return {
    title: { absolute: detail.metaTitle },
    description: detail.metaDescription,
  };
}

function ResourceGrid({
  title,
  description,
  folder,
  items,
}: {
  title: string;
  description: string;
  folder: string;
  items: string[];
}) {
  const desktopColumns = items.length >= 6 ? "lg:grid-cols-3" : "lg:grid-cols-4";

  return (
    <section className="surface rounded-4xl p-6 sm:p-8">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mt-3 leading-7 text-stone-600">{description}</p>
      <div className={`mt-6 grid gap-4 sm:grid-cols-2 ${desktopColumns}`}>
        {items.map((item) => (
          <div
            key={item}
            className="overflow-hidden rounded-3xl border border-black/8 bg-white"
          >
            <div className="relative aspect-square">
              <Image
                src={`/${folder}/${item}.avif`}
                alt={startCase(item)}
                fill
                sizes="(min-width: 1024px) 22vw, (min-width: 640px) 42vw, 100vw"
                className="object-cover"
              />
            </div>
            <p className="px-4 py-3 text-center text-sm font-medium text-stone-700">
              {startCase(item)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SwatchSection({
  title,
  colors,
  label,
}: {
  title: string;
  colors: readonly string[];
  label: string;
}) {
  const headingId = `${title.toLowerCase().replace(/\s+/g, "-")}-heading`;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-2xl font-semibold">{title}</h2>
      <div className="mt-4">
        <SwatchGrid colors={colors} label={label} />
      </div>
    </section>
  );
}

/**
 * Colors to avoid are set apart by their surroundings, never by changing the
 * swatches (DESIGN.md, "Swatch grids"): a label, a heading, an explanation
 * and a bordered neutral panel.
 */
function AvoidSection({ name, colors }: { name: string; colors: readonly string[] }) {
  return (
    <section aria-labelledby="avoid-heading" className="card bg-white">
      <p className="inline-flex items-center rounded-full border border-stone-400 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.14em] text-stone-800">
        Avoid
      </p>
      <h2 id="avoid-heading" className="mt-3 text-2xl font-semibold">Colors to Avoid</h2>
      <p className="measure mt-1 text-stone-600">
        Not recommended for {name}: these shades tend to clash with {name}{" "}
        coloring. They&apos;re shown for reference only.
      </p>
      <div className="mt-4">
        <SwatchGrid colors={colors} label={`Colors to avoid for ${name}, ${colors.length} colors`} />
      </div>
    </section>
  );
}

export default async function PaletteDetailPage({
  params,
}: {
  params: Promise<{ palette: string }>;
}) {
  const { palette } = await params;
  const detail = getPaletteDetail(palette);

  if (!detail || !isSeasonSlug(palette)) {
    notFound();
  }

  const useLightHeaderText = lightTextPaletteNames.has(detail.name);

  return (
    <div>
      {/* Reads the query in the browser, so the guide stays statically rendered. */}
      <Suspense fallback={null}>
        <AssessmentOriginBanner focusAfterDismissId="palette-heading" />
      </Suspense>
      <header className="relative overflow-hidden border-b border-black/10 bg-stone-950">
        <div className="absolute inset-0">
          <Image
            src={detail.image}
            alt={detail.name}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div
            className={
              useLightHeaderText
                ? "absolute inset-0 bg-linear-to-r from-black/70 via-black/40 to-black/15"
                : "absolute inset-0 bg-linear-to-r from-white/72 via-white/44 to-white/16"
            }
          />
        </div>
        <div className="shell relative py-12 sm:py-24">
          {/* The panel keeps the text readable over any part of the photo
              (WCAG 1.4.3): at least 5.7:1 even over pure white or black. */}
          <div
            className={`max-w-4xl rounded-4xl p-6 backdrop-blur-sm sm:p-8 ${
              useLightHeaderText ? "bg-black/60" : "bg-white/85"
            }`}
          >
            <h1
              id="palette-heading"
              tabIndex={-1}
              className={`max-w-5xl outline-none text-balance text-5xl font-semibold sm:text-6xl ${
                useLightHeaderText ? "text-white" : "text-black"
              }`}
            >
              {detail.name}
            </h1>
            <p
              className={`mt-4 max-w-4xl text-xl ${
                useLightHeaderText ? "text-white" : "text-black"
              }`}
            >
              {detail.subtitle}
            </p>
            <p
              className={`mt-5 max-w-5xl text-lg leading-8 ${
                useLightHeaderText ? "text-white" : "text-stone-900"
              }`}
            >
              {detail.description}
            </p>
          </div>
        </div>
      </header>

      <div className="shell section-space space-y-8">
        <section aria-labelledby="share-heading" className="surface rounded-4xl p-6 sm:p-8">
          <h2 id="share-heading" className="text-2xl font-semibold">Share or save this palette</h2>
          <p className="mt-2 leading-7 text-stone-600">
            Links go straight to this guide. The image is created on your device.
          </p>
          <PaletteActions
            className="mt-4"
            slug={palette}
            name={detail.name}
            subtitle={detail.subtitle}
            bestColors={detail.bestColors}
            bestNeutrals={detail.bestNeutrals}
          />
        </section>
        <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="surface rounded-4xl p-6 sm:p-8">
            <p className="eyebrow text-accent">{detail.season}</p>
            <h2 className="mt-2 text-2xl font-semibold">Palette Description</h2>
            <p className="mt-4 leading-8 text-stone-600">{detail.description}</p>
          </div>
          <div className="surface rounded-4xl p-6 sm:p-8">
            <h2 className="text-2xl font-semibold">Skin Range</h2>
            <p className="mt-4 leading-8 text-stone-600">{detail.skinDescription}</p>
            <div className="mt-6 grid grid-cols-5 gap-2">
              {detail.skin.map((color) => (
                <div
                  key={color}
                  className="aspect-square rounded-2xl border border-black/8"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </section>

        <ResourceGrid
          title="Hair"
          description={detail.hairDescription}
          folder="hair"
          items={detail.hair}
        />
        <ResourceGrid
          title="Eyes"
          description={detail.eyesDescription}
          folder="eyes"
          items={detail.eyes}
        />
        <ResourceGrid
          title="Metals"
          description={detail.metalDescription}
          folder="metal"
          items={detail.metal}
        />
        <ResourceGrid
          title="Gemstones"
          description={
            detail.gemstonesDescription || "Recommended gemstones for this palette."
          }
          folder="gemstones"
          items={detail.gemstones}
        />

        <PaletteSizeGrid paletteName={detail.name} />
        <SwatchSection title="Best Colors" colors={detail.bestColors} label={`Best colors for ${detail.name}`} />
        <SwatchSection title="Best Neutrals" colors={detail.bestNeutrals} label={`Best neutrals for ${detail.name}`} />
        <AvoidSection name={detail.name} colors={detail.worstColors} />

        {/* Not launched: absent from production (src/lib/newsletter/access.ts). */}
        {isNewsletterEnabled() ? (
          <section
            aria-labelledby="newsletter-heading"
            className="surface grid gap-8 rounded-4xl p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr]"
            data-testid="palette-newsletter"
          >
            <div>
              <p className="eyebrow text-stone-600">Newsletter</p>
              <h2 id="newsletter-heading" className="mt-2 text-2xl font-semibold">
                {detail.name} colour notes by email
              </h2>
              <p className="mt-3 leading-7 text-stone-600">
                Ideas for wearing this palette, sent occasionally. We&apos;ve selected {detail.name}; change
                it if you&apos;re a different season or still finding out.
              </p>
            </div>
            <NewsletterSignupForm source="palette-guide" defaultSeason={palette} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
