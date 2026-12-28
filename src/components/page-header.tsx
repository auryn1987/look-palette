import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  /** One short intro line or paragraph. */
  description?: ReactNode;
  breadcrumbs?: Crumb[];
  /** This page's path. Adds structured data for the breadcrumbs; omit on pages kept out of search. */
  path?: string;
  /** Calls to action under the description. */
  actions?: ReactNode;
  /** For focus management, e.g. after a banner is dismissed. */
  titleId?: string;
  stone?: boolean;
  /** Decorative guide strip. The same colours are labelled in Best Colors. */
  bestColors?: readonly string[];
  /**
   * `editorial`: the header shares the centred 720px column of a
   * text-focused page (DESIGN.md, "Page layouts").
   */
  layout?: "wide" | "editorial";
}

/**
 * The standard page header (DESIGN.md, "Page headers"): breadcrumbs, one H1
 * and a short intro. Guides add a strip below the text.
 */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  path,
  actions,
  titleId,
  bestColors,
  stone = Boolean(bestColors),
  layout = "wide",
}: PageHeaderProps) {
  const content = (
    <>
      {breadcrumbs ? <Breadcrumbs items={breadcrumbs} path={path} /> : null}
      <h1
        id={titleId}
        tabIndex={titleId ? -1 : undefined}
        className={cn("display-title text-stone-950 outline-none", breadcrumbs && "mt-2 sm:mt-3")}
      >
        {title}
      </h1>
      {description ? (
        <div
          className={cn(
            "measure mt-2 text-base leading-7 text-stone-700 sm:mt-3 sm:text-lg sm:leading-8",
            bestColors && "max-sm:leading-[1.4]",
          )}
        >
          {description}
        </div>
      ) : null}
      {actions ? <div className="mt-5 flex flex-col gap-3 sm:flex-row">{actions}</div> : null}
    </>
  );

  return (
    <header data-variant="plain" className={stone ? "bg-ink-soft" : undefined}>
      <div className={cn("shell", stone ? "py-3 sm:py-8" : "pt-6 pb-2 sm:pt-8 lg:pt-10")}>
        {layout === "editorial" ? <div className="editorial">{content}</div> : content}
      </div>
      {bestColors && (
        <div aria-hidden="true" className="flex h-2 sm:h-4">
          {bestColors.map((color, index) => (
            <span key={index} className="flex-1" style={{ backgroundColor: color }} />
          ))}
        </div>
      )}
    </header>
  );
}
