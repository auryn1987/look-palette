import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { seasonFamilies, seasonSlugs, seasons } from "@/lib/seasons";
import { getSeasonPalette } from "@/lib/seasons/palette";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { shopSeasonPath } from "@/lib/shop/paths";

export function generateMetadata(): Metadata {
  return isShopPreviewEnabled() ? { title: "Shop your palette (preview)" } : {};
}

const familyNames = { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" } as const;

/** "I know my season": straight to shopping, no questions, account or email. */
export default function ShopIndexPage() {
  if (!isShopPreviewEnabled()) notFound();

  return (
    <div className="shell py-10 sm:py-14">
      <p className="eyebrow text-accent">Shop your palette</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold text-balance sm:text-5xl">
        Clothes in your seasonal colours
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-stone-700">
        Choose your season to see clothing in colours from its palette. Each product is shown in the colourway that
        suits the season, never just any colour it comes in.
      </p>
      <p className="mt-4 text-stone-700">
        Not sure of your season?{" "}
        <span className="text-brand">
          <Link className="font-semibold underline underline-offset-4" href="/tools/seasonal-color-analysis">
            Find it with the free colour assessment
          </Link>
        </span>
        .
      </p>

      <div className="mt-10 space-y-10">
        {seasonFamilies.map((family) => (
          <section key={family} aria-labelledby={`shop-family-${family}`}>
            <h2 id={`shop-family-${family}`} className="eyebrow text-accent">
              {familyNames[family]}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {seasonSlugs
                .filter((slug) => seasons[slug].family === family)
                .map((slug) => (
                  <li key={slug}>
                    <Link
                      href={shopSeasonPath(slug)}
                      className="surface block overflow-hidden rounded-3xl transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                    >
                      <span className="grid grid-cols-5" aria-hidden="true">
                        {getSeasonPalette(slug).bestColors.slice(0, 5).map((hex) => (
                          <span key={hex} className="h-10" style={{ backgroundColor: hex }} />
                        ))}
                      </span>
                      <span className="block p-5 text-lg font-semibold">Shop {seasons[slug].name}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
