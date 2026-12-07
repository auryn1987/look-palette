import Image from "next/image";
import Link from "next/link";
import { PrivacyChoicesButton } from "@/components/consent/privacy-choices-button";
import { EarlyAccessForm } from "@/components/early-access-form";
import { getArticles } from "@/lib/blog/articles";
import { footerGroups, socialLinks } from "@/lib/site-data";

/** `privacyChoices` shows the control that reopens consent preferences. */
export function SiteFooter({ privacyChoices = false }: { privacyChoices?: boolean }) {
  const year = new Date().getFullYear();
  // The blog is linked once it has something to read here: published
  // articles in production, drafts too on staging.
  const groups = getArticles().length > 0
    ? footerGroups.map((group) =>
        group.title === "Look Palette"
          ? { ...group, links: [{ href: "/blog", label: "Blog" }, ...group.links] }
          : group,
      )
    : footerGroups;

  return (
    <footer className="mt-20 bg-ink text-white">
      <div className="shell py-12">
        <div className="grid gap-10 xl:grid-cols-[1.1fr_1.3fr]">
          <div>
            <Link className="font-display text-4xl tracking-wide" href="/">
              LOOK PALETTE
            </Link>
            <p className="mt-4 max-w-md text-sm leading-7 text-white/70">
              Find your seasonal palette and use it to choose clothing in
              colors that suit you. The assessment, palette guides and color
              picker are free; seasonal shopping is in development.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {socialLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="opacity-75 transition hover:opacity-100"
                >
                  <Image
                    src={link.icon}
                    alt={link.label}
                    width={link.size}
                    height={link.size}
                    style={{ width: `${link.size}px`, height: "auto" }}
                  />
                </a>
              ))}
            </div>
          </div>

          <div className="grid gap-8 md:grid-cols-[1fr_1fr_1.2fr]">
            {groups.map((group) => (
              <div key={group.title}>
                <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white/60">
                  {group.title}
                </h2>
                <div className="mt-4 space-y-3">
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      className="block text-sm text-white/75 transition hover:text-white"
                      href={link.href}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-8 border-t border-white/10 pt-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-white/60">
              Shopping updates
            </p>
            <p className="mt-3 max-w-lg text-sm leading-7 text-white/70">
              Optional: hear when Look Palette&apos;s upcoming seasonal shopping
              features are ready to try. Not needed for the free assessment.
            </p>
          </div>
          <EarlyAccessForm source="footer" buttonLabel="Notify me" />
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-sm text-white/55">
          <span>&copy; {year} Look Palette. All rights reserved.</span>
          {privacyChoices ? (
            <PrivacyChoicesButton className="min-h-11 text-white/75 underline underline-offset-4 transition hover:text-white" />
          ) : null}
        </div>
      </div>
    </footer>
  );
}
