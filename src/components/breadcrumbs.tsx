import Link from "next/link";
import { cn } from "@/lib/utils";

export interface Crumb {
  name: string;
  /** Omit for the current page. */
  href?: string;
  /** The full title follows immediately in the article heading. */
  compactOnPhone?: boolean;
}

/** Keep the compact trail and extend each link’s hit area to 44px. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
        {items.map((item, index) => (
          <li key={item.name} className={cn("flex items-center gap-2", item.compactOnPhone && "max-sm:sr-only")}>
            {index > 0 ? (
              <span aria-hidden="true" className="text-stone-400">
                /
              </span>
            ) : null}
            {item.href ? (
              <Link
                className="relative text-link before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] hover:underline hover:text-ink"
                href={item.href}
              >
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-stone-900">
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
