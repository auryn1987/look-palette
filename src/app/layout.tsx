import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import "./wardrobe.css";
import { PaletteLibrary } from "@/components/palette-library";
import { allPaletteSummaries, getPaletteColors } from "@/lib/site-data";

import { ConsentManager } from "@/components/consent/consent-manager";
import { DocumentRouteLog } from "@/components/document-route-log";
import { SiteFooter } from "@/components/site-footer";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { SiteHeader } from "@/components/site-header";
import { getConsentMode } from "@/lib/app-environment";
import { defaultOpenGraph, defaultTwitter } from "@/lib/page-metadata";
import { siteUrl } from "@/lib/site-url";

const library = allPaletteSummaries.map(({ slug, name, shortDescription, bestColors }) => ({
  slug,
  name,
  shortDescription,
  bestColors,
  colors: getPaletteColors(slug, 16),
}));

const instrument = localFont({
  src: [
    { path: "./fonts/InstrumentSerif-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/InstrumentSerif-Italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
});
const inter = localFont({
  // Latin subset as WOFF2: every page preloads it. Other scripts use the
  // system font. To rebuild it, see src/app/fonts/README.md.
  src: "./fonts/Inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: { url: "/images/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
  },
  title: {
    default: "Look Palette",
    template: "%s | Look Palette",
  },
  description:
    "Discover your seasonal color palette, explore curated swatches, and use practical color tools built for personal style.",
  // Defaults for pages without their own. A page that sets `openGraph` or
  // `twitter` replaces these objects entirely, so it must set its own image.
  openGraph: defaultOpenGraph,
  twitter: defaultTwitter,
};

/**
 * viewport-fit=cover lets iOS report the safe-area insets (home indicator,
 * landscape notch) that the sticky quiz bar, consent banner and page
 * padding use; without it env(safe-area-inset-*) is 0. Zoom is untouched:
 * no maximumScale or userScalable.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const consentMode = getConsentMode();

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${instrument.variable} h-full antialiased`}
    >
      <head>
        <meta
          {...({
            name: "impact-site-verification",
            value: "f096e182-cd58-4a5a-821a-fbce0dc51d6e",
          } as React.MetaHTMLAttributes<HTMLMetaElement>)}
        />
      </head>
      <body className="min-h-full bg-cream text-stone-950">
        <DocumentRouteLog />
        {/* First in the document, so keyboard users reach the consent banner first. */}
        {consentMode === "off" ? null : <ConsentManager mode={consentMode} />}
        <PaletteLibrary palettes={library}>
          <div className="flex min-h-full flex-col">
            {/* The first stop after the consent banner; visible when focused. */}
            <a href="#main" className="skip-link">
              Skip to content
            </a>
            <SiteHeader shopLink={isShopPreviewEnabled()} />
            <main id="main" tabIndex={-1} className="flex-1 scroll-mt-24 outline-none">
              {children}
            </main>
            <SiteFooter privacyChoices={consentMode !== "off"} />
          </div>
        </PaletteLibrary>
      </body>
    </html>
  );
}
