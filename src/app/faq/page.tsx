import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";

const faqs = [
  {
    question: "What is Look Palette?",
    answer: (
      <>
        <p>
          Look Palette helps you discover the colors that complement your natural
          coloring.
        </p>
        <p className="mt-4">
          Today you can take the free{" "}
          <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/tools/seasonal-color-analysis"
          >
            self-assessment
          </Link>
          , explore all 12{" "}
          <Link className="font-semibold text-ink! underline underline-offset-4" href="/palettes">
            palette guides
          </Link>{" "}
          and use the{" "}
          <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/tools/color-picker"
          >
            image color picker
          </Link>
          . We&apos;re also building a way to shop for clothing in colors that
          suit your season; that isn&apos;t available yet.
        </p>
      </>
    ),
  },
  {
    question: "What is seasonal color analysis?",
    answer: (
      <>
        <p>
          Seasonal color analysis is a way of identifying colors that harmonize
          with your natural coloring, including characteristics such as warmth,
          depth, and intensity.
        </p>
        <p className="mt-4">
          The system groups color palettes into four main seasons: Spring,
          Summer, Autumn, and Winter, with 12 more specific seasonal palettes.
        </p>
        <p className="mt-4">
          Our beginner&apos;s guide,{" "}
          <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/blog/how-seasonal-color-analysis-works"
          >
            how seasonal color analysis works
          </Link>
          , explains warmth, lightness and chroma and how the 12 seasons fit together.
        </p>
      </>
    ),
  },
  {
    topic: "Assessment",
    question: "How does the Look Palette color analysis work?",
    answer: (
      <>
        <p>
          The <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/tools/seasonal-color-analysis"
          >
            free self-assessment
          </Link> asks about your natural hair, eye and skin coloring and
          asks you to compare pairs of color sets near your face. It runs in
          your browser and doesn&apos;t use photos.
        </p>
        <p className="mt-4">
          Your result includes a suggested season, close alternatives, and an
          explanation of the warm or cool, light or deep and soft or bright
          characteristics behind it.
        </p>
      </>
    ),
  },
  {
    question: "Is Look Palette free?",
    answer: (
      <>
        <p>
          Yes. The seasonal color self-assessment and palette guides are free,
          with no account or email needed.
        </p>
        <p className="mt-4">
          In the future, we may introduce optional premium features for people
          who want additional wardrobe and personal styling tools.
        </p>
      </>
    ),
  },
  {
    topic: "Color picker",
    question: "What's the difference between the color picker and the self-assessment?",
    answer: (
      <>
        <p>
          The self-assessment suggests your seasonal palette from your answers
          about your natural coloring. The image color picker doesn&apos;t
          suggest a season: it samples exact colors from an image you choose,
          such as an outfit or inspiration photo, so you can save or compare
          them.
        </p>
      </>
    ),
  },
  {
    question: "Do I need to upload a photo?",
    answer: (
      <>
        <p>
          No. The self-assessment doesn&apos;t use photos. Some questions
          suggest looking at a black-and-white photo of yourself on your own
          phone, but nothing is uploaded.
        </p>
      </>
    ),
  },
  {
    topic: "Palettes",
    question: "What are the 12 seasonal color palettes?",
    answer: (
      <>
        <p>
          The 12-season system expands the four traditional seasons into more
          specific palettes:
        </p>
        <div className="mt-4 space-y-3">
          <p>
            <strong>Spring:</strong> Light Spring, Warm Spring, Clear Spring (also called Bright Spring)
          </p>
          <p>
            <strong>Summer:</strong> Light Summer, Cool Summer, Soft Summer
          </p>
          <p>
            <strong>Autumn:</strong> Soft Autumn, Warm Autumn, Deep Autumn
          </p>
          <p>
            <strong>Winter:</strong> Deep Winter, Cool Winter, Clear Winter (also called Bright Winter)
          </p>
        </div>
        <p className="mt-4">
          You can explore all 12 in our free{" "}
          <Link className="font-semibold text-ink! underline underline-offset-4" href="/palettes">
            Palette Library
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    question: "Do I need to know my season already?",
    answer: (
      <>
        <p>
          No. If you don&apos;t know it, the <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/tools/seasonal-color-analysis"
          >
            free self-assessment
          </Link> can suggest one.
        </p>
        <p className="mt-4">
          If you already know your season, you can go straight to it in the{" "}
          <Link className="font-semibold text-ink! underline underline-offset-4" href="/palettes">
            Palette Library
          </Link>{" "}
          without answering any questions.
        </p>
      </>
    ),
  },
  {
    question: "How do I get the most useful result?",
    answer: (
      <>
        <p>
          Use natural daylight, look at your skin without makeup, and answer
          about your natural coloring. Choose &ldquo;Not sure&rdquo; whenever
          you can&apos;t tell.
        </p>
        <p className="mt-4">
          For the color comparisons, holding fabric near your face is more
          reliable than a screen.
        </p>
      </>
    ),
  },
  {
    topic: "Shopping",
    question: "Will Look Palette recommend clothes for my season?",
    answer: (
      <>
        <p>Not yet. Seasonal clothing shopping is in development.</p>
        <p className="mt-4">
          Until then, your palette guide shows the colors, neutrals and metals
          to look for when you shop.
        </p>
        <p className="mt-4">
          Shopping features will follow, and they won&apos;t require taking the
          self-assessment: you&apos;ll be able to start from any season.
        </p>
      </>
    ),
  },
  {
    question: "Can I explore Look Palette without taking the assessment?",
    answer: (
      <>
        <p>Yes.</p>
        <p className="mt-4">
          Our{" "}
          <Link className="font-semibold text-ink! underline underline-offset-4" href="/palettes">
            Palette Library
          </Link>{" "}
          is available for anyone who wants to explore the 12 seasons, and the{" "}
          <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/tools/color-picker"
          >
            Image Color Picker
          </Link>{" "}
          can be used to identify colors from your own images.
        </p>
      </>
    ),
  },
  {
    question: "What happens if I join the shopping updates list?",
    answer: (
      <>
        <p>
          We&apos;ll save your email address and let you know when new
          Look Palette features, such as seasonal shopping, are ready to try.
          It isn&apos;t a regular newsletter.
        </p>
        <p className="mt-4">
          Joining is optional and free. You don&apos;t need to join to use the
          self-assessment or palette guides.
        </p>
      </>
    ),
  },
  {
    topic: "Privacy",
    question: "What happens to my answers?",
    answer: (
      <>
        <p>
          Your self-assessment answers are scored in your browser and are not
          sent to Look Palette. If you choose &ldquo;Save progress on this
          device&rdquo;, they&apos;re kept in your browser&apos;s storage until
          you delete them.
        </p>
        <p className="mt-4">
          You can read our{" "}
          <Link
            className="font-semibold text-ink! underline underline-offset-4"
            href="/privacy-policy"
          >
            Privacy Policy
          </Link>{" "}
          for information about data currently collected through the website.
        </p>
      </>
    ),
  },
  {
    question: "Is seasonal color analysis exact?",
    answer: (
      <>
        <p>
          Seasonal color analysis is a styling tool rather than an exact
          science. Results can be affected by lighting, screen settings,
          makeup, tanning, hair color and how you read your own coloring.
        </p>
        <p className="mt-4">
          Look Palette is designed to provide useful guidance for discovering
          colors that complement you, not rules about what you can or can&apos;t
          wear.
        </p>
      </>
    ),
  },
  {
    question: "Still have a question?",
    answer: (
      <p>
        We&apos;d be happy to hear from you. Visit our{" "}
        <Link className="font-semibold text-ink! underline underline-offset-4" href="/contact">
          Contact page
        </Link>{" "}
        to get in touch.
      </p>
    ),
  },
] as const;

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Everything you need to know about Look Palette, seasonal color analysis and the free self-assessment.",
};

