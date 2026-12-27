"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef } from "react";
import { averageColor } from "@/lib/sample-color";
import { PaletteComparison, StudioPaletteSelect } from "./palette-comparison";
import { useLibrary } from "./palette-library";

const garments = [
  { name: "coral tee", x: 0.35, y: 0.29 },
  { name: "cobalt sweater", x: 0.74, y: 0.27 },
  { name: "olive trousers", x: 0.32, y: 0.78 },
  { name: "dusty blue shirt", x: 0.78, y: 0.76 },
];
function sample(image: HTMLImageElement, point: { x: number; y: number }) {
  return averageColor(image, image.naturalWidth, image.naturalHeight, point);
}
export function ColorStudio() {
  const { studioPalette: palette, open } = useLibrary();
  const image = useRef<HTMLImageElement>(null);
  const [point, setPoint] = useState<{ x: number; y: number; name?: string }>(garments[0]);
  const [hex, setHex] = useState("");
  function pick(p: typeof point) {
    if (!image.current?.naturalWidth) return;
    setPoint(p);
    setHex(sample(image.current, p));
  }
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
          onLoad={(event) => setHex(sample(event.currentTarget, point))}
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
        <StudioPaletteSelect />
        <p>Tap a garment to compare its color. Lighting can shift the result.</p>
        <PaletteComparison hex={hex} palette={palette} />
        <button aria-haspopup="dialog" onClick={() => open(palette.slug)}>
          Explore this palette →
        </button>
        <Link href="/tools/color-picker#compare">Use your own photo →</Link>
      </div>
    </section>
  );
}
