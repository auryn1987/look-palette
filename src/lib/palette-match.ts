import { parseHex, toLinear } from "./color-description";
type Lab = [number, number, number];

// D65 sRGB to CIELAB. The shop uses OKLab, which has a different distance scale.
function lab(hex: string): Lab {
  const rgb = parseHex(hex);
  if (!rgb) throw new Error("Invalid swatch");
  const [r, g, b] = rgb.map(toLinear);
  const [x, y, z] = [
    (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883,
  ].map((t) => (t > 216 / 24389 ? Math.cbrt(t) : (841 * t) / 108 + 4 / 29));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// CIEDE2000, standard reference conditions (kL = kC = kH = 1).
export function deltaE2000([l1, a1, b1]: Lab, [l2, a2, b2]: Lab) {
  const radians = Math.PI / 180;
  const cos = (degrees: number) => Math.cos(degrees * radians);
  const sin = (degrees: number) => Math.sin(degrees * radians);
  const factor = (c: number) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const adjustment = (1 - factor((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2)) / 2;
  function polar(a: number, b: number) {
    const x = a * (1 + adjustment);
    return [Math.hypot(x, b), (Math.atan2(b, x) / radians + 360) % 360];
  }
  const [c1, h1] = polar(a1, b1),
    [c2, h2] = polar(a2, b2);
  const neutral = c1 * c2 === 0;
  let deltaHue = h2 - h1;
  let hue = (h1 + h2) / 2;
  if (neutral) {
    deltaHue = 0;
    hue = h1 + h2;
  } else if (Math.abs(deltaHue) > 180) {
    deltaHue -= Math.sign(deltaHue) * 360;
    hue += hue < 180 ? 180 : -180;
  }
  const t = 1 - 0.17 * cos(hue - 30) + 0.24 * cos(2 * hue) + 0.32 * cos(3 * hue + 6) - 0.2 * cos(4 * hue - 63);
  const lightnessOffset = ((l1 + l2) / 2 - 50) ** 2,
    chroma = (c1 + c2) / 2;
  const dl = (l2 - l1) / (1 + (0.015 * lightnessOffset) / Math.sqrt(20 + lightnessOffset));
  const dc = (c2 - c1) / (1 + 0.045 * chroma);
  const dh = (2 * Math.sqrt(c1 * c2) * sin(deltaHue / 2)) / (1 + 0.015 * chroma * t);
  const rotation = -2 * factor(chroma) * sin(60 * Math.exp(-(((hue - 275) / 25) ** 2)));
  return Math.sqrt(dl * dl + dc * dc + dh * dh + rotation * dc * dh);
}

export function matchPalette(sample: string, palette: { colors: string[]; bestColors: string[] }) {
  const target = lab(sample);
  let distance = Infinity,
    nearest = "";
  for (const hex of [...palette.colors, ...palette.bestColors]) {
    const d = deltaE2000(target, lab(hex));
    if (d < distance) {
      distance = d;
      nearest = hex;
    }
  }
  return {
    nearest,
    distance,
    verdict: distance <= 4 ? "Close match" : distance <= 8 ? "Similar" : "Not a close match",
  };
}