export default function FaqPage() {
  return (
    <div>
      <PageHeader
        title="Frequently Asked Questions"
        description={
          <p>Everything you need to know about Look Palette, seasonal color analysis and the free self-assessment.</p>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "FAQ" }]}
        layout="editorial"
      />
      {/* Questions are separated by rules, not boxed: no cards inside a card,
          and the full width for the text on a phone. */}
      <div className="shell pt-6 pb-10 sm:pb-12 lg:pt-8 lg:pb-16">
        <nav aria-label="FAQ topics" className="editorial mb-4 flex flex-wrap gap-x-5 text-sm font-semibold">
          {faqs.map((item, index) => "topic" in item && (
            <a key={item.topic} href={`#faq-${index}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
              {item.topic}
            </a>
          ))}
        </nav>
        <div className="editorial divide-y divide-line border-y border-line">
          {faqs.map((item, index) => (
            <section key={item.question} aria-labelledby={`faq-${index}`} className="py-6 sm:py-8">
              <h2 id={`faq-${index}`} tabIndex={-1} className="scroll-mt-24 text-xl font-semibold text-stone-950 sm:text-2xl">
                {item.question}
              </h2>
              <div className="mt-3 leading-7 text-stone-600 sm:mt-4 sm:leading-8">{item.answer}</div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
