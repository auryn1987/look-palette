import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd } from "@/lib/blog/structured-data";
import { cn } from "@/lib/utils";

export interface Crumb {
  name: string;
  /** Omit for the current page. */
  href?: string;
  /** The full title follows immediately in the article heading. */
  compactOnPhone?: boolean;
}

/**
 * Keep the compact trail and extend each link’s hit area to 44px. With `path`
 * (this page's own path), the trail is also published as structured data.
 */
export function Breadcrumbs({ items, path }: { items: Crumb[]; path?: string }) {
  return (
    <nav aria-label="Breadcrumb">
      {path ? (
        <JsonLd data={breadcrumbJsonLd(items.map(({ name, href }) => ({ name, path: href ?? path })))} />
      ) : null}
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
