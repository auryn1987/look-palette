"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type Palette = {
  slug: string;
  name: string;
  shortDescription: string;
  colors: string[];
  bestColors: string[];
};
const key = "look-palette:favorite";
const changed = "look-palette:favorite-changed";
let temporary: string | undefined;
function read() {
  if (temporary !== undefined) return temporary;
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
  };
}
export function savePalette(slug: string) {
  try {
    if (slug) localStorage.setItem(key, slug);
    else localStorage.removeItem(key);
    temporary = undefined;
  } catch {
    temporary = slug;
  }
  window.dispatchEvent(new Event(changed));
  return temporary === undefined;
}

const Library = createContext<{
  palettes: Palette[];
  saved?: Palette;
  open: (slug: string) => void;
  /** The season Color Studio compares with: the last choice, else the saved palette. */
  studioPalette: Palette;
  chooseStudioPalette: (slug: string) => void;
} | null>(null);
export function useLibrary() {
  const value = useContext(Library);
  if (!value) throw new Error("Missing PaletteLibrary");
  return value;
}
export function PaletteLibrary({ palettes, children }: { palettes: Palette[]; children: ReactNode }) {
  const slug = useSyncExternalStore(subscribe, read, () => "");
  const saved = palettes.find((p) => p.slug === slug);
  const [view, open] = useState<string | null>(null);
  // Kept in memory only, so it carries from the homepage to the full tool
  // without appearing in the URL or in storage. Saving or removing a palette
  // replaces it.
  const [choice, setChoice] = useState<{ slug: string; saved?: string }>();
  const studioSlug = choice && choice.saved === saved?.slug ? choice.slug : (saved?.slug ?? "light-spring");
  const studioPalette = palettes.find((p) => p.slug === studioSlug)!;
  const chooseStudioPalette = (next: string) => setChoice({ slug: next, saved: saved?.slug });
  return (
    <Library.Provider value={{ palettes, saved, open, studioPalette, chooseStudioPalette }}>
      {children}
      {view !== null && <PaletteDialog start={view} close={() => open(null)} />}
    </Library.Provider>
  );
}

export function MyPalette() {
  const { saved, open } = useLibrary();
  return (
    <button
      type="button"
      className="my-palette"
      data-clarity-mask="true"
      aria-haspopup="dialog"
      onClick={() => open(saved?.slug ?? "")}
    >
      <svg
        width="16"
        height="20"
        viewBox="0 0 20 24"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <path d="M3 2H17V21L10 16L3 21Z" />
      </svg>
      <span>{saved?.name ?? "My palette"}</span>
    </button>
  );
}

export function QuickView({ slug }: { slug: string }) {
  const { palettes, open } = useLibrary();
  const palette = palettes.find((p) => p.slug === slug)!;
  return (
    <button
      type="button"
      className="quick-view"
      aria-haspopup="dialog"
      aria-label={`Quick view of ${palette.name} palette`}
      onClick={() => open(slug)}
    >
      Quick view
    </button>
  );
}

function PaletteDialog({ start, close }: { start: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { palettes, saved } = useLibrary();
  const [slug, select] = useState(start);
  const palette = palettes.find((p) => p.slug === slug);
  const [shade, setShade] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      data-clarity-mask="true"
      ref={dialog}
      className="palette-dialog"
      aria-labelledby="palette-title"
      onClose={(e) => {
        if (!e.currentTarget.open) close();
      }}
    >
      <div className="wardrobe-row">
        <h2 id="palette-title">{palette?.name ?? "Choose your season"}</h2>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          ×
        </button>
      </div>
      <label>
        Palette
        <select
          className="select"
          value={slug}
          onChange={(e) => {
            select(e.target.value);
            setShade("");
            setNotice("");
          }}
        >
          <option value="" disabled>
            Choose a palette
          </option>
          {palettes.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {palette && (
        <>
          <p>{palette.shortDescription}</p>
          <div className="quick-colors">
            {palette.colors.map((hex) => (
              <button
                key={hex}
                style={{ backgroundColor: hex }}
                aria-label={`Show color ${hex}`}
                onClick={() => setShade(hex.toUpperCase())}
              />
            ))}
          </div>
          <output>{shade || "Select a shade for its hex code"}</output>
          <div className="wardrobe-row">
            <button
              className="button-primary"
              onClick={() => {
                const next = palette === saved ? "" : slug;
                savePalette(next);
                if (temporary !== undefined)
                  setNotice(
                    next
                      ? "Storage unavailable. Saved for this page only."
                      : "Storage unavailable. Removed for this page only.",
                  );
                else dialog.current?.close();
              }}
            >
              {palette === saved ? "Remove saved palette" : "Save my palette"}
            </button>
            <a href={`/palettes/${palette.slug}`}>Full guide →</a>
          </div>
          <p role="status">
            {notice || (palette === saved
              ? "Saved only on this device. You can remove it here."
              : "Saves only on this device.")}
          </p>
        </>
      )}
    </dialog>
  );
}
