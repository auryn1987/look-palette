/**
 * Average color of a small square around a point (fractions of the image's
 * width and height), as "#rrggbb"; "" where the image is transparent.
 * The square is measured in original image pixels, so every screen size
 * agrees: 15px, growing with photos wider than 900px.
 */
export function averageColor(
  source: CanvasImageSource,
  width: number,
  height: number,
  { x, y }: { x: number; y: number },
) {
  const size = Math.max(15, Math.round(Math.min(width, height) / 60));
  const origin = (value: number, length: number) =>
    Math.max(0, Math.min(length - size, Math.round(value * length) - Math.floor(size / 2)));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.drawImage(source, origin(x, width), origin(y, height), size, size, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  const sum = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    count++;
    for (let channel = 0; channel < 3; channel++) sum[channel] += data[i + channel];
  }
  if (!count) return "";
  return `#${sum.map((total) => Math.round(total / count).toString(16).padStart(2, "0")).join("")}`;
}
