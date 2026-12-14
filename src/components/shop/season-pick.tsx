/** A small, quiet label on a colourway picked for the season. */
export function SeasonPick({ seasonName }: { seasonName: string }) {
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-ink-soft px-2.5 py-0.5 text-xs font-semibold text-ink">
      {seasonName} pick
    </span>
  );
}
