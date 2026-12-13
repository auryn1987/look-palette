import { SeasonCard } from "@/components/season-card";
import { heroSeasonalPalettes } from "@/lib/data/heroSeasonalPalettes";

/**
 * "I know my season": all 12 seasons as links to their palette guides, in
 * family order. Two columns on mobile so all 12 fit in a few screens; three
 * from tablet up, so each row is one family (Spring, Summer, Autumn,
 * Winter). Each card names its family. No questions, account or email needed.
 */
export function SeasonPicker() {
  return (
    <ul className="grid grid-cols-2 max-[19rem]:grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-5" data-audit="season-grid">
      {heroSeasonalPalettes.flatMap((family) =>
        family.subtypes.map((season) => (
          <li key={season.slug}>
            <SeasonCard season={season} family={family.name} desktopImage="landscape" />
          </li>
        )),
      )}
    </ul>
  );
}
