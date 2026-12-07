import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";

export const metadata: Metadata = {
  title: "Tools",
  description:
    "Free Look Palette tools: a seasonal color self-assessment that suggests your season, and an image color picker for sampling colors from your photos.",
};

export default function ToolsPage() {
  return (
    <div>
      <PageHero
        title="Tools"
        description="Two free tools, available now: find your season with the self-assessment, or pick exact colors from your own images."
        image="/hero/hero-image-tools.avif"
      />
      <div className="shell section-space space-y-16">
        <section className="mx-auto max-w-3xl text-center">
          <p className="text-lg leading-8 text-stone-600">
            The self-assessment suggests your seasonal palette. The color picker
            samples colors from a photo you choose; it doesn&apos;t work out your
            season. Neither needs an account or email.
          </p>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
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
            <div key={tool.href} className="surface overflow-hidden rounded-4xl">
              <div
                className="h-64 bg-cover bg-center"
                style={{ backgroundImage: `url('${tool.image}')` }}
              />
              <div className="p-8">
                <h2 className="text-2xl font-semibold">{tool.title}</h2>
                <ul className="mt-5 space-y-3 text-stone-600">
                  {tool.bullets.map((bullet) => (
                    <li key={bullet}>- {bullet}</li>
                  ))}
                </ul>
                <Link className="button-primary mt-6 w-full" href={tool.href}>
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
