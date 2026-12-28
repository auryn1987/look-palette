import Image from "next/image";
import Link from "next/link";
import { EarlyAccessForm } from "@/components/early-access-form";
import { JsonLd } from "@/components/json-ld";
import { QuickView } from "@/components/palette-library";
import { ColorStudio } from "@/components/color-studio";
import { siteJsonLd } from "@/lib/blog/structured-data";
import { heroSeasonalPalettes } from "@/lib/data/heroSeasonalPalettes";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  path: "/",
  title: { absolute: "Look Palette: Seasonal Color Palettes and Free Color Analysis" },
  description:
    "Find clothing colors that suit you. Browse 12 free seasonal palette guides, or take the free self-assessment: no photo, account or email needed.",
});

const looks = [
  {
    slug: "light-spring",
    alt: "Coral blouse and light camel pleated skirt",
    strip: "#ef7f5e",
    colors: ["#e7717e", "#fccd63", "#bcd18b", "#1e9b8d", "#70bfc6"],
  },
  {
    slug: "soft-summer",
    alt: "Dusty blue overshirt, mauve knit and charcoal trousers",
    strip: "#7299b9",
    colors: ["#eea0b2", "#a075a3", "#7299b9", "#73b2a1", "#304974"],
  },
  {
    slug: "warm-autumn",
    alt: "Rust coat, cream knit and olive trousers",
    strip: "#c5573d",
    colors: ["#5b1420", "#cd5831", "#d4982a", "#49511b", "#007256"],
  },
  {
    slug: "cool-winter",
    alt: "Cobalt jacket, white shirt and black trousers",
    strip: "#0a2f97",
    colors: ["#161d68", "#2851bc", "#008180", "#c4007b", "#ec2837"],
  },
].map((look) => ({
  ...look,
  family: heroSeasonalPalettes.find((f) => f.subtypes.some((s) => s.slug === look.slug))!,
}));

function WardrobeHero() {
  return (
    <section className="wardrobe-hero">
      <div className="intro">
        <h1>
          Your colors. <br />
          <em>Your wardrobe.</em>
        </h1>
        <p>Find your seasonal palette and turn it into outfits you’ll reach for again and again.</p>
        <div className="hero-actions">
          <a className="button-primary" href="/tools/seasonal-color-analysis/quiz">
            Find my season <span aria-hidden="true">→</span>
          </a>
          <a href="#choose-your-season">I know my season</a>
        </div>
        <p>Free. No photo, account or email needed.</p>
      </div>
      <div className="lookbook">
        {looks.map(({ family, alt, strip }) => (
          <div key={family.key} style={{ borderColor: strip }}>
            <Image src={`/hero/wardrobe/${family.key}.webp`} alt={alt} unoptimized preload fill />
          </div>
        ))}
      </div>
    </section>
  );
}

function SeasonLibrary() {
  return (
    <section id="choose-your-season" aria-labelledby="library-title">
      <div className="wardrobe-row">
        <h2 id="library-title">
          Explore <em>by season</em>
        </h2>
        <Link href="/palettes">
          All 12 guides <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul data-audit="season-grid" className="families">
        {looks.map(({ slug, family, colors }) => (
          <li key={slug}>
            <div className="portrait">
              <Image
                src={`/hero/wardrobe/${family.key === "winter" ? "winter-card" : family.key}.webp`}
                alt=""
                unoptimized
                width={896}
                height={1120}
              />
            </div>
            <div className="season-strip" aria-hidden="true">
              {colors.map((color) => (
                <span key={color} style={{ backgroundColor: color }} />
              ))}
            </div>
            <h3>{family.name}</h3>
            <div className="season-links">
              {family.subtypes.map((season) => (
                <Link key={season.slug} aria-label={season.name + " palette"} href={`/palettes/${season.slug}`}>
                  {season.name.split(" ")[0]}
                </Link>
              ))}
            </div>
            <QuickView slug={slug} />
          </li>
        ))}
      </ul>
      <p className="photo-note">
        AI-generated photos in the hero, season cards and Color Studio show styling ideas, not customer results.
        People with many different features can wear the same palette.
      </p>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="wardrobe">
      <JsonLd data={siteJsonLd()} />
      <WardrobeHero />
      <SeasonLibrary />
      <ColorStudio />
      <section
        id="shopping-updates"
        tabIndex={-1}
        aria-labelledby="shopping-updates-heading"
        className="wardrobe-row"
      >
        <h2 id="shopping-updates-heading">
          Shop your colors <em>soon.</em>
        </h2>
        <EarlyAccessForm
          source="home"
          buttonLabel="Get launch updates →"
          theme="light"
          placeholder="Email address"
        />
      </section>
    </div>
  );
}
