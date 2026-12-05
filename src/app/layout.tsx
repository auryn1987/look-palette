import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import { ConsentManager } from "@/components/consent/consent-manager";
import { DocumentRouteLog } from "@/components/document-route-log";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getConsentMode } from "@/lib/app-environment";

const inter = localFont({
  // A copy without the comma: Cloudflare static assets redirect a raw comma
  // in a path to %2C, which costs a round trip on first load.
  src: "./fonts/Inter-VariableFont_opsz-wght.ttf",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const oswald = localFont({
  src: "../../public/fonts/Oswald-VariableFont_wght.ttf",
  variable: "--font-oswald",
  weight: "200 1000",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://lookpalette.com",
  ),
  title: {
    default: "Look Palette",
    template: "%s | Look Palette",
  },
  description:
    "Discover your seasonal color palette, explore curated swatches, and use practical color tools built for personal style.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const consentMode = getConsentMode();

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${oswald.variable} h-full antialiased`}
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
        <div className="flex min-h-full flex-col">
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter privacyChoices={consentMode !== "off"} />
        </div>
      </body>
    </html>
  );
}
