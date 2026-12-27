import { describe, expect, it } from "vitest";
import { waitForBuild } from "../scripts/wait-for-deploy.mjs";

/** Runs against a fake clock; `serve` gives the page for each request by its round. */
async function run(serve: (round: number, url: string) => string | Error, timeoutMs = 60_000) {
  let time = 0;
  let round = 0;
  const ready = await waitForBuild({
    baseUrl: "https://example.com",
    buildId: "new-build",
    timeoutMs,
    fetchPage: async (url: string) => {
      const page = serve(round, url);
      if (page instanceof Error) throw page;
      return page;
    },
    sleep: async (ms: number) => {
      time += ms;
      round++;
    },
    now: () => time,
  });
  return { ready, rounds: round + 1, time };
}

describe("waiting for a deploy", () => {
  it("finishes after five matching rounds when the new build is already live", async () => {
    expect(await run(() => "id: new-build")).toMatchObject({ ready: true, rounds: 5 });
  });

  it("waits out the old version", async () => {
    expect(await run((round) => (round < 4 ? "old-build" : "new-build"))).toMatchObject({ ready: true, rounds: 9 });
  });

  it("starts counting again if the old version comes back", async () => {
    expect(await run((round) => (round === 3 ? "old-build" : "new-build"))).toMatchObject({ ready: true, rounds: 9 });
  });

  it("needs every page to be new", async () => {
    expect((await run((_, url) => (url.endsWith("/faq") ? "old-build" : "new-build"))).ready).toBe(false);
  });

  it("treats failed requests as not ready, and recovers", async () => {
    expect(await run((round) => (round < 2 ? new Error("reset") : "new-build"))).toMatchObject({ ready: true, rounds: 7 });
  });

  it("gives up within the time limit when the new build never appears", async () => {
    const result = await run(() => "old-build");
    expect(result.ready).toBe(false);
    expect(result.time).toBeLessThanOrEqual(60_000);
  });
});
