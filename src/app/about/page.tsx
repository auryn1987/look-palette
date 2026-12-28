import Image from "next/image";
import Link from "next/link";
import { IllustrationNote } from "@/components/illustration-note";
import { PageHeader } from "@/components/page-header";
import { getPaletteSummary } from "@/lib/site-data";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  path: "/about",
  title: { absolute: "About | Look Palette" },
  description: "How Look Palette helps you explore seasonal color and put outfits together with clothes you already own.",
});

const examples = ["clear-spring", "soft-autumn"].map((slug) => getPaletteSummary(slug)!);

const tools = [
  {
    title: "Find your season",
    href: "/tools/seasonal-color-analysis",
    text: "Compare shades and answer a few questions about your coloring. The free self-assessment suggests a season to explore. You don’t need a photo, an account or an email address.",
  },
  {
    title: "Browse the 12 palettes",
    href: "/palettes",
    text: "See each season’s colors alongside its neutrals, metals and gemstones. Save a palette on this device to keep its swatches handy when you’re getting dressed.",
  },
  {
    title: "Try Color Studio",
    href: "/tools/color-picker",
    text: "Open a photo of a favorite outfit, pick out its colors or see how close a garment is to your palette. The photo stays on your device.",
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="About Look Palette"
        path="/about"
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "About" }]}
      />
      <div className="shell space-y-10 pt-4 pb-8 sm:space-y-14 sm:pt-6">
        <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-12">
          <div className="measure space-y-4 leading-7 text-stone-700">
            <p className="text-lg leading-8 text-ink sm:text-xl">
              We built Look Palette to help you put colors together, starting with the clothes you already own.
            </p>
            <p>
              Seasonal color analysis groups shades by how warm or cool, light or dark, and bright or muted
              they are. Our free guides show you what those differences look like in an outfit.
            </p>
            <h2 className="section-title pt-3 text-ink">Two ways to wear <em>green</em></h2>
            <p>
              Take the bright teal sweater in Clear Spring. Ivory jeans keep the contrast crisp. In Soft Autumn,
              a sage jacket and taupe pants give the outfit a softer contrast.
            </p>
            <p>
              Try holding two shades of the same color near your face in daylight. Which would you reach for
              again? Your season is a starting point. There’s room in your wardrobe for both.
            </p>
          </div>
          <div>
            <div className="grid grid-cols-2 gap-3">
              {examples.map((palette) => (
                <Link
                  key={palette.slug}
                  href={`/palettes/${palette.slug}`}
                  className="group text-sm font-semibold"
                >
                  <Image
                    src={palette.image}
                    alt={palette.imageAlt}
                    width={560}
                    height={700}
                    unoptimized
                    className="h-auto w-full bg-ink-soft"
                  />
                  <span className="flex min-h-11 items-center gap-2 group-hover:underline">
                    {palette.name} <span aria-hidden="true">→</span>
                  </span>
                </Link>
              ))}
            </div>
            <IllustrationNote photos />
          </div>
        </div>

        <section aria-labelledby="tools-heading">
          <h2 id="tools-heading" className="section-title">Where to start</h2>
          <ul className="mt-5 grid gap-6 md:grid-cols-3 lg:gap-10">
            {tools.map((tool) => (
              <li key={tool.href} className="border-t border-line pt-3">
                <h3 className="card-title">
                  <Link href={tool.href} className="block min-h-11 py-2 hover:underline">
                    {tool.title}<span aria-hidden="true">&nbsp;→</span>
                  </Link>
                </h3>
                <p className="mt-2 leading-7 text-stone-700">{tool.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <p className="border-t border-line pt-6 leading-7">
          Questions about Look Palette? Read the{" "}
          <Link className="text-link" href="/faq">FAQ</Link> or{" "}
          <Link className="text-link" href="/contact">get in touch</Link>.
        </p>
      </div>
    </>
  );
}
