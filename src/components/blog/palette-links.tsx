import Link from "next/link";
import { paletteGuidePath, type SeasonSlug } from "@/lib/seasons";
import { getPaletteSummary } from "@/lib/site-data";

/** Links to the palette guides an article discusses, each with a few of its colors. */
export function PaletteLinks({ slugs }: { slugs: SeasonSlug[] }) {
  const palettes = slugs.flatMap((slug) => {
    const summary = getPaletteSummary(slug);
    return summary ? [{ slug, name: summary.name, colors: summary.bestColors.slice(0, 5) }] : [];
  });

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {palettes.map((palette) => (
        <li key={palette.slug} className="@container">
          <Link
            className="flex h-full flex-col justify-between gap-3 border border-black/10 bg-white px-3 py-3 font-semibold text-stone-950 underline-offset-4 hover:border-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink @min-[14rem]:flex-row @min-[14rem]:items-center"
            href={paletteGuidePath(palette.slug)}
          >
            <span className="wrap-anywhere">{palette.name}</span>
            <span aria-hidden="true" className="flex shrink-0 overflow-hidden border border-black/10 @min-[14rem]:w-1/3 @min-[14rem]:max-w-20">
              {palette.colors.map((color) => (
                <span key={color} className="h-5 flex-1" style={{ backgroundColor: color }} />
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
