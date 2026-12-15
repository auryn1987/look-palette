import { colourLabel } from "@/lib/shop/display";
import type { Product, ProductVariant } from "@/lib/shop/types";
import { GarmentImage } from "./garment-image";

/**
 * The provider's own photo of this colourway, shown by URL (hotlinked, never
 * downloaded, resized or stored), or, for fixtures, an illustration filled
 * with the measured colours.
 */
export function VariantImage({ id, product, variant, className = "" }: { id: string; product: Product; variant: ProductVariant; className?: string }) {
  if (variant.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- provider-hosted; must not be fetched or optimised by us.
      <img
        src={variant.image.url}
        alt={variant.image.alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`object-contain ${className}`}
      />
    );
  }
  return (
    <GarmentImage
      id={id}
      category={product.category}
      colours={variant.colour?.colours ?? []}
      label={`Sample illustration of the ${product.title} in ${colourLabel(variant.merchantColourName)}`}
      className={className}
    />
  );
}
