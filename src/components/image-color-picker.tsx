"use client";

import type { ChangeEvent, KeyboardEvent, MouseEvent } from "react";
import { useId, useRef, useState } from "react";
import { describeColor } from "@/lib/color-description";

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

const MAX_COLORS = 16;
const START_HELP = "Upload an image, then click it or use the keyboard to sample colors.";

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
      sampleAt(point);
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
    setHelpText("Click the image, or move the crosshair with the arrow keys and press Enter, to add colors.");

    const image = new window.Image();
    image.onload = () => redrawDisplay(image);
    image.src = objectUrl;
  }

  function handleCanvasClick(event: MouseEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const target = {
      x: clamp((event.clientX - rect.left) / rect.width),
      y: clamp((event.clientY - rect.top) / rect.height),
    };
    moveTo(target);
    sampleAt(target);
  }

  async function copyColor(color: string, index: number) {
    await navigator.clipboard.writeText(color);
    setCopied(index);
    window.setTimeout(() => setCopied(null), 1200);
  }

  async function copyPalette() {
    await navigator.clipboard.writeText(colors.join(",\n"));
    setHelpText("Palette copied to your clipboard.");
  }

  function removeColor(index: number) {
    setHexColors((current) => current.filter((_, currentIndex) => currentIndex !== index));
  }

  function reset() {
    setImageSource(null);
    setHexColors([]);
    setCopied(null);
    setReady(false);
    setPointColor(null);
    setHelpText(START_HELP);
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  return (
    <div className="space-y-8">
      <div className="surface rounded-4xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold">Image color picker</h2>
            <p className="mt-2 leading-7 text-stone-600" aria-live="polite">
              {helpText}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="inline-flex min-h-12 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-black bg-white px-5 py-3 text-sm font-semibold text-stone-950 transition focus-within:ring-2 focus-within:ring-black focus-within:ring-offset-2 hover:border-black! hover:bg-black! hover:text-white!">
              Upload image
              {/* sr-only rather than hidden so keyboard users can reach it. */}
              <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
            </label>
            <select
              aria-label="Color format"
              className="min-h-12 rounded-full border border-black bg-white px-5 py-3 text-sm font-semibold text-stone-950"
              value={format}
              onChange={(event) => setFormat(event.target.value as ColorFormat)}
            >
              <option value="hex">HEX</option>
              <option value="rgb">RGB</option>
              <option value="hsl">HSL</option>
              <option value="hsb">HSB</option>
            </select>
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full border border-black bg-white px-5 py-3 text-sm font-semibold text-stone-950 transition hover:border-black! hover:bg-black! hover:text-white!"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="mt-8 rounded-4xl border border-dashed border-stone-300 bg-white/70 p-4">
          {imageSource ? (
            <>
              <p id={instructionsId} className="mb-3 text-sm leading-6 text-stone-700">
                Keyboard: focus the image, move the crosshair with the arrow keys (hold Shift for bigger steps),
                then press Enter or Space to add its color.
              </p>
              {/* A two-dimensional control has no native equivalent; role="application" lets
                  screen readers pass the arrow keys through. */}
              <div
                role="application"
                aria-label="Image color sampler"
                aria-describedby={instructionsId}
                tabIndex={0}
                onKeyDown={handleSamplerKey}
                className="relative mx-auto w-fit max-w-full rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-ink focus-visible:ring-offset-2"
              >
                <canvas
                  ref={canvasRef}
                  aria-hidden="true"
                  className="block max-w-full cursor-crosshair rounded-3xl"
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
              {ready ? (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <p className="flex items-center gap-3 text-sm text-stone-800" aria-live="polite" aria-atomic="true">
                    <span
                      aria-hidden="true"
                      className="inline-block size-8 shrink-0 rounded-full border border-black/20"
                      style={{ backgroundColor: pointColor ?? "transparent" }}
                    />
                    <span>
                      Crosshair at {Math.round(point.x * 100)}% across, {Math.round(point.y * 100)}% down:{" "}
                      {pointColor ? `${formatHex(pointColor, format)}, ${describeColor(pointColor)}` : "no color"}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => sampleAt(point)}
                    className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full border border-black bg-white px-5 py-3 text-sm font-semibold text-stone-950 transition hover:border-black! hover:bg-black! hover:text-white!"
                  >
                    Add color at crosshair
                  </button>
                  <button
                    type="button"
                    onClick={addMainColors}
                    className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full border border-black bg-white px-5 py-3 text-sm font-semibold text-stone-950 transition hover:border-black! hover:bg-black! hover:text-white!"
                  >
                    Add main colors
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex h-72 items-center justify-center rounded-3xl bg-stone-100 text-center text-stone-700">
              Upload an image to start sampling colors.
            </div>
          )}
        </div>
      </div>

      <div className="surface rounded-4xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold">Picked colors</h2>
            <p className="mt-2 text-sm leading-7 text-stone-600">
              Up to {MAX_COLORS} swatches. Select a color value to copy it.
            </p>
          </div>
          {colors.length ? (
            <button
              type="button"
              onClick={copyPalette}
              className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full border border-black bg-white px-5 py-3 text-sm font-semibold text-stone-950 transition hover:border-black! hover:bg-black! hover:text-white!"
            >
              Copy full palette
            </button>
          ) : null}
        </div>

        {colors.length ? (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {colors.map((color, index) => (
                <div
                  key={`${color}-${index}`}
                  className="rounded-3xl border border-stone-200 bg-white p-4"
                >
                  <div
                    className="h-24 rounded-2xl border border-black/8"
                    style={{ backgroundColor: hexColors[index] }}
                  />
                  <button
                    type="button"
                    onClick={() => copyColor(color, index)}
                    className="mt-3 w-full text-left text-sm font-semibold text-stone-900"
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
                  <p className="mt-1 text-sm text-stone-700">{describeColor(hexColors[index])}</p>
                  <button
                    type="button"
                    onClick={() => removeColor(index)}
                    className="mt-2 min-h-6 text-xs font-semibold uppercase tracking-[0.14em] text-stone-700"
                  >
                    Remove<span className="sr-only"> {color}</span>
                  </button>
                </div>
              ))}
            </div>

            <textarea
              readOnly
              aria-label="Picked colors as text"
              value={colors.join(",\n")}
              className="mt-6 min-h-40 w-full rounded-3xl border border-stone-300 bg-white px-4 py-3 text-sm text-stone-700"
            />
          </>
        ) : (
          <div className="mt-6 rounded-3xl bg-stone-50 p-6 text-stone-600">
            Your sampled palette will appear here.
          </div>
        )}
      </div>
    </div>
  );
}
