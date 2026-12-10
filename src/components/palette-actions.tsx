"use client";

import { useId, useState, useSyncExternalStore } from "react";
import {
  PALETTE_CARD_HEIGHT,
  PALETTE_CARD_WIDTH,
  drawPaletteCard,
  paletteCardFilename,
} from "@/lib/palette-image";
import { type SeasonSlug, paletteGuidePath } from "@/lib/seasons";

interface PaletteActionsProps {
  slug: SeasonSlug;
  name: string;
  subtitle?: string;
  bestColors: readonly string[];
  bestNeutrals: readonly string[];
  className?: string;
}

const noSubscription = () => () => {};

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-900 hover:border-stone-500";

/**
 * Share, copy-link and PNG download for one palette. Shared links are the
 * plain guide URL: no answers, scores, storage data or origin marker.
 */
export function PaletteActions({ slug, name, subtitle, bestColors, bestNeutrals, className }: PaletteActionsProps) {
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
    drawPaletteCard(context, { slug, name, subtitle, bestColors, bestNeutrals }, getComputedStyle(document.body).fontFamily);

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
      <div role="group" aria-label={`Share or save the ${name} palette`} className="flex flex-wrap gap-2">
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
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-stone-600">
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
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          />
        </div>
      ) : null}
    </div>
  );
}
