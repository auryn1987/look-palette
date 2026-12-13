import Link from "next/link";
import { cn } from "@/lib/utils";

export interface Crumb {
  name: string;
  /** Omit for the current page. */
  href?: string;
  /** The full title follows immediately in the article heading. */
  compactOnPhone?: boolean;
}

/**
 * `tone="light"` is for light text on a dark panel (PageHeader artwork). The
 * links keep compact text but get a 44px-tall hit area from a pseudo-element,
 * so the trail adds no height.
 */
export function Breadcrumbs({ items, tone = "dark" }: { items: Crumb[]; tone?: "dark" | "light" }) {
  const light = tone === "light";

  return (
    <nav aria-label="Breadcrumb">
      <ol className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-sm", light ? "text-white" : "text-stone-600")}>
        {items.map((item, index) => (
          <li key={item.name} className={cn("flex items-center gap-2", item.compactOnPhone && "max-sm:sr-only")}>
            {index > 0 ? (
              <span aria-hidden="true" className={light ? "text-white/80" : "text-stone-400"}>
                /
              </span>
            ) : null}
            {item.href ? (
              <Link
                className={cn(
                  "relative underline-offset-4 before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] hover:underline",
                  light ? "hover:text-white" : "hover:text-ink",
                )}
                href={item.href}
              >
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className={cn("font-medium", light ? "text-white" : "text-stone-900")}>
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
