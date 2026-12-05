import path from "node:path";
import { test } from "@playwright/test";
import { type Swatch, comparisons, optionSwatches, questionSwatches, questions, SWATCH_VERSION } from "../src/lib/assessment";

const output = path.join(import.meta.dirname, "..", "docs", "images", "swatch-spec.png");
const font = "Inter,system-ui,sans-serif";

function chip(swatch: Swatch, big = false) {
  const oklch = swatch.oklch ? `<div style="font:10px ui-monospace,monospace;color:#777">L${swatch.oklch[0]} C${swatch.oklch[1]} h${swatch.oklch[2]}</div>` : "";
  return `<div style="text-align:center;width:${big ? 120 : 92}px"><div style="height:${big ? 72 : 56}px;background:${swatch.hex};border:1px solid #0002;border-radius:8px"></div><div style="font:600 11px ${font};margin-top:4px">${swatch.name}</div><div style="font:11px ui-monospace,monospace;color:#555">${swatch.hex}</div>${oklch}</div>`;
}

function section(title: string, note: string, body: string) {
  return `<div style="padding:14px 0;border-top:1px solid #ddd"><div style="font:700 15px ${font}">${title} <span style="font-weight:400;color:#1f4a46">${note}</span></div>${body}</div>`;
}

test("render swatch sheet", async ({ page }) => {
  let html = "";
  for (const [questionId, spec] of Object.entries(comparisons)) {
    const question = questions.find((q) => q.id === questionId)!;
    const side = (key: "a" | "b") =>
      `<div><div style="font:700 13px ${font};margin-bottom:6px">Set ${key.toUpperCase()} · <span style="font-weight:400;color:#555">${spec[key]}</span></div><div style="display:flex;gap:8px">${optionSwatches[questionId][spec[key]].map((s) => chip(s, true)).join("")}</div></div>`;
    html += section(questionId, `— isolates ${spec.dimension} (varies: ${spec.varies})`, `<div style="font:12px ${font};color:#666;margin:2px 0 10px">${question.text}</div><div style="display:flex;gap:40px">${side("a")}${side("b")}</div>`);
  }
  for (const [questionId, swatches] of Object.entries(questionSwatches)) {
    html += section(questionId, "— shown with the question", `<div style="display:flex;gap:8px;margin-top:10px">${swatches.map((s) => chip(s, true)).join("")}</div>`);
  }
  html += `<h2 style="font:700 20px ${font};margin-top:24px">Illustrative swatches</h2>`;
  for (const questionId of ["skin_undertone", "contrast", "overall_depth", "hair_colour", "eye_colour"]) {
    const groups = Object.entries(optionSwatches[questionId])
      .map(([option, list]) => `<div><div style="font:600 12px ${font};margin-bottom:4px">${option}</div><div style="display:flex;gap:4px">${list.map((s) => chip(s)).join("")}</div></div>`)
      .join("");
    html += section(questionId, "— illustrative", `<div style="display:flex;flex-wrap:wrap;gap:18px;margin-top:8px">${groups}</div>`);
  }

  await page.setViewportSize({ width: 1100, height: 800 });
  await page.setContent(
    `<body style="margin:24px;background:#faf6ef"><h1 style="font:700 24px ${font};margin:0">Look Palette assessment swatches · v${SWATCH_VERSION}</h1><p style="font:13px ${font};color:#555">Comparison pairs as shown in the quiz (Set A / Set B). Paired swatches share every OKLCH channel except the one in "varies".</p>${html}</body>`,
  );
  await page.screenshot({ path: output, fullPage: true });
});
