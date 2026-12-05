import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ShopPreviewNotice } from "@/components/shop/preview-notice";
import { isShopPreviewEnabled } from "@/lib/shop/access";

// Preview-only prototype: never indexed (also sent as an X-Robots-Tag header
// in next.config.ts) and absent from the sitemap. Metadata is gated too, so a
// production 404 carries nothing from the shop.
export function generateMetadata(): Metadata {
  return isShopPreviewEnabled() ? { robots: { index: false, follow: false } } : {};
}

export default function ShopLayout({ children }: { children: ReactNode }) {
  if (!isShopPreviewEnabled()) notFound();

  return (
    <>
      <ShopPreviewNotice />
      {children}
    </>
  );
}
