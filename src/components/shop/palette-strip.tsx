import { describeColor } from "@/lib/color-description";

/** A season's reference swatches, named for people who cannot see them. */
export function PaletteStrip({ title, colours }: { title: string; colours: readonly string[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-stone-700">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {colours.map((hex) => (
          <li key={hex}>
            <span
              className="block size-7 rounded-full border border-black/15 sm:size-8"
              style={{ backgroundColor: hex }}
              title={describeColor(hex)}
            />
            <span className="sr-only">{describeColor(hex)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
