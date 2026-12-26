"use client";

import type { ChangeEvent, KeyboardEvent, MouseEvent } from "react";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { describeColor } from "@/lib/color-description";
import { averageColor } from "@/lib/sample-color";
import { PaletteComparison, StudioPaletteSelect } from "./palette-comparison";
import { useLibrary } from "./palette-library";

type ColorFormat = "hex" | "rgb" | "hsl" | "hsb";

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

function rgbToRgb(r: number, g: number, b: number) {
  return `rgb(${r}, ${g}, ${b})`;
}

function rgbToHsl(r: number, g: number, b: number) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let saturation = 0;

  if (delta !== 0) {
    saturation =
      lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);

    switch (max) {
      case red:
        hue = (green - blue) / delta + (green < blue ? 6 : 0);
        break;
      case green:
        hue = (blue - red) / delta + 2;
        break;
      default:
        hue = (red - green) / delta + 4;
        break;
    }

    hue /= 6;
  }

  return `hsl(${Math.round(hue * 360)}, ${Math.round(saturation * 100)}%, ${Math.round(
    lightness * 100,
  )}%)`;
}

function rgbToHsb(r: number, g: number, b: number) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    switch (max) {
      case red:
        hue = (green - blue) / delta + (green < blue ? 6 : 0);
        break;
      case green:
        hue = (blue - red) / delta + 2;
        break;
      default:
        hue = (red - green) / delta + 4;
        break;
    }

    hue /= 6;
  }

  const saturation = max === 0 ? 0 : delta / max;

  return `hsb(${Math.round(hue * 360)}, ${Math.round(saturation * 100)}%, ${Math.round(
    max * 100,
  )}%)`;
}

function convertColor(r: number, g: number, b: number, format: ColorFormat) {
  if (format === "rgb") {
    return rgbToRgb(r, g, b);
  }

  if (format === "hsl") {
    return rgbToHsl(r, g, b);
  }

  if (format === "hsb") {
    return rgbToHsb(r, g, b);
  }

  return rgbToHex(r, g, b);
}

type Mode = "pick" | "compare";
const modes: { value: Mode; label: string }[] = [
  { value: "pick", label: "Pick colors" },
  { value: "compare", label: "Compare with my palette" },
];

