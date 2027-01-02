import Image from "next/image";
import Link from "next/link";
import { PrivacyChoicesButton } from "@/components/consent/privacy-choices-button";
import { CopyrightYear } from "@/components/copyright-year";
import { getArticles } from "@/lib/blog/articles";
import { FooterSignup, ShoppingUpdatesLink } from "@/components/footer-signup";
import { footerGroups, socialLinks } from "@/lib/site-data";

export function SiteFooter({ privacyChoices = false }: { privacyChoices?: boolean }) {
  const showBlog = getArticles().length > 0;
  return (
    <footer className="wardrobe-footer">
      <div className="wardrobe-shell">
        <FooterSignup />
        <div className="footer-links">
          <Link className="wardrobe-logo" href="/">
            Look Palette
          </Link>
          <div className="footer-pages">
            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="eyebrow">{group.title}</h2>
                {group.title === "Look Palette" && showBlog && <Link href="/blog">Blog</Link>}
                {group.links.map((link) => (
                  <Link key={link.href} href={link.href}>
                    {link.label}
                  </Link>
                ))}
                {group.title === "Explore" && <ShoppingUpdatesLink />}
              </div>
            ))}
          </div>
          <div className="socials">
            {socialLinks.map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                <Image src={link.icon} alt={link.label} width={link.size} height={link.size} />
              </a>
            ))}
          </div>
        </div>
        <div className="copyright">
          <span>© <CopyrightYear renderedYear={new Date().getFullYear()} /> Look Palette</span>
          {privacyChoices && <PrivacyChoicesButton className="underline underline-offset-4" />}
        </div>
      </div>
    </footer>
  );
}
