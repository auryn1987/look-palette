/** Shown on every shop page while the shop is a preview with synthetic data. */
export function ShopPreviewNotice() {
  return (
    <div role="note" aria-label="Development preview" className="border-b border-amber-300 bg-amber-50 text-amber-950">
      <p className="shell py-3 text-sm leading-6">
        <strong className="font-semibold">Development preview.</strong> Every product, retailer, price and stock status
        here is a made-up sample for testing the layout. Nothing is for sale and no link leaves Look Palette.
      </p>
    </div>
  );
}
