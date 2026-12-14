/**
 * Shown on every shop page before launch. The preview uses synthetic data;
 * live staging (T15.4 step F) is a private test with real products.
 */
export function ShopPreviewNotice({ live = false }: { live?: boolean }) {
  if (live) {
    return (
      <div role="note" aria-label="Private test" className="border-b border-amber-300 bg-amber-50 text-amber-950">
        <p className="shell py-3 text-sm leading-6">
          <strong className="font-semibold">Private test.</strong> Products, prices and stock come live from retailers
          for a small hand-picked set. Retailer links are turned off and this page isn&apos;t public.
        </p>
      </div>
    );
  }
  return (
    <div role="note" aria-label="Development preview" className="border-b border-amber-300 bg-amber-50 text-amber-950">
      <p className="shell py-3 text-sm leading-6">
        <strong className="font-semibold">Development preview.</strong> Every product, retailer, price and stock status
        here is a made-up sample for testing the layout. Nothing is for sale and no link leaves Look Palette.
      </p>
    </div>
  );
}
