import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cloudflare builds (LOOK_PALETTE_ENV is set only there) link images
  // directly, so they are served as free static assets without running the
  // Worker. Vercel's optimiser returns these AVIF files byte-for-byte at every
  // width (measured 2026-12-05), so visitors get the same bytes either way.
  // Vercel builds keep the default. See docs/CLOUDFLARE.md.
  ...(process.env.LOOK_PALETTE_ENV ? { images: { unoptimized: true } } : {}),
  turbopack: {
    rules: {
      // Blog articles (content/blog/*.md) are bundled as text through
      // `import.meta.glob(..., { query: "?raw" })`, as Vite does natively for
      // the Cloudflare build. See src/lib/blog/articles.ts.
      "*.md": { condition: { query: "?raw" }, type: "text" },
    },
  },
  // Keep titles, canonicals and share tags in <head> for every visitor.
  // Otherwise pages rendered per request (the blog and palette guides)
  // stream them into <body>, where search engines may ignore canonicals.
  htmlLimitedBots: /.*/,
  async headers() {
    return [
      {
        // Shop Your Palette is a preview-only prototype with synthetic data
        // (and 404s in production). Never let search engines index it.
        source: "/shop/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/shop",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
