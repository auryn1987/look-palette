import Image from "next/image";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  path: "/tools",
  title: "Free Seasonal Color Tools",
  description:
    "Free color tools: a self-assessment that suggests your season, and Color Studio, which picks colors from a photo and compares them with a palette.",
});

export default function ToolsPage() {
  return (
    <div>
      <PageHeader
        title="Tools"
        description={
          <p>
            Find your season or sample colors from a photo. Both tools are free and require no account or email.
          </p>
        }
        path="/tools"
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Tools" }]}
      />
      <div className="shell pt-6 pb-10 sm:pt-8 lg:pb-16">
        <section className="grid gap-3 sm:gap-5 md:grid-cols-2">
          {[
            {
              href: "/tools/seasonal-color-analysis",
              images: ["spring", "summer", "autumn", "winter-card"],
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
              images: ["flat-lay"],
              title: "Color Studio",
              bullets: [
                "Choose a photo on your device",
                "Compare a garment with your seasonal palette",
                "Pick exact colors and copy them in multiple formats",
              ],
              buttonLabel: "Open Color Studio",
            },
          ].map((tool) => (
            <div key={tool.href} className="card relative flex flex-col overflow-hidden p-0 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4">
              <div className="flex aspect-[16/5] bg-ink-soft">
                {tool.images.map((image) => (
                  <div key={image} className="relative flex-1 overflow-hidden">
                    <Image
                      src={`/hero/wardrobe/${image}.webp`}
                      unoptimized
                      fill
                      alt=""
                      className={tool.images.length === 1 ? "object-cover" : "origin-top -translate-y-[11%] scale-[1.85]"}
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-1 flex-col p-4 lg:p-6">
                <h2 className="card-title">{tool.title}</h2>
                <ul className="mt-3 flex-1 list-disc space-y-2 pl-5 text-stone-600 sm:mt-4">
                  {tool.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
                <Link className="button-primary mt-5 w-full text-center after:absolute after:inset-0 hover:transform-none! sm:mt-6" href={tool.href}>
                  {tool.buttonLabel}
                </Link>
              </div>
            </div>
          ))}
        </section>
        <p className="measure mt-4 text-sm leading-6 text-stone-600">
          AI-generated photos show styling ideas, not customer results. People with many different features can wear the same palette.
        </p>
      </div>
    </div>
  );
}
