"use client";

import Link from "next/link";

/** The product source failed. The palette and guides still work without it. */
export default function ShopSeasonError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="shell py-12">
      <div role="alert" className="surface max-w-2xl rounded-3xl p-6 sm:p-8">
        <h1 className="text-2xl font-semibold">Products couldn’t load</h1>
        <p className="mt-3 leading-7 text-stone-700">
          We couldn’t reach the product catalogue just now. Your palette is unaffected. Try again, or browse the palette
          guides in the meantime.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="button-primary" onClick={() => retry()}>
            Try again
          </button>
          <Link className="button-outline" href="/palettes">
            Palette guides
          </Link>
        </div>
      </div>
    </div>
  );
}
