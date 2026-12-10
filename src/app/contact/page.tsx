import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Have a question? Contact Look Palette and we will get back to you.",
};

export default function ContactPage() {
  return (
    <div>
      <PageHeader
        title="Contact us"
        description={
          <p>
            Have a question about seasonal color, our palettes, or Look Palette? Send a note and we will get back to
            you.
          </p>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Contact" }]}
      />
      <div className="shell section-space">
        <div className="card measure">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
