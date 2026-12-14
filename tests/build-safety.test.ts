import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;
}

const packageJson = readJson<{ scripts: Record<string, string> }>("package.json");
const vercelJson = readJson<{ buildCommand?: string; installCommand?: string }>(
  "vercel.json",
);

// Scripts npm runs automatically during `npm install` or `npm run build`.
const lifecycleScripts = [
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prebuild",
  "build",
  "postbuild",
];

describe("build safety", () => {
  it("pins the Vercel build command to npm run build", () => {
    expect(vercelJson.buildCommand).toBe("npm run build");
    expect(vercelJson.installCommand).toBeUndefined();
  });

  it("never deploys Convex functions during install or build", () => {
    for (const name of lifecycleScripts) {
      const script = packageJson.scripts[name] ?? "";
      expect(script, `${name} script`).not.toMatch(/convex/);
    }
  });

  it("does not use Convex deploy keys in CI", () => {
    const workflowsDir = path.join(root, ".github", "workflows");

    for (const file of readdirSync(workflowsDir)) {
      const workflow = readFileSync(path.join(workflowsDir, file), "utf8");
      expect(workflow, file).not.toMatch(/CONVEX_DEPLOY_KEY|convex deploy/);
    }
  });

  it("keeps the server secrets out of client code (T14.6)", () => {
    const files = readdirSync(path.join(root, "src"), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => ({ file, source: readFileSync(path.join(root, "src", file), "utf8") }));
    for (const { file, source } of files) {
      expect(source, file).not.toMatch(/NEXT_PUBLIC_\w*(SECRET|KEY)/);
      if (/^["']use client["']/.test(source)) {
        expect(source, file).not.toMatch(/@\/lib\/(convex-server|client-ip)|SERVER_SECRET|RATE_LIMIT_KEY_SECRET/);
      }
    }
  });
});
