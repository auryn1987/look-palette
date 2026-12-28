import { ContactForm } from "@/components/contact-form";
import { PageHeader } from "@/components/page-header";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  path: "/contact",
  title: "Contact Us",
  description: "Have a question? Contact Look Palette and we will get back to you.",
});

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
        path="/contact"
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Contact" }]}
        layout="editorial"
      />
      <div className="shell pt-6 pb-10 sm:pb-12 lg:pt-8 lg:pb-16">
        <div className="card editorial">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
