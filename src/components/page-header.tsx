import Image from "next/image";
import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  /** One short intro line or paragraph. */
  description?: ReactNode;
  breadcrumbs?: Crumb[];
  /** Calls to action under the description. */
  actions?: ReactNode;
  /** For focus management, e.g. after a banner is dismissed. */
  titleId?: string;
  /**
   * The `artwork` variant (palette guides): the image as a short band behind
   * a readable panel. `tone` picks the panel: `dark` = black panel with white
   * text, for artwork where that reads better; `light` = white panel.
   */
  artwork?: { src: string; tone: "light" | "dark" };
  /**
   * `editorial`: the header shares the centred 720px column of a
   * text-focused page (DESIGN.md, "Page layouts"). Plain variant only.
   */
  layout?: "wide" | "editorial";
}

/**
 * The standard page header (DESIGN.md, "Page headers"): breadcrumbs, one H1
 * and a short intro, ~200px tall on mobile and ~240px on desktop. Every page
 * except the home page uses it.
 */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  titleId,
  artwork,
  layout = "wide",
}: PageHeaderProps) {
  const onDark = artwork?.tone === "dark";

  const content = (
    <>
      {breadcrumbs ? <Breadcrumbs items={breadcrumbs} tone={onDark ? "light" : "dark"} /> : null}
      <h1
        id={titleId}
        tabIndex={titleId ? -1 : undefined}
        className={cn(
          "text-balance text-[2.125rem] font-semibold leading-[1.15] outline-none sm:text-5xl sm:leading-[1.1]",
          breadcrumbs && "mt-2 sm:mt-3",
          onDark ? "text-white" : "text-stone-950",
        )}
      >
        {title}
      </h1>
      {description ? (
        <div
          className={cn(
            "measure mt-2 text-base leading-7 sm:mt-3 sm:text-lg sm:leading-8",
            artwork && "max-sm:leading-[1.4]",
            onDark ? "text-white" : artwork ? "text-black" : "text-stone-700",
          )}
        >
          {description}
        </div>
      ) : null}
      {actions ? <div className="mt-5 flex flex-col gap-3 sm:flex-row">{actions}</div> : null}
    </>
  );

  if (!artwork) {
    return (
      <header className="shell pt-6 pb-2 sm:pt-8 lg:pt-10" data-variant="plain">
        {layout === "editorial" ? <div className="editorial">{content}</div> : content}
      </header>
    );
  }

  return (
    <header className="relative overflow-hidden border-b border-line bg-stone-950" data-variant="artwork">
      <div className="absolute inset-0">
        <Image src={artwork.src} alt="" fill priority sizes="100vw" className="object-cover" />
        <div
          className={
            onDark
              ? "absolute inset-0 bg-linear-to-r from-black/70 via-black/40 to-black/15"
              : "absolute inset-0 bg-linear-to-r from-white/72 via-white/44 to-white/16"
          }
        />
      </div>
      <div className="shell relative py-3 sm:py-8">
        {/* The panel keeps the text readable over any part of the artwork
            (WCAG 1.4.3): at least 4.5:1 even over pure white or black,
            measured by e2e/accessibility.spec.ts. */}
        <div
          className={cn(
            "w-fit max-w-3xl rounded-[1.25rem] p-3 backdrop-blur-sm sm:p-6",
            onDark ? "bg-black/60" : "bg-white/85",
          )}
        >
          {content}
        </div>
      </div>
    </header>
  );
}
