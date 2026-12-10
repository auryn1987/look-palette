import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { loadLegacyPage } from "@/lib/legacy-content";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadLegacyPage(["about"]);
  return { title: { absolute: page.title }, description: page.description };
}

// The About copy, unchanged from the original page; the layout follows
// DESIGN.md (cream background, one level of neutral cards, left-aligned
// text, near-black primary buttons). T14.1 replaced the legacy markup.
const services = [
  {
    title: "Seasonal Palettes",
    text: "Detailed guides to all 12 seasonal palettes, including the colors, metals, and gemstones associated with each one.",
  },
  {
    title: "Education",
    text: "Clear explanations to help you understand and apply color theory in your daily life.",
  },
  {
    title: "Tools",
    text: "A free self-assessment that suggests your season, and an image color picker for sampling colors from photos and exporting your own palettes.",
  },
];

const values = [
  { title: "Accessibility", text: "Making color analysis available to everyone, regardless of location or budget." },
  { title: "Transparency", text: "Being clear about what seasonal color analysis can and can't tell you." },
  { title: "Education", text: "Empowering you with knowledge to make informed decisions about your appearance." },
  { title: "Confidence", text: "Helping you feel beautiful and confident in your own unique way." },
];

const benefits = [
  "Look more vibrant",
  "Simplify shopping decisions",
  "Build a cohesive wardrobe",
  "Feel more confident in your appearance",
];

const sectionHeading = "text-2xl font-semibold text-stone-950 sm:text-3xl";

export default function AboutPage() {
  return (
    <div>
      <PageHeader
        title="About"
        description={
          <p>We&apos;re passionate about helping you discover the colors that suit you through seasonal color analysis.</p>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "About" }]}
      />

      <div className="shell space-y-12 pt-6 pb-10 sm:space-y-16 sm:pb-12 lg:pt-8 lg:pb-16">
        <section aria-labelledby="story-heading" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
          <div className="measure">
            <h2 id="story-heading" className={sectionHeading}>
              Our Story
            </h2>
            <div className="mt-4 space-y-4 leading-7 text-stone-700">
              <p>
                Look Palette was born from a simple belief: everyone deserves to feel confident in their own skin.
                Traditional color analysis is often inaccessible, expensive, and intimidating, so we set out to make it
                easier to explore.
              </p>
              <p>
                Today you can take our free seasonal color self-assessment, explore detailed guides to all 12 seasonal
                color palettes and use our free image color picker. Next, we&apos;re working on a way to shop for
                clothing in colors that suit your palette.
              </p>
              <p>
                Our guides draw on established seasonal color theory and focus on clear, practical advice you can apply
                to your wardrobe.
              </p>
            </div>
          </div>
          <aside aria-labelledby="mission-heading" className="card self-start">
            <h3 id="mission-heading" className="text-xl font-semibold text-stone-950">
              Our Mission
            </h3>
            <p className="mt-2 leading-7 text-stone-700">
              To help everyone discover the colors that suit them through accessible, affordable color guidance.
            </p>
          </aside>
        </section>

        <section aria-labelledby="what-heading">
          <h2 id="what-heading" className={sectionHeading}>
            What We Do
          </h2>
          <p className="measure mt-3 leading-7 text-stone-700">
            We provide free seasonal color guides and tools to help you understand which colors complement you.
          </p>
          <ul className="mt-6 grid gap-3 sm:gap-5 md:grid-cols-3">
            {services.map((service) => (
              <li key={service.title} className="card">
                <h3 className="text-xl font-semibold text-stone-950">{service.title}</h3>
                <p className="mt-2 leading-7 text-stone-700">{service.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="values-heading">
          <h2 id="values-heading" className={sectionHeading}>
            Our Values
          </h2>
          <p className="measure mt-3 leading-7 text-stone-700">The principles that guide everything we do</p>
          <dl className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((value) => (
              <div key={value.title} className="border-t border-line pt-4">
                <dt className="font-semibold text-stone-950">{value.title}</dt>
                <dd className="mt-1 leading-7 text-stone-700">{value.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="why-heading" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
          <div className="measure">
            <h2 id="why-heading" className={sectionHeading}>
              Why Seasonal Color Analysis?
            </h2>
            <div className="mt-4 space-y-4 leading-7 text-stone-700">
              <p>
                Seasonal color analysis isn&apos;t just about looking good—it&apos;s about feeling confident and
                authentic. When you wear colors that complement your natural coloring, you can look more vibrant and
                put-together.
              </p>
              <p>
                Knowing your palette can help you make better decisions about clothing, makeup, and accessories, and
                build a wardrobe that works for you.
              </p>
            </div>
            <ul className="mt-5 space-y-2 leading-7 text-stone-800">
              {benefits.map((benefit) => (
                <li key={benefit} className="flex gap-3">
                  <span aria-hidden="true" className="text-stone-500">
                    ✓
                  </span>
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
          <aside aria-labelledby="discover-heading" className="card self-start">
            <h3 id="discover-heading" className="text-xl font-semibold text-stone-950">
              Ready to Discover Your Colors?
            </h3>
            <p className="mt-2 leading-7 text-stone-700">
              Explore the 12 seasonal palettes to find the colors that complement you.
            </p>
            <Link className="button-primary mt-4 w-full" href="/palettes">
              Explore the Palettes
            </Link>
          </aside>
        </section>

        <section aria-labelledby="questions-heading" className="border-t border-line pt-8 sm:pt-10">
          <h2 id="questions-heading" className={sectionHeading}>
            Have Questions?
          </h2>
          <p className="measure mt-3 leading-7 text-stone-700">We&apos;re here to help with your questions about color.</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link className="button-primary" href="/contact">
              Contact Us
            </Link>
            <Link className="button-outline" href="/faq">
              View FAQ
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
