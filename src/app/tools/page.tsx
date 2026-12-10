import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Tools",
  description:
    "Free Look Palette tools: a seasonal color self-assessment that suggests your season, and an image color picker for sampling colors from your photos.",
};

export default function ToolsPage() {
  return (
    <div>
      <PageHeader
        title="Tools"
        description={
          <>
            <p>
              Two free tools, available now: find your season with the self-assessment, or pick exact colors from
              your own images.
            </p>
            <p className="mt-2">
              The self-assessment suggests your seasonal palette. The color picker samples colors from a photo you
              choose; it doesn&apos;t work out your season. Neither needs an account or email.
            </p>
          </>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Tools" }]}
      />
      <div className="shell section-space">
        <section className="grid gap-3 sm:gap-5 md:grid-cols-2">
          {[
            {
              href: "/tools/seasonal-color-analysis",
              image: "/images/seasonal-color-analysis-card.avif",
              title: "Seasonal Color Self-Assessment",
              bullets: [
                "Answer 7 or 14 questions about your coloring",
                "No photo needed: it runs in your browser",
                "Get a suggested season and its palette guide",
              ],
              buttonLabel: "Find Your Season",
            },
            {
              href: "/tools/color-picker",
              image: "/images/color-picker-card.avif",
              title: "Image Color Picker",
              bullets: [
                "Upload any image",
                "Click to sample exact colors",
                "Export swatches in multiple formats",
              ],
              buttonLabel: "Open Tool",
            },
          ].map((tool) => (
            <div key={tool.href} className="card overflow-hidden p-0">
              <div
                className="h-44 bg-cover bg-center sm:h-64"
                style={{ backgroundImage: `url('${tool.image}')` }}
              />
              <div className="p-4 lg:p-6">
                <h2 className="text-2xl font-semibold">{tool.title}</h2>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-stone-600 sm:mt-4">
                  {tool.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
                <Link className="button-primary mt-5 w-full sm:mt-6" href={tool.href}>
                  {tool.buttonLabel}
                </Link>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
