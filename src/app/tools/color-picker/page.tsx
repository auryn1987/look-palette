import type { Metadata } from "next";
import { ImageColorPicker } from "@/components/image-color-picker";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Image Color Picker",
  description:
    "Upload an image, sample its colors, and export a custom palette in multiple formats.",
};

export default function ColorPickerPage() {
  return (
    <div>
      <PageHeader
        title="Image Color Picker"
        description={
          <p>
            Upload a photo, click the swatches that catch your eye, and build a custom palette you can actually
            reuse.
          </p>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Tools", href: "/tools" }, { name: "Color Picker" }]}
      />
      {/* The tool starts right under the header. */}
      <div className="shell pt-5 pb-10 sm:pt-6 sm:pb-12 lg:pb-16">
        <ImageColorPicker />
      </div>
    </div>
  );
}
