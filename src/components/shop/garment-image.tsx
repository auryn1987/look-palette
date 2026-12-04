import type { ShopCategorySlug } from "@/lib/shop/types";

/** Simple garment outlines (viewBox 0 0 100 100), one per category. */
const outlines: Record<ShopCategorySlug, string> = {
  tops: "M30 14 L42 10 Q50 18 58 10 L70 14 L88 30 L78 42 L70 36 L70 90 L30 90 L30 36 L22 42 L12 30 Z",
  knitwear: "M30 12 L42 8 Q50 16 58 8 L70 12 L90 40 L90 82 L80 82 L72 44 L72 92 L28 92 L28 44 L20 82 L10 82 L10 40 Z",
  dresses: "M38 8 L44 8 Q50 14 56 8 L62 8 L62 30 L68 36 L86 92 L14 92 L32 36 L38 30 Z",
  outerwear: "M32 8 L44 6 L50 20 L56 6 L68 8 L88 24 L92 92 L76 92 L72 44 L72 94 L28 94 L28 44 L24 92 L8 92 L12 24 Z",
  bottoms: "M28 8 L72 8 L76 92 L56 92 L50 34 L44 92 L24 92 Z",
  accessories: "M24 36 L76 36 L82 90 L18 90 Z M36 36 Q36 14 50 14 Q64 14 64 36 L58 36 Q58 20 50 20 Q42 20 42 36 Z",
};

/**
 * An illustration standing in for a retailer photo: the category's outline,
 * filled with the variant's measured colours as bands sized by coverage.
 * The preview shows no retailer images.
 */
export function GarmentImage({
  id,
  category,
  colours,
  label,
  className = "",
}: {
  /** Unique per page, used for the clip path. */
  id: string;
  category: ShopCategorySlug;
  colours: { hex: string; coverage: number }[];
  label: string;
  className?: string;
}) {
  const clipId = `garment-${id.replace(/[^a-zA-Z0-9-]/g, "")}`;
  const total = colours.reduce((sum, colour) => sum + colour.coverage, 0) || 1;
  let y = 0;
  // Stripes repeat so two-colour garments read as stripes rather than blocks.
  const repeat = colours.length > 1 ? 4 : 1;
  const bands = Array.from({ length: repeat }).flatMap((_, round) =>
    colours.map((colour) => {
      const height = (colour.coverage / total) * (100 / repeat);
      const band = { key: `${round}-${colour.hex}`, y, height, hex: colour.hex };
      y += height;
      return band;
    }),
  );

  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} className={className}>
      <defs>
        <clipPath id={clipId}>
          <path d={outlines[category]} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {colours.length === 0 ? (
          <rect width="100" height="100" fill="#e7e2da" />
        ) : (
          bands.map((band) => <rect key={band.key} x="0" y={band.y} width="100" height={band.height + 0.2} fill={band.hex} />)
        )}
      </g>
      <path d={outlines[category]} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="0.8" />
    </svg>
  );
}
