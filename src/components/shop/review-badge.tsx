/** Shown only on colourways a person approved for the season. */
export function ReviewBadge({ seasonName }: { seasonName: string }) {
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-ink-soft px-2.5 py-0.5 text-xs font-semibold text-ink">
      Reviewed for {seasonName}
    </span>
  );
}
