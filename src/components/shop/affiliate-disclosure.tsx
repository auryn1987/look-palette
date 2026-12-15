/**
 * Must sit next to retailer links (Channel3 publisher terms s.9: "clearly and
 * conspicuously disclose, near those links"; FTC endorsement guides).
 * Today it also explains that the preview has no links at all. Owner decision
 * 2026-12-15: no "at no extra cost" claim and no absolute claim that
 * commissions never influence selection.
 */
export function AffiliateDisclosure({ preview }: { preview: boolean }) {
  return (
    <p className="text-xs leading-5 text-stone-600">
      <strong className="font-semibold text-stone-700">How we earn money:</strong> Look Palette may earn a commission
      when you buy through retailer links. We recommend products from participating retailers based on how well their
      colors suit each season.
      {preview ? " This preview has no retailer links, so nothing here earns a commission." : null}
    </p>
  );
}
