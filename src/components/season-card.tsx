import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface SeasonCardData {
  name: string;
  slug: string;
  image: string;
  imageAlt: string;
  shortDescription: string;
  bestColors: readonly string[];
}

/**
 * A season in a card grid (DESIGN.md, "Image grids"). Mobile shows the
 * portrait, a colour strip and the name; the description appears from tablet
 * up. The name is the card's only link, stretched over the whole card, so
 * there is one tab stop and nothing interactive nested inside it. Its
 * accessible name is "View the <season> palette".
 */
export function SeasonCard({
  season,
  family,
  headingLevel: Heading = "h3",
}: {
  season: SeasonCardData;
  /** Shown above the name when the grid isn't grouped by family. */
  family?: string;
  headingLevel?: "h3" | "h4";
}) {
  // Static width variants also work when the Cloudflare build disables the Next optimizer.
  const srcSet = [240, 384, 560]
    .map((width) => `${season.image.replace("-560.avif", `-${width}.avif`)} ${width}w`)
    .join(", ");
  const sizes = family
    ? "(min-width: 1660px) 496px, (min-width: 640px) calc((92vw - 40px) / 3), calc(46vw - 6px)"
    : "(min-width: 1660px) 367px, (min-width: 1024px) calc(23vw - 15px), (min-width: 640px) calc(46vw - 10px), calc(46vw - 6px)";
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden",
        "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-ink",
      )}
    >
      <picture className="block aspect-[4/5] bg-stone-100">
        <source type="image/avif" srcSet={srcSet} sizes={sizes} />
        <Image
          src={season.image}
          alt={season.imageAlt}
          width={560}
          height={700}
          unoptimized
          loading="lazy"
          className="h-auto w-full"
        />
      </picture>
      <div className="flex h-4 sm:h-5" aria-hidden="true">
        {season.bestColors.slice(0, 5).map((color) => (
          <div key={color} className="flex-1" style={{ backgroundColor: color }} />
        ))}
      </div>
      <div className="flex flex-1 flex-col pt-3 sm:pt-4">
        {family ? <p className="eyebrow text-accent">{family}</p> : null}
        <Heading className={cn("card-title group-hover:underline underline-offset-4", family && "mt-1")}>
          <Link
            href={`/palettes/${season.slug}`}
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            <span className="sr-only">View the </span>
            {season.name}
            <span className="sr-only"> palette</span>
          </Link>
        </Heading>
        <p className="mt-2 hidden text-sm leading-6 text-stone-600 sm:block">{season.shortDescription}</p>
        <p aria-hidden="true" className="mt-auto hidden pt-4 text-sm font-medium text-ink underline underline-offset-4 sm:block">
          View palette -&gt;
        </p>
      </div>
    </article>
  );
}
