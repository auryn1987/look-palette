/**
 * The one swatch grid (DESIGN.md, "Swatch grids"): 4 columns on mobile, 6 on
 * tablet, 8 on desktop; 4:3 swatches with the hex code always visible below.
 *
 * `names` (optional, same order as `colors`) labels each swatch above its
 * hex code, as in an editorial capsule's pieces.
 *
 * Colour accuracy: the swatch is painted with the exact value it is given.
 * Never add opacity, filters or overlays here, including for avoid colours.
 */
export function SwatchGrid({
  colors,
  label,
  names,
}: {
  colors: readonly string[];
  label: string;
  names?: readonly string[];
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-4 max-[19rem]:grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-6 sm:gap-x-3 lg:grid-cols-8">
      {colors.map((color, index) => (
        <li key={`${color}-${index}`}>
          <div
            aria-hidden="true"
            className="aspect-[4/3] rounded-lg border border-black/10"
            style={{ backgroundColor: color }}
          />
          {names?.[index] ? (
            <p className="mt-1.5 text-center text-sm font-medium leading-5 text-stone-900">{names[index]}</p>
          ) : null}
          <p className={`${names?.[index] ? "mt-0.5" : "mt-1.5"} text-center text-xs font-medium uppercase tabular-nums text-stone-600`}>
            {color}
          </p>
        </li>
      ))}
    </ul>
  );
}
