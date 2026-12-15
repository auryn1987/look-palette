import type { Metadata } from "next";
import { IllustrationNote } from "@/components/illustration-note";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssessmentOriginBanner } from "@/components/assessment-origin-banner";
import { ArticleCard } from "@/components/blog/article-card";
import { NewsletterSignupForm } from "@/components/newsletter/newsletter-signup-form";
import { PageHeader } from "@/components/page-header";
import { PaletteSizeGrid } from "@/components/palette-size-grid";
import { ShopPalettePanel } from "@/components/shop/shop-links";
import { SwatchGrid } from "@/components/swatch-grid";
import { getArticles } from "@/lib/blog/articles";
import { breadcrumbJsonLd, serializeJsonLd } from "@/lib/blog/structured-data";
import { paletteIntros } from "@/lib/data/paletteIntros";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { isSeasonSlug, type SeasonSlug } from "@/lib/seasons";
import { isShopPreviewEnabled } from "@/lib/shop/access";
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

  const path = `/palettes/${palette}`;
  // JPEG exports of the guide artwork (public/og/): crawlers handle AVIF poorly.
  const image = detail.image.replace(/^\/hero\/(.*)\.avif$/, "/og/$1.jpg");
  const images = [{ url: image, width: 1200, height: 630, alt: `${detail.name} palette guide` }];

  return {
    title: { absolute: detail.metaTitle },
    description: detail.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      siteName: "Look Palette",
      locale: "en_US",
      title: detail.metaTitle,
      description: detail.metaDescription,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: detail.metaTitle,
      description: detail.metaDescription,
      images: [image],
    },
  };
}

/**
 * Articles about this season, the most specific first (an article about two
 * seasons before one about all twelve). Drafts appear only where drafts do:
 * staging and local, never production.
 */
function relatedReading(slug: SeasonSlug) {
  return getArticles()
    .filter((article) => article.palettes.includes(slug))
    .map((article, index) => ({ article, index }))
    .sort((a, b) => a.article.palettes.length - b.article.palettes.length || a.index - b.index)
    .slice(0, 3)
    .map(({ article }) => article);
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
      {folder === "hair" && <IllustrationNote />}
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
      <h2 id={headingId} tabIndex={-1} className="scroll-mt-24 text-2xl font-semibold">{title}</h2>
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
    <section id="avoid" tabIndex={-1} aria-labelledby="avoid-heading" className="card scroll-mt-24 bg-white">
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

  const reading = relatedReading(palette);

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Palette Guides", path: "/palettes" },
              { name: detail.name, path: `/palettes/${palette}` },
            ]),
          ),
        }}
      />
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
      <div className="shell space-y-12 pt-4 pb-10 sm:pt-8 sm:pb-12 lg:space-y-16 lg:pb-16">
        <PaletteSizeGrid slug={palette} paletteName={detail.name} />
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
          description={`These examples include natural shades and hair dye ideas. Use your natural hair color for the self-assessment. ${detail.hairDescription}`}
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

        {reading.length > 0 ? (
          <section aria-labelledby="reading-heading">
            <h2 id="reading-heading" className="text-2xl font-semibold">Related reading</h2>
            <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {reading.map((article) => (
                <li key={article.slug}>
                  <ArticleCard article={article} headingLevel={3} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Not launched: absent from production (src/lib/shop/access.ts). */}
        {isShopPreviewEnabled() ? <ShopPalettePanel season={palette} name={detail.name} /> : null}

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
