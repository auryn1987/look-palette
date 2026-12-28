import { ImageColorPicker } from "@/components/image-color-picker";
import { PageHeader } from "@/components/page-header";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  path: "/tools/color-picker",
  title: "Color Studio: Image Color Picker and Palette Match",
  description:
    "Upload a photo to compare a garment with your seasonal palette, or pick its colors and copy them as HEX, RGB, HSL or HSB. Your image stays on your device.",
});

export default function ColorPickerPage() {
  return (
    // The homepage links to #compare. The target is the whole page, so it opens at the top.
    <div id="compare" className="scroll-mt-24">
      <PageHeader
        title="Color Studio"
        description={
          <p>
            Pick colors from a photo, or check a garment against your palette. Your image stays on this device.
          </p>
        }
        path="/tools/color-picker"
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Tools", href: "/tools" }, { name: "Color Studio" }]}
      />
      {/* The tool starts right under the header. */}
      <div className="shell pt-5 pb-10 sm:pt-6 sm:pb-12 lg:pb-16">
        <ImageColorPicker />
      </div>
    </div>
  );
}
