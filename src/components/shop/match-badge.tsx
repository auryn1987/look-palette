import type { MatchTier } from "@/lib/shop/types";

export function MatchBadge({ tier }: { tier: MatchTier }) {
  return (
    <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
      {tier === "close" ? "Close palette match" : "In your palette"}
    </span>
  );
}
