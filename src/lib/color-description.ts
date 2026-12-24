/**
 * Plain-language descriptions of colours, e.g. "dark, soft blue", for people
 * who cannot rely on seeing a swatch. Derived from OKLCH so that lightness,
 * intensity and hue words track how the colour looks rather than its RGB
 * numbers. Deliberately avoids the assessment's answer words ("warm",
 * "cool", "bright", "muted") so a description never labels an option.
 */

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

export function toLinear(channel: number) {
  const v = channel / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function parseHex(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** sRGB hex to OKLCH (Björn Ottosson's OKLab). Hue in degrees, 0–360. */
export function hexToOklch(hex: string): Oklch | null {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

function lightnessWord(l: number) {
  if (l < 0.3) return "very dark";
  if (l < 0.45) return "dark";
  if (l < 0.65) return "medium";
  if (l < 0.84) return "light";
  return "very light";
}

function greyName(l: number) {
  if (l < 0.22) return "black";
  if (l < 0.35) return "very dark grey";
  if (l < 0.5) return "dark grey";
  if (l < 0.7) return "mid grey";
  if (l < 0.86) return "light grey";
  if (l < 0.98) return "very light grey";
  return "white";
}

const hues: [upTo: number, name: string][] = [
  [12, "pink"],
  [24, "rose red"],
  [38, "red"],
  [56, "orange-red"],
  [75, "orange"],
  [95, "golden yellow"],
  [118, "yellow"],
  [138, "yellow-green"],
  [170, "green"],
  [215, "blue-green"],
  [272, "blue"],
  [310, "purple"],
  [345, "magenta"],
  [360, "pink"],
];

function hueName(h: number) {
  return hues.find(([upTo]) => h < upTo)![1];
}

export function describeColor(hex: string): string {
  const color = hexToOklch(hex);
  if (!color) return "unknown color";
  const { l, c, h } = color;

  if (c < 0.015) return greyName(l);
  const brownHue = h >= 24 && h < 100;
  // Near-greys, e.g. a bluish grey. Dark browns have little colour too, but read as brown.
  if (c < 0.035 && l <= 0.93 && !(brownHue && l < 0.72)) {
    return `${greyName(l)} with a hint of ${hueName(h).replace("golden ", "")}`;
  }

  // Near-white with a tint, e.g. cream or ivory.
  if (l > 0.93 && c < 0.06) return `off-white with a hint of ${hueName(h).split("-")[0].replace("golden ", "")}`;

  // Darker or low-intensity oranges and yellows read as browns and beiges.
  if (brownHue) {
    // Tint words only where the colour is clearly tinted, so an ash shade is never called golden.
    const tint = c < 0.07 ? "" : h < 50 ? "reddish " : h >= 75 ? "yellowish " : "";
    if (l < 0.72 && c < 0.13) return `${lightnessWord(l)} ${c < 0.025 ? "greyish " : tint}brown`;
    if (l >= 0.72 && c < 0.07) return `${lightnessWord(l)} beige`;
  }

  const intensity = c < 0.05 ? "greyish " : c < 0.1 ? "soft " : c >= 0.17 ? "vivid " : "";
  return `${lightnessWord(l)}, ${intensity}${hueName(h)}`.replace(", ", intensity ? ", " : " ");
}
