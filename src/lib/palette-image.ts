/**
 * Draws a downloadable palette card on a canvas, entirely in the browser.
 * Nothing is uploaded and no image service is used.
 */

export type PaletteColors =
  | { colors: readonly string[] }
  | { bestColors: readonly string[]; bestNeutrals: readonly string[]; subtitle?: string };

export type PaletteCardData = PaletteColors & { slug: string; name: string };

/** Portrait 4:5, a common size for phone galleries and social posts. */
export const PALETTE_CARD_WIDTH = 1080;
export const PALETTE_CARD_HEIGHT = 1350;

const margin = 80;
const gap = 20;
const perRow = 5;
const ink = "#1c1917";
const muted = "#57534e";
const paper = "#faf7f2";

function drawSwatches(
  context: CanvasRenderingContext2D,
  colors: readonly string[],
  top: number,
  size: number,
  font: string,
) {
  colors.forEach((color, index) => {
    const x = margin + (index % perRow) * (size + gap);
    const y = top + Math.floor(index / perRow) * (size + gap + 40);

    context.fillStyle = color;
    context.fillRect(x, y, size, size);
    // A hairline keeps near-white swatches visible on the paper background.
    context.strokeStyle = "rgba(0, 0, 0, 0.12)";
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, size - 2, size - 2);

    context.fillStyle = muted;
    context.font = `500 22px ${font}`;
    context.textAlign = "center";
    context.fillText(color.toUpperCase(), x + size / 2, y + size + 30);
  });
  context.textAlign = "left";

  const rows = Math.ceil(colors.length / perRow);
  return top + rows * (size + gap + 40) - gap;
}

export function drawPaletteCard(
  context: CanvasRenderingContext2D,
  data: PaletteCardData,
  font = "system-ui, sans-serif",
) {
  const size = (PALETTE_CARD_WIDTH - margin * 2 - gap * (perRow - 1)) / perRow;

  context.fillStyle = paper;
  context.fillRect(0, 0, PALETTE_CARD_WIDTH, PALETTE_CARD_HEIGHT);

  context.fillStyle = muted;
  context.font = `600 26px ${font}`;
  context.fillText("LOOK PALETTE", margin, 120);

  context.fillStyle = ink;
  context.font = `700 84px ${font}`;
  context.fillText(data.name, margin, 220);

  if ("subtitle" in data && data.subtitle) {
    // Shrink rather than wrap, so the layout below never moves.
    let fontSize = 30;
    context.font = `400 ${fontSize}px ${font}`;
    while (fontSize > 18 && context.measureText(data.subtitle).width > PALETTE_CARD_WIDTH - margin * 2) {
      fontSize -= 1;
      context.font = `400 ${fontSize}px ${font}`;
    }
    context.fillStyle = muted;
    context.fillText(data.subtitle, margin, 272);
  }

  if ("colors" in data) {
    // Guide sizes are multiples of eight. Fill the same portrait card
    // with the selected grid, leaving room for every unbroken hex code.
    // Any other length ends in a partial row inside the same area.
    const columns = data.colors.length === 16 ? 4 : data.colors.length === 24 ? 6 : 8;
    const rows = Math.ceil(data.colors.length / columns);
    const gutter = 12;
    const width = (PALETTE_CARD_WIDTH - margin * 2 + gutter) / columns - gutter;
    const rowHeight = 980 / rows;
    context.font = `500 20px ${font}`;
    context.textAlign = "center";
    data.colors.forEach((color, index) => {
      const x = margin + (index % columns) * (width + gutter);
      const y = 260 + Math.floor(index / columns) * rowHeight;
      context.fillStyle = color;
      context.fillRect(x, y, width, rowHeight - 42);
      context.strokeStyle = "rgba(0, 0, 0, 0.12)";
      context.strokeRect(x, y, width, rowHeight - 42);
      context.fillStyle = muted;
      context.fillText(color.toUpperCase(), x + width / 2, y + rowHeight - 17);
    });
    context.textAlign = "left";
  } else {
    // Assessment results still export their 10 best colors and five neutrals.
    context.fillStyle = ink;
    context.font = `600 30px ${font}`;
    context.fillText("Best colors", margin, 350);
    const afterColors = drawSwatches(context, data.bestColors.slice(0, 10), 380, size, font);
    context.fillStyle = ink;
    context.font = `600 30px ${font}`;
    context.fillText("Best neutrals", margin, afterColors + 70);
    drawSwatches(context, data.bestNeutrals.slice(0, 5), afterColors + 100, size, font);
  }

  context.fillStyle = muted;
  context.font = `500 26px ${font}`;
  context.fillText(`lookpalette.com/palettes/${data.slug}`, margin, PALETTE_CARD_HEIGHT - 70);
}

export function paletteCardFilename(slug: string) {
  return `look-palette-${slug}.png`;
}
