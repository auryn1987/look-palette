import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { EarlyAccessForm } from "@/components/early-access-form";
import { IllustrationNote } from "@/components/illustration-note";
import { heroSeasonalPalettes } from "@/lib/data/heroSeasonalPalettes";

export const metadata: Metadata = {
  title: { absolute: "Look Palette: Seasonal Color Palettes and Free Color Analysis" },
  description:
    "Choose clothing in colors that suit your seasonal palette. Know your season? Open its free palette guide. Not sure? Take the free self-assessment: no photo, account or email needed.",
};

const featured = new Set(["light-spring", "cool-summer", "warm-autumn", "clear-winter"]);
const clearSpring = heroSeasonalPalettes[0].subtypes[0];
const textLink = "inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 hover:decoration-2";

function ColorStrip({ colors }: { colors: string[] }) {
  return (
    <div aria-hidden="true" className="flex h-6 sm:h-8">
      {colors.map((color) => <span key={color} className="flex-1" style={{ backgroundColor: color }} />)}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="shell">
      <section className="grid items-center gap-3 pt-6 sm:gap-8 sm:pt-8 md:grid-cols-2 lg:gap-12">
        <div>
          <h1 className="text-[clamp(2.25rem,5vw,4.75rem)] leading-[1.04] font-semibold tracking-[-0.05em] text-balance">
            Find the colors that suit you
          </h1>
          <p className="mt-4 max-w-md leading-7 text-stone-700 lg:mt-6 lg:text-xl lg:leading-8">
            Explore 12 seasonal palettes or find yours with a free assessment. No photo, account or email needed.
          </p>
          <div className="mt-5 flex flex-col items-center gap-x-6 gap-y-1 sm:flex-row sm:flex-wrap lg:mt-8">
            <a className="button-primary max-sm:w-full" href="/tools/seasonal-color-analysis/quiz">
              Take the free assessment
            </a>
            <Link className={textLink} href="#choose-your-season">Browse palettes <span aria-hidden="true">↓</span></Link>
          </div>
        </div>
        <div>
          <div className="relative aspect-[4/3] md:aspect-square lg:aspect-[6/5]">
            <Image src={clearSpring.image} alt="" fill preload sizes="(min-width: 1264px) 576px, (min-width: 768px) 48vw, 100vw" className="object-cover object-[50%_35%]" />
          </div>
          <ColorStrip colors={clearSpring.bestColors} />
        </div>
      </section>

      <section id="choose-your-season" className="section-space scroll-mt-24" aria-labelledby="choose-your-season-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 sm:mb-6">
          <h2 id="choose-your-season-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">Explore by season</h2>
          <Link className={textLink} href="/palettes">All 12 guides <span aria-hidden="true">→</span></Link>
        </div>
        <ul data-audit="season-grid" className="grid grid-cols-2 gap-x-3 gap-y-6 max-[21rem]:grid-cols-1 sm:gap-5 md:grid-cols-4">
          {heroSeasonalPalettes.map((family) => {
            const portrait = family.subtypes.find((season) => featured.has(season.slug)) ?? family.subtypes[0];
            return (
              <li key={family.key}>
                <Link href={`/palettes#family-${family.key}`} className="group block">
                  <div className="relative aspect-square">
                    <Image src={portrait.slug === "cool-summer" ? "/hero/cool-summer.avif" : portrait.image} alt="" fill sizes="(min-width: 1264px) 285px, (min-width: 768px) 25vw, 50vw" className="object-cover" />
                  </div>
                  <ColorStrip colors={portrait.bestColors.slice(0, 5)} />
                  <h3 className="mt-3 text-xl font-semibold group-hover:underline sm:text-2xl">{family.name} <span aria-hidden="true">→</span></h3>
                </Link>
                <div className="flex flex-wrap gap-x-3 lg:gap-x-5">
                  {family.subtypes.map((season) => (
                    <Link key={season.slug} href={`/palettes/${season.slug}`} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
                      {season.name.split(" ")[0]}<span className="sr-only"> {family.name}</span>
                    </Link>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
        <IllustrationNote />
      </section>

      <section aria-labelledby="picker-heading" className="section-space grid items-center gap-6 border-y border-line md:grid-cols-2 lg:gap-12">
        <div className="relative aspect-[2/1] md:aspect-[3/2]">
          <Image src="/hero/hero-spring-clear.avif" fill sizes="(min-width: 1264px) 576px, (min-width: 768px) 48vw, 100vw" alt="" className="object-cover" />
        </div>
        <div>
          <h2 id="picker-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">Pick colors from a photo</h2>
          <p className="measure mt-3 leading-7 text-stone-700">Sample a shade from a favorite outfit and save it as a swatch. The picker matches colors from images, not your season.</p>
          <Link className={`${textLink} mt-2`} href="/tools/color-picker">Open the color picker <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section id="shopping-updates" tabIndex={-1} aria-labelledby="shopping-updates-heading" className="grid scroll-mt-24 items-center gap-6 pt-10 outline-none lg:grid-cols-[1fr_26rem] lg:gap-12 lg:pt-16">
        <div>
          <h2 id="shopping-updates-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">Shopping is coming soon</h2>
          <p className="measure mt-3 leading-7 text-stone-700">Want to shop for clothing in your seasonal colors? Sign up for an email when shopping opens. Joining is optional.</p>
        </div>
        <EarlyAccessForm source="home" buttonLabel="Notify me" theme="light" />
      </section>
    </div>
  );
}
