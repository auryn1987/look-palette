"use client";

import { useId, useState, useSyncExternalStore } from "react";
import {
  type PaletteColors,
  PALETTE_CARD_HEIGHT,
  PALETTE_CARD_WIDTH,
  drawPaletteCard,
  paletteCardFilename,
} from "@/lib/palette-image";
import { savePalette, useLibrary } from "./palette-library";
import { type SeasonSlug, paletteGuidePath } from "@/lib/seasons";

type PaletteActionsProps = PaletteColors & {
  slug: SeasonSlug;
  name: string;
  className?: string;
  /** Lower-emphasis text buttons, e.g. under a primary action on a result. */
  quiet?: boolean;
};

const noSubscription = () => () => {};

const outlineButton = "button-outline";
const quietButton =
  "inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold text-stone-700 underline-offset-4 hover:text-ink hover:underline";

/**
 * Share, copy-link and PNG download for one palette. Shared links are the
 * plain guide URL: no answers, scores, storage data or origin marker.
 */
export function PaletteActions({
  slug,
  name,
  className,
  quiet = false,
  ...palette
}: PaletteActionsProps) {
  const selected = useLibrary().saved?.slug === slug;
  const buttonClass = quiet ? quietButton : outlineButton;
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false,
  );
  const [status, setStatus] = useState("");
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const manualId = useId();

  const shareUrl = () => `${window.location.origin}${paletteGuidePath(slug)}`;

  async function copyLink() {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setManualUrl(null);
      setStatus("Link copied.");
    } catch {
      setManualUrl(url);
      setStatus("Your browser blocked copying. Select the link below to copy it.");
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: `${name} color palette`,
        text: `Explore the ${name} seasonal color palette on Look Palette.`,
        url: shareUrl(),
      });
      setStatus("");
    } catch (error) {
      // Closing the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copyLink();
    }
  }

  async function download() {
    const canvas = document.createElement("canvas");
    canvas.width = PALETTE_CARD_WIDTH;
    canvas.height = PALETTE_CARD_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) {
      setStatus("Sorry, your browser can't create the image.");
      return;
    }

    await document.fonts?.ready;
    drawPaletteCard(context, { slug, name, ...palette }, getComputedStyle(document.body).fontFamily);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) {
      setStatus("Sorry, your browser can't create the image.");
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = paletteCardFilename(slug);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setStatus(`${name} palette image downloaded.`);
  }

  return (
    <div className={className}>
      <div
        role="group"
        aria-label={`Share or save the ${name} palette`}
        className={quiet ? "flex flex-wrap justify-center gap-x-2" : "flex flex-wrap gap-2"}
      >
        {canShare ? (
          <button type="button" className={buttonClass} onClick={share} aria-label={`Share the ${name} palette`}>
            Share
          </button>
        ) : null}
        <button type="button" className={buttonClass} onClick={copyLink} aria-label={`Copy link to the ${name} palette`}>
          Copy link
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={download}
          aria-label={`Download PNG of the ${name} palette`}
        >
          Download PNG
        </button>
        <button
          type="button"
          className={buttonClass}
          data-clarity-mask="true"
          aria-label={selected ? `Remove from My palette: ${name}` : `Save as my palette: ${name}`}
          onClick={() => {
            const persisted = savePalette(selected ? "" : slug);
            setStatus(persisted
              ? selected ? "Palette removed." : "Palette saved on this device."
              : "Device storage unavailable. This change lasts only for this visit.");
          }}
        >
          {selected ? "Remove from My palette" : "Save as my palette"}
        </button>
      </div>
      {/* Quiet: no reserved height (it sits at the end of a card); the
          region stays in the page so announcements still work. */}
      <p role="status" className={quiet ? "text-center text-sm text-stone-600 not-empty:mt-1" : "mt-2 min-h-5 text-sm text-stone-600"}>
        {status}
      </p>
      {manualUrl ? (
        <div className="mt-1">
          <label htmlFor={manualId} className="text-sm font-semibold text-stone-800">
            Link to the {name} palette
          </label>
          <input
            id={manualId}
            readOnly
            value={manualUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="field mt-1"
          />
        </div>
      ) : null}
    </div>
  );
}
