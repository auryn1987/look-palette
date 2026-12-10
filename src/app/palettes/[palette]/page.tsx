import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssessmentOriginBanner } from "@/components/assessment-origin-banner";
import { NewsletterSignupForm } from "@/components/newsletter/newsletter-signup-form";
import { PageHeader } from "@/components/page-header";
import { PaletteActions } from "@/components/palette-actions";
import { PaletteSizeGrid } from "@/components/palette-size-grid";
import { SwatchGrid } from "@/components/swatch-grid";
import { paletteIntros } from "@/lib/data/paletteIntros";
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

/**
 * Hair, eyes, metals and gemstones: 2 columns on mobile, 3 on tablet, 3 or 4
 * on desktop (DESIGN.md, "Image grids"). The images are square, so square
 * tiles show all of each image. On desktop every gallery uses the 4-column
 * tile size; a 3-column gallery is narrowed to match instead of stretching.
 */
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
  const headingId = `${folder}-heading`;
  // 75% of the width less a quarter gap: three tiles the size of four-column ones.
  const desktopColumns =
    items.length % 3 === 0 ? "lg:grid-cols-3 lg:max-w-[calc(75%-0.25rem)]" : "lg:grid-cols-4";

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-2xl font-semibold">{title}</h2>
      <p className="measure mt-2 leading-7 text-stone-600">{description}</p>
      <ul className={`mt-5 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4 ${desktopColumns}`}>
        {items.map((item) => (
          <li key={item}>
            {/* A neutral tint shows while the image loads (lazy-loaded). */}
            <div className="relative aspect-square overflow-hidden rounded-xl border border-black/8 bg-stone-100">
              <Image
                src={`/${folder}/${item}.avif`}
                alt={startCase(item)}
                fill
                sizes="(min-width: 1024px) 290px, (min-width: 640px) 31vw, 47vw"
                className="object-cover"
              />
            </div>
            <p className="mt-2 text-center text-sm font-medium text-stone-700">{startCase(item)}</p>
          </li>
        ))}
      </ul>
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
        These colors are generally less flattering for the {name} seasonal palette. They are included for
        reference and comparison.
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

  return (
    <div>
      {/* Reads the query in the browser, so the guide stays statically rendered. */}
      <Suspense fallback={null}>
        <AssessmentOriginBanner focusAfterDismissId="palette-heading" />
      </Suspense>
      <PageHeader
        title={detail.name}
        titleId="palette-heading"
        description={<p>{paletteIntros[palette]}</p>}
        breadcrumbs={[
          { name: "Home", href: "/" },
          { name: "Palette Guides", href: "/palettes" },
          { name: detail.name },
        ]}
        artwork={{ src: detail.image, tone: lightTextPaletteNames.has(detail.name) ? "dark" : "light" }}
      />

      {/* Same order on every screen size (DESIGN.md, "Palette page order"). */}
      <div className="shell section-space space-y-12 lg:space-y-16">
        <PaletteSizeGrid paletteName={detail.name} />
        <SwatchSection title="Best Colors" colors={detail.bestColors} label={`Best colors for ${detail.name}`} />
        <SwatchSection title="Best Neutrals" colors={detail.bestNeutrals} label={`Best neutrals for ${detail.name}`} />
        <AvoidSection name={detail.name} colors={detail.worstColors} />

        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <section aria-labelledby="description-heading">
            <p className="eyebrow text-accent">{detail.season}</p>
            <h2 id="description-heading" className="mt-2 text-2xl font-semibold">Palette Description</h2>
            <p className="measure mt-3 leading-8 text-stone-700">{detail.description}</p>
          </section>
          <section aria-labelledby="skin-heading">
            <h2 id="skin-heading" className="text-2xl font-semibold">Skin Range</h2>
            <p className="measure mt-3 leading-8 text-stone-700">{detail.skinDescription}</p>
            {/* A documented exception to the swatch grid: one strip of skin tones. */}
            <ul aria-label={`${detail.name} skin tones`} className="mt-5 grid max-w-md grid-cols-5 gap-2">
              {detail.skin.map((color) => (
                <li
                  key={color}
                  className="aspect-square rounded-lg border border-black/10"
                  style={{ backgroundColor: color }}
                >
                  <span className="sr-only">{color}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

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

        <section aria-labelledby="share-heading" className="border-t border-line pt-8">
          <h2 id="share-heading" className="text-2xl font-semibold">Share or save this palette</h2>
          <p className="measure mt-2 leading-7 text-stone-600">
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
