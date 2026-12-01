import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzePhoto } from "@/lib/photo-analysis/analyze";

const root = path.resolve(import.meta.dirname, "..");

function sourceFiles(dir: string) {
  return readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ts|tsx|js|jsx|mjs)$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

function read(file: string) {
  return readFileSync(file, "utf8");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("photo analysis is not exposed", () => {
  it("has no API route", () => {
    for (const name of ["route.ts", "route.js"]) {
      expect(
        existsSync(path.join(root, "src/app/api/seasonal-analysis", name)),
      ).toBe(false);
    }
  });

  it("is not imported by any app route, page or component", () => {
    const importers = [...sourceFiles("src/app"), ...sourceFiles("src/components")]
      .filter((file) => /photo-analysis/.test(read(file)))
      .map((file) => path.relative(root, file));

    expect(importers).toEqual([]);
  });

  it("is the only code that calls a paid AI model", () => {
    const callers = sourceFiles("src")
      .filter((file) => /api\.openai\.com|OPENAI_API_KEY/.test(read(file)))
      .map((file) => path.relative(root, file));

    expect(callers).toEqual(["src/lib/photo-analysis/analyze.ts"]);
  });

  it("never reads credentials from the environment", () => {
    const source = read(path.join(root, "src/lib/photo-analysis/analyze.ts"));

    expect(source).not.toMatch(/process\.env/);
  });

  it("exposes no OpenAI variable to the client bundle", () => {
    const exposed = sourceFiles("src")
      .filter((file) => /NEXT_PUBLIC_[A-Z_]*OPENAI/.test(read(file)))
      .map((file) => path.relative(root, file));

    expect(exposed).toEqual([]);
  });
});

describe("analyzePhoto (preserved for v1.1A)", () => {
  it("does not call the model without an API key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzePhoto({ imageData: "data:image/png;base64,AA", apiKey: "" });

    expect(result).toEqual({
      ok: false,
      status: 503,
      error: "Photo analysis is not configured.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not call the model without an image", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzePhoto({ imageData: "", apiKey: "test-key" });

    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses only the key passed by the caller and maps the response to a season", async () => {
    const content = JSON.stringify({
      characteristics: {
        value: { trait: "dark", rank: 1, confidence: 8, reasoning: "test" },
        hue: { trait: "warm", rank: 2, confidence: 8, reasoning: "test" },
        chroma: { trait: "muted", rank: 3, confidence: 7, reasoning: "test" },
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ choices: [{ message: { content } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzePhoto({
      imageData: "data:image/png;base64,AA",
      apiKey: "test-key",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    expect(result).toMatchObject({
      ok: true,
      analysis: { seasonal_palette: { primary: "Deep Autumn" } },
    });
  });
});
