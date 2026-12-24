"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef } from "react";
import { matchPalette } from "@/lib/palette-match";
import { useLibrary } from "./palette-library";

const garments = [
  { name: "coral tee", x: 0.35, y: 0.29 },
  { name: "cobalt sweater", x: 0.74, y: 0.27 },
  { name: "olive trousers", x: 0.32, y: 0.78 },
  { name: "dusty blue shirt", x: 0.78, y: 0.76 },
];
function sample(image: HTMLImageElement, x: number, y: number) {
  const size = 15;
  const origin = (value: number, length: number) =>
    Math.max(0, Math.min(length - size, Math.round(value * length) - 7));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(
    image,
    origin(x, image.naturalWidth),
    origin(y, image.naturalHeight),
    size,
    size,
    0,
    0,
    size,
    size,
  );
  const { data } = ctx.getImageData(0, 0, size, size);
  return (
    "#" +
    [0, 1, 2]
      .map((channel) => {
        let sum = 0;
        for (let i = channel; i < data.length; i += 4) sum += data[i];
        return Math.round(sum / (size * size))
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}
export function ColorStudio() {
  const { palettes, saved, open } = useLibrary();
  const [choice, setChoice] = useState<{ slug: string; saved?: string }>();
  const slug = choice && choice.saved === saved?.slug ? choice.slug : (saved?.slug ?? "light-spring");
  const palette = palettes.find((p) => p.slug === slug)!;
  const image = useRef<HTMLImageElement>(null);
  const [point, setPoint] = useState<{ x: number; y: number; name?: string }>(garments[0]);
  const [hex, setHex] = useState("");
  function pick(p: typeof point) {
    if (!image.current?.naturalWidth) return;
    setPoint(p);
    setHex(sample(image.current, p.x, p.y));
  }
  const match = hex ? matchPalette(hex, palette) : null;
  return (
    <section className="studio" aria-labelledby="studio-title" id="studio">
      <div
        className="fabric"
        onClick={(event) => {
          if (event.target !== image.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          pick({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
        }}
      >
        <Image
          ref={image}
          src="/hero/wardrobe/flat-lay.webp"
          width={896}
          height={1120}
          unoptimized
          alt="Folded coral tee, cobalt sweater, olive trousers and dusty blue shirt with a cream belt"
          onLoad={(event) => setHex(sample(event.currentTarget, point.x, point.y))}
        />
        {garments.map((p) => (
          <button
            key={p.name}
            style={{ left: p.x * 100 + "%", top: p.y * 100 + "%" }}
            aria-label={"Sample " + p.name}
            aria-pressed={point.name === p.name}
            onClick={() => pick(p)}
          />
        ))}
        {!point.name && <span style={{ left: point.x * 100 + "%", top: point.y * 100 + "%" }} />}
      </div>
      <div className="studio-controls" data-clarity-mask="true">
        <span className="studio-label">Color studio</span>
        <h2 id="studio-title">
          Is it in <em>your palette?</em>
        </h2>
        <label>
          Your palette
          <select
            className="select"
            value={slug}
            onChange={(e) => setChoice({ slug: e.target.value, saved: saved?.slug })}
          >
            {palettes.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <p>Tap a garment to compare its color. Lighting can shift the result.</p>
        <div aria-live="polite" aria-atomic="true" className="comparison">
          {match && (
            <>
              <strong>
                {match.verdict} for {palette.name}
              </strong>
              <div className="pair">
                {[hex, match.nearest].map((color, i) => (
                  <div key={i}>
                    <span style={{ backgroundColor: color }} />
                    {i ? "Nearest in palette" : "Garment"}
                    <code>{color.toUpperCase()}</code>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <button aria-haspopup="dialog" onClick={() => open(slug)}>
          Explore this palette →
        </button>
        <Link href="/tools/color-picker">Use your own photo →</Link>
      </div>
    </section>
  );
}
