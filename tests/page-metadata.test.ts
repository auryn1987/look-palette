import { describe, expect, it } from "vitest";
import type { Metadata } from "next";
import { siteJsonLd } from "@/lib/blog/structured-data";
import { pageContentDates } from "@/lib/content-dates";

const pages = import.meta.glob<{ metadata?: Metadata }>("../src/app/**/page.tsx");
const metadataFor = async (route: string) => (await pages[`../src/app${route}/page.tsx`]()).metadata!;

describe("page metadata", () => {
  it.each(Object.keys(pageContentDates))("gives '%s' its own canonical URL and a share image", async (route) => {
    const metadata = await metadataFor(route);

    expect(metadata.alternates?.canonical).toBe(route || "/");
    expect(metadata.openGraph).toMatchObject({ url: route || "/", images: [{ url: "/og/hero-spring-clear.jpg" }] });
    expect(metadata.robots).toBeUndefined();
    expect(metadata.description!.length).toBeLessThanOrEqual(160);
  });

  it.each(["/signin", "/signup", "/dashboard", "/auth/callback"])("keeps the placeholder %s out of search", async (route) => {
    expect((await metadataFor(route)).robots).toEqual({ index: false, follow: true });
  });

  it("names the site and its organization", () => {
    expect(siteJsonLd()["@graph"].map((item) => item["@type"])).toEqual(["WebSite", "Organization"]);
  });
});