/** The homepage links to #compare, which opens the tool in comparison mode. */
function subscribeToHash(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

const MAX_COLORS = 16;
const COMPARE_HELP = "Tap a garment to compare its color with your palette. Lighting can shift the result.";
const START_HELP = "Select a point on the image or use the keyboard to sample colors.";

/** Crosshair position as fractions of the image width and height. */
type Point = { x: number; y: number };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * The most common colours in an image: pixels are grouped into coarse
 * colour bins, and each of the largest bins gives its average colour.
 */
function mainColors(canvas: HTMLCanvasElement, count: number) {
  const size = 64;
  const small = document.createElement("canvas");
  small.width = size;
  small.height = size;
  const context = small.getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(canvas, 0, 0, size, size);
  const data = context.getImageData(0, 0, size, size).data;
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bin.n++;
    bin.r += data[i];
    bin.g += data[i + 1];
    bin.b += data[i + 2];
    bins.set(key, bin);
  }
  return [...bins.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((bin) => rgbToHex(Math.round(bin.r / bin.n), Math.round(bin.g / bin.n), Math.round(bin.b / bin.n)));
}

function formatHex(hex: string, format: ColorFormat) {
  const red = Number.parseInt(hex.slice(1, 3), 16);
  const green = Number.parseInt(hex.slice(3, 5), 16);
  const blue = Number.parseInt(hex.slice(5, 7), 16);
  return convertColor(red, green, blue, format);
}

export function ImageColorPicker() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const swatchListRef = useRef<HTMLUListElement | null>(null);
  const paletteTextRef = useRef<HTMLTextAreaElement | null>(null);
  // Shown when the browser blocks copying a single colour: a field to copy by hand.
  const [manualCopy, setManualCopy] = useState<string | null>(null);
  const manualCopyId = useId();
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageSource, setImageSource] = useState<string | null>(null);
  // Swatches are stored as hex and only formatted for display, so switching
  // between formats never has to parse a formatted string.
  const [hexColors, setHexColors] = useState<string[]>([]);
  const [format, setFormat] = useState<ColorFormat>("hex");
  const colors = hexColors.map((hex) => formatHex(hex, format));
  const [copied, setCopied] = useState<number | null>(null);
  const [helpText, setHelpText] = useState(START_HELP);
  const [ready, setReady] = useState(false);
  const [point, setPoint] = useState<Point>({ x: 0.5, y: 0.5 });
  const [pointColor, setPointColor] = useState<string | null>(null);
  // The color compared with the palette: an average, so fabric texture
  // doesn't change the result.
  const [areaColor, setAreaColor] = useState("");
  const { studioPalette, open } = useLibrary();
  const linkedMode = useSyncExternalStore<Mode>(
    subscribeToHash,
    () => (window.location.hash === "#compare" ? "compare" : "pick"),
    () => "pick",
  );
  const [chosenMode, setChosenMode] = useState<Mode | null>(null);
  const comparing = (chosenMode ?? linkedMode) === "compare";
  const instructionsId = useId();

  function redrawDisplay(image: HTMLImageElement) {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const maxWidth = 900;
    const maxHeight = 620;
    const ratio = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
    const width = Math.round(image.width * ratio);
    const height = Math.round(image.height * ratio);

    canvas.width = width;
    canvas.height = height;
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const offscreen = document.createElement("canvas");
    offscreen.width = image.width;
    offscreen.height = image.height;
    const offscreenContext = offscreen.getContext("2d");

    if (!offscreenContext) {
      return;
    }

    offscreenContext.drawImage(image, 0, 0);
    offscreenCanvasRef.current = offscreen;
    setReady(true);
    moveTo({ x: 0.5, y: 0.5 });
  }

  function colorAt({ x, y }: Point) {
    const offscreen = offscreenCanvasRef.current;
    const context = offscreen?.getContext("2d");
    if (!offscreen || !context) {
      return null;
    }
    const px = Math.min(offscreen.width - 1, Math.floor(x * offscreen.width));
    const py = Math.min(offscreen.height - 1, Math.floor(y * offscreen.height));
    const pixel = context.getImageData(px, py, 1, 1).data;
    return rgbToHex(pixel[0], pixel[1], pixel[2]);
  }

  function moveTo(next: Point) {
    const clamped = { x: clamp(next.x), y: clamp(next.y) };
    setPoint(clamped);
    setPointColor(colorAt(clamped));
    const offscreen = offscreenCanvasRef.current;
    setAreaColor(offscreen ? averageColor(offscreen, offscreen.width, offscreen.height, clamped) : "");
  }

  function addColors(colorsToAdd: string[]) {
    const added: string[] = [];
    setHexColors((current) => {
      const next = [...current];
      for (const color of colorsToAdd) {
        if (!next.includes(color) && next.length < MAX_COLORS) {
          next.push(color);
          added.push(color);
        }
      }
      return next;
    });
    return added;
  }

  function sampleAt(target: Point) {
    const color = colorAt(target);
    if (!color) {
      return;
    }
    const full = hexColors.length >= MAX_COLORS;
    const duplicate = hexColors.includes(color);
    addColors([color]);
    setHelpText(
      full
        ? `The palette is full (${MAX_COLORS} colors). Remove one to add ${color}.`
        : duplicate
          ? `${color} (${describeColor(color)}) is already in your palette.`
          : `Added ${color}, ${describeColor(color)}.`,
    );
  }

  function addMainColors() {
    const offscreen = offscreenCanvasRef.current;
    if (!offscreen) {
      return;
    }
    const found = mainColors(offscreen, 6).filter((color) => !hexColors.includes(color));
    const room = MAX_COLORS - hexColors.length;
    const added = found.slice(0, room);
    addColors(added);
    setHelpText(
      added.length
        ? `Added ${added.length} main color${added.length === 1 ? "" : "s"}: ${added
            .map((color) => `${color} (${describeColor(color)})`)
            .join(", ")}.`
        : "No new main colors to add.",
    );
  }

  /** Arrow keys move the crosshair (Shift for larger steps); Enter or Space adds its color. */
  function handleSamplerKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: point.x - step, y: point.y },
      ArrowRight: { x: point.x + step, y: point.y },
      ArrowUp: { x: point.x, y: point.y - step },
      ArrowDown: { x: point.x, y: point.y + step },
      Home: { x: 0, y: point.y },
      End: { x: 1, y: point.y },
    };
    if (moves[event.key]) {
      event.preventDefault();
      moveTo(moves[event.key]);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!comparing) sampleAt(point);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setImageSource(objectUrl);
    setHexColors([]);
    setCopied(null);
    setReady(false);
    setHelpText("Select a point on the image, or move the crosshair with the arrow keys and press Enter, to add colors.");

    const image = new window.Image();
    image.onload = () => redrawDisplay(image);
    // Not an image the browser can open (e.g. a renamed or damaged file):
    // say so instead of showing an empty frame.
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setImageSource(null);
      setHelpText("That file couldn't be opened as an image. Try a JPEG, PNG or WebP file.");
    };
    image.src = objectUrl;
    // Choosing the same file again should still trigger a change.
    event.target.value = "";
  }

  function handleCanvasClick(event: MouseEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const target = {
      x: clamp((event.clientX - rect.left) / rect.width),
      y: clamp((event.clientY - rect.top) / rect.height),
    };
    moveTo(target);
    if (!comparing) sampleAt(target);
  }

  // Copy feedback follows the palette guides (PaletteActions): a status
  // message on success, and a field to copy from by hand when the browser
  // blocks the clipboard.
  async function copyColor(color: string, index: number) {
    try {
      await navigator.clipboard.writeText(color);
      setManualCopy(null);
      setCopied(index);
      setHelpText(`Copied ${color}.`);
      window.setTimeout(() => setCopied(null), 1200);
    } catch {
      setManualCopy(color);
      setHelpText("Your browser blocked copying. Select the color value below to copy it.");
    }
  }

  async function copyPalette() {
    try {
      await navigator.clipboard.writeText(colors.join(",\n"));
      setManualCopy(null);
      setHelpText("Palette copied to your clipboard.");
    } catch {
      setManualCopy(null);
      setHelpText("Your browser blocked copying. The palette is selected in the text box below; copy it from there.");
      paletteTextRef.current?.focus();
      paletteTextRef.current?.select();
    }
  }

  function removeColor(index: number) {
    const removed = colors[index];
    const remaining = hexColors.length - 1;
    setHexColors((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setManualCopy(null);
    setHelpText(
      remaining > 0
        ? `Removed ${removed}. ${remaining} ${remaining === 1 ? "color" : "colors"} left.`
        : `Removed ${removed}. No colors left.`,
    );
    // Keep focus in the palette: the next swatch (or the previous one if the
    // last was removed); with none left, the image sampler or Upload.
    window.requestAnimationFrame(() => {
      const buttons = swatchListRef.current?.querySelectorAll<HTMLButtonElement>("[data-copy-color]");
      const next = buttons?.[Math.min(index, buttons.length - 1)];
      if (next) {
        next.focus();
        return;
      }
      const sampler = document.querySelector<HTMLElement>("[role=application]");
      (sampler ?? fileInputRef.current)?.focus();
    });
  }

  const canReset = imageSource !== null || hexColors.length > 0;

  function reset() {
    if (!canReset) return;
    setImageSource(null);
    setHexColors([]);
    setCopied(null);
    setManualCopy(null);
    setReady(false);
    setPointColor(null);
    setAreaColor("");
    setHelpText("Image and picked colors cleared. Upload an image to start again.");
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    // Focus moves to Upload, the next useful control, not the page body.
    fileInputRef.current?.focus();
  }

  const outlineButton =
    "inline-flex min-h-11 items-center justify-center max-w-full border border-stone-400 bg-white px-4 text-sm font-semibold text-stone-950 transition hover:border-ink";

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* The tool, straight under the page header (DESIGN.md, "Page headers").
          Upload is the primary action, format a compact secondary control,
          reset a text button. */}
      <section aria-label="Color Studio" data-audit="tool">
        <div className="mb-4 flex flex-wrap" role="group" aria-label="Tool mode">
          {modes.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={comparing === (value === "compare")}
              onClick={() => setChosenMode(value)}
              className="min-h-11 border-b-2 border-stone-300 px-3 text-sm font-semibold text-stone-700 first:pl-0 hover:text-ink aria-pressed:border-ink aria-pressed:text-ink"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3" role="group" aria-label="Picker controls">
          <label className="button-primary w-full cursor-pointer sm:w-auto focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
            Upload image
            {/* sr-only rather than hidden so keyboard users can reach it. */}
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
          </label>
          {comparing ? (
            <StudioPaletteSelect className="inline-flex flex-wrap items-center gap-2 text-sm font-medium text-stone-700" />
          ) : (
            <label className="inline-flex flex-wrap items-center gap-2 text-sm font-medium text-stone-700">
              Format
              <select
                aria-label="Color format"
                className="select"
                value={format}
                onChange={(event) => setFormat(event.target.value as ColorFormat)}
              >
                <option value="hex">HEX</option>
                <option value="rgb">RGB</option>
                <option value="hsl">HSL</option>
                <option value="hsb">HSB</option>
              </select>
            </label>
          )}
          {/* Grouped with Upload and Format. aria-disabled rather than
              disabled, so it stays in the tab order and is announced as
              unavailable while there is nothing to clear. */}
          <button
            type="button"
            onClick={reset}
            aria-disabled={!canReset}
            className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-stone-700 underline underline-offset-4 hover:text-ink aria-disabled:cursor-not-allowed aria-disabled:text-stone-500 aria-disabled:no-underline"
          >
            Reset
          </button>
        </div>
        <p className="measure mt-3 leading-7 text-stone-600" aria-live="polite">
          {comparing && !helpText.startsWith("That file") ? COMPARE_HELP : helpText}
        </p>

        <div className="mt-4 border border-dashed border-stone-300 bg-white/70 p-3 sm:p-4">
          {imageSource ? (
            <>
              <p id={instructionsId} className="mb-3 text-sm leading-6 text-stone-700">
                Keyboard: focus the image, move the crosshair with the arrow keys (hold Shift for bigger steps){comparing ? " " : ", "}
                {comparing ? "to compare another color." : "then press Enter or Space to add its color."}
              </p>
              {/* Comparing: the result sits beside the image on wide screens. */}
              <div className={comparing ? "lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center lg:gap-10" : undefined}>
              {/* A two-dimensional control has no native equivalent; role="application" lets
                  screen readers pass the arrow keys through. */}
              <div
                role="application"
                aria-label="Image color sampler"
                aria-describedby={instructionsId}
                tabIndex={0}
                onKeyDown={handleSamplerKey}
                className="relative mx-auto w-fit max-w-full outline-none focus-visible:ring-4 focus-visible:ring-ink focus-visible:ring-offset-2"
              >
                <canvas
                  ref={canvasRef}
                  aria-hidden="true"
                  className="block max-w-full cursor-crosshair"
                  onClick={handleCanvasClick}
                />
                {ready ? (
                  <span
                    aria-hidden="true"
                    data-testid="sampler-crosshair"
                    className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_#000]"
                    style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
                  />
                ) : null}
              </div>
              {ready && comparing ? (
                <div className="mt-4 max-w-md lg:mt-0">
                  <PaletteComparison hex={areaColor} palette={studioPalette} />
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    data-clarity-mask="true"
                    onClick={() => open(studioPalette.slug)}
                    className={outlineButton}
                  >
                    Explore this palette
                  </button>
                </div>
              ) : null}
              </div>
              {ready && !comparing ? (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <p className="flex items-center gap-3 text-sm text-stone-800" aria-live="polite" aria-atomic="true">
                    <span
                      aria-hidden="true"
                      className="inline-block size-8 shrink-0 border border-black/20"
                      style={{ backgroundColor: pointColor ?? "transparent" }}
                    />
                    <span>
                      Crosshair at {Math.round(point.x * 100)}% across, {Math.round(point.y * 100)}% down:{" "}
                      {pointColor ? `${formatHex(pointColor, format)}, ${describeColor(pointColor)}` : "no color"}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => sampleAt(point)} className={outlineButton}>
                      Add color at crosshair
                    </button>
                    <button type="button" onClick={addMainColors} className={outlineButton}>
                      Add main colors
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex h-48 items-center justify-center bg-stone-100 px-4 text-center text-stone-700 sm:h-72">
              {comparing
                ? "Upload a photo of a garment to compare its color with your palette."
                : "Upload an image to start sampling colors."}
            </div>
          )}
        </div>
      </section>

      {comparing ? null : (
      <section aria-labelledby="picked-colors-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="picked-colors-heading" className="card-title">Picked colors</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">
              Up to {MAX_COLORS} swatches. Select a color value to copy it.
            </p>
          </div>
          {colors.length ? (
            <button type="button" onClick={copyPalette} className={outlineButton}>
              Copy full palette
            </button>
          ) : null}
        </div>

        {colors.length ? (
          <>
            {manualCopy ? (
              <div className="mt-4 max-w-sm">
                <label htmlFor={manualCopyId} className="text-sm font-semibold text-stone-800">
                  Color value to copy
                </label>
                <input
                  id={manualCopyId}
                  readOnly
                  value={manualCopy}
                  autoFocus
                  onFocus={(event) => event.currentTarget.select()}
                  className="field mt-1"
                />
              </div>
            ) : null}
            <ul ref={swatchListRef} className="mt-4 grid grid-cols-2 max-[19rem]:grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {colors.map((color, index) => (
                <li key={`${color}-${index}`} className="border border-stone-200 bg-white p-3">
                  {/* Painted with the exact sampled value. */}
                  <div
                    className="h-20 border border-black/10 sm:h-24"
                    style={{ backgroundColor: hexColors[index] }}
                  />
                  <button
                    type="button"
                    data-copy-color
                    onClick={() => copyColor(color, index)}
                    className="mt-2 flex min-h-11 w-full items-center break-all text-left text-sm font-semibold text-stone-900"
                  >
                    {copied === index ? (
                      "Copied"
                    ) : (
                      <>
                        <span className="sr-only">Copy </span>
                        {color}
                      </>
                    )}
                  </button>
                  <p className="text-sm text-stone-700">{describeColor(hexColors[index])}</p>
                  <button
                    type="button"
                    onClick={() => removeColor(index)}
                    className="mt-1 min-h-11 text-xs font-semibold uppercase tracking-[0.14em] text-stone-700 underline-offset-4 hover:underline"
                  >
                    Remove<span className="sr-only"> {color}</span>
                  </button>
                </li>
              ))}
            </ul>

            <textarea
              ref={paletteTextRef}
              readOnly
              aria-label="Picked colors as text"
              value={colors.join(",\n")}
              className="field mt-4 min-h-32"
            />
          </>
        ) : (
          <p className="mt-4 bg-stone-50 p-4 text-stone-600">Your sampled palette will appear here.</p>
        )}
      </section>
      )}
    </div>
  );
}
