"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { shopNavLink } from "@/components/shop/shop-links";

// "Shop" joins these links only when the layout passes `shopLink`, i.e.
// `isShopPreviewEnabled()`: preview builds until shopping launches
// (tests/public-content.test.ts).
const headerLinks = [
  { href: "/palettes", label: "Palette Guides" },
  { href: "/tools/color-picker", label: "Color Picker" },
  { href: "/faq", label: "FAQ" },
] as const;

// The free assessment's landing page, which also offers the 12 seasons to
// visitors who already know theirs.
const primaryLink = { href: "/tools/seasonal-color-analysis", label: "Find Your Season" };

export function SiteHeader({ shopLink = false }: { shopLink?: boolean }) {
  const links = shopLink ? [headerLinks[0], shopNavLink, ...headerLinks.slice(1)] : headerLinks;
  const pathname = usePathname();
  const menuId = useId();
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const logo = useRef<HTMLAnchorElement>(null);
  const lastLink = useRef<HTMLAnchorElement>(null);
  const desktopLink = useRef<HTMLAnchorElement>(null);

  function dismiss() {
    setOpenPath(null);
    toggle.current?.focus({ preventScroll: true });
  }

  // The menu remembers the path it was opened on, so navigating closes it
  // without needing an effect to reset state.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;

  useEffect(() => {
    if (!open) {
      return;
    }

    const container = header.current!;
    const desktop = window.matchMedia("(min-width: 64rem)");
    function onResize() {
      if (desktop.matches) {
        setOpenPath(null);
        desktopLink.current?.focus({ preventScroll: true });
      }
    }

    // The header contains the whole open menu, including its close button.
    // Inert also excludes the background from assistive technology.
    const background = [...container.parentElement!.children].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && element !== container && !element.inert,
    );
    for (const element of background) element.inert = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    toggle.current?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismiss();
      } else if (event.key === "Tab") {
        if (document.activeElement === (event.shiftKey ? logo.current : lastLink.current)) {
          event.preventDefault();
          (event.shiftKey ? lastLink : logo).current?.focus();
        }
      }
    }

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    onResize();
    return () => {
      desktop.removeEventListener("change", onResize);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      for (const element of background) element.inert = false;
    };
  }, [open]);

  function closeMenu() {
    window.setTimeout(() => setOpenPath(null), 0);
  }

  return (
    <header ref={header} className="site-header sticky top-0 z-50 border-b border-white/10 bg-ink text-white">
      {open ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          tabIndex={-1}
          onClick={dismiss}
        />
      ) : null}

      <div className={open ? "relative z-50 max-h-dvh overflow-y-auto" : "relative z-50"}>
        <div className="shell flex items-center justify-between gap-3 py-3 text-white sm:gap-6 sm:py-4">
          <Link
            ref={logo}
            className="inline-flex min-h-11 items-center font-display text-[1.65rem] tracking-wide text-white sm:text-3xl md:text-4xl"
            href="/"
            onClick={closeMenu}
          >
            LOOK PALETTE
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-white/85 lg:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                className="inline-flex min-h-11 items-center transition-opacity hover:opacity-80"
                href={link.href}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center lg:flex">
            <Link ref={desktopLink} className="button-primary bg-accent!" href={primaryLink.href}>
              {primaryLink.label}
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10 lg:hidden"
            ref={toggle}
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => open ? dismiss() : setOpenPath(pathname)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>

        {open ? (
          <nav
            id={menuId}
            className="border-t border-white/10 bg-ink text-white lg:hidden"
            aria-label="Mobile"
          >
            <div className="shell flex flex-col gap-1 py-3">
              {links.map((link) => (
                <Link
                  key={link.href}
                  className="rounded-xl px-3 py-3 text-base text-white/85 transition hover:bg-white/10 hover:text-white"
                  href={link.href}
                  onClick={closeMenu}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                ref={lastLink}
                className="mt-2 rounded-full bg-accent px-3 py-3 text-center font-semibold text-white"
                href={primaryLink.href}
                onClick={closeMenu}
              >
                {primaryLink.label}
              </Link>
            </div>
          </nav>
        ) : null}
      </div>
    </header>
  );
}

function MenuIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
