"use client";

import type { Ref } from "react";
import type { NewsletterSeason } from "../../../convex/newsletterModel";
import { type SeasonFamily, seasonFamilies, seasonSlugs, seasons } from "@/lib/seasons";

const familyNames: Record<SeasonFamily, string> = {
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
};

export const UNKNOWN_SEASON_LABEL = "I don’t know my season yet";

/** The 12 seasons grouped by family, plus "I don't know my season yet". */
export function SeasonSelect({
  ref,
  id,
  value,
  onChange,
  invalid,
  describedBy,
  className,
}: {
  ref?: Ref<HTMLSelectElement>;
  id: string;
  value: NewsletterSeason | "";
  onChange: (season: NewsletterSeason) => void;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  return (
    <select
      ref={ref}
      id={id}
      name="season"
      required
      value={value}
      onChange={(event) => onChange(event.target.value as NewsletterSeason)}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={describedBy}
      className={className}
    >
      <option value="" disabled>
        Choose your season
      </option>
      <option value="unknown">{UNKNOWN_SEASON_LABEL}</option>
      {seasonFamilies.map((family) => (
        <optgroup key={family} label={familyNames[family]}>
          {seasonSlugs
            .filter((slug) => seasons[slug].family === family)
            .map((slug) => (
              <option key={slug} value={slug}>
                {seasons[slug].name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}
