import { describe, expect, it } from "vitest";
import { runPresend } from "../../scripts/newsletter-presend.mjs";

function fakeFetch(results: Array<Record<string, number> | number>) {
  const calls: string[] = [];
  const fetchImpl = async (input: URL | RequestInfo, init?: RequestInit) => {
    calls.push(`${init?.method} ${new URL(String(input)).pathname} ${(init?.headers as Record<string, string>).authorization}`);
    const next = results.shift()!;
    return typeof next === "number"
      ? new Response("", { status: next })
      : new Response(JSON.stringify(next), { status: 200 });
  };
  return { fetchImpl, calls };
}

const clean = (swept: number) => ({ unsubscribes: 0, confirmations: 0, attributes: 0, seasons: 0, swept, failures: 0 });
const options = { baseUrl: "https://lookpalette.com", token: "t", log: () => {} };

describe("newsletter pre-send gate", () => {
  it("re-reads every contact, then passes on a clean final run", async () => {
    const { fetchImpl, calls } = fakeFetch([{ ...clean(25), unsubscribes: 2 }, clean(25), clean(10)]);
    const result = await runPresend({ ...options, contacts: 40, fetchImpl });
    expect(result.ok).toBe(true);
    expect(calls).toEqual(Array(3).fill("POST /api/newsletter/reconcile Bearer t"));
  });

  it.each([
    ["an opt-out still pending in the final run", [clean(25), { ...clean(5), unsubscribes: 1 }]],
    ["a failure in the final run", [clean(25), { ...clean(5), failures: 1 }]],
    ["an HTTP error", [clean(25), 503]],
    ["fewer contacts re-read than are on the list", [clean(10), clean(0)]],
  ])("fails on %s", async (_label, results) => {
    const { fetchImpl } = fakeFetch(results as Array<Record<string, number> | number>);
    expect((await runPresend({ ...options, contacts: 20, fetchImpl })).ok).toBe(false);
  });
});
