/**
 * The one swatch grid (DESIGN.md, "Swatch grids"): 4 columns on mobile, 6 on
 * tablet, 8 on desktop; 4:3 swatches with the hex code always visible below.
 *
 * Colour accuracy: the swatch is painted with the exact value it is given.
 * Never add opacity, filters or overlays here, including for avoid colours.
 */
export function SwatchGrid({ colors, label }: { colors: readonly string[]; label: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-4 max-[19rem]:grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-6 sm:gap-x-3 lg:grid-cols-8">
      {colors.map((color, index) => (
        <li key={`${color}-${index}`}>
          <div
            aria-hidden="true"
            className="aspect-[4/3] rounded-lg border border-black/10"
            style={{ backgroundColor: color }}
          />
          <p className="mt-1.5 text-center text-xs font-medium uppercase tabular-nums text-stone-600">{color}</p>
        </li>
      ))}
    </ul>
  );
}
