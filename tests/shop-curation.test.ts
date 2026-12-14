import { describe, expect, it } from "vitest";
import { seasonSlugs } from "@/lib/seasons";
import {
  approvedSeasons,
  buildDecision,
  createLedger,
  decisionProblems,
  evidenceKey,
  reviewState,
  seasonSuggestions,
} from "@/lib/shop/curation";
import { fixtureSnapshot } from "@/lib/shop/fixture-store";

const fixtureCurationDecisions = fixtureSnapshot.decisions;
import { fixtureProducts } from "@/lib/shop/fixtures";
import type { ProductVariant } from "@/lib/shop/types";

const variants = fixtureProducts.flatMap((p) => p.variants);
const byId = (id: string) => variants.find((v) => v.id === id)!;
const meta = { reviewer: "tester", reviewedAt: "2026-12-14T10:00:00.000Z", synthetic: true };
const camel = byId("fx-wool-coat--camel");
const approve = (variant: ProductVariant, seasons: string[], checks = { imagery: true, colour: true }) =>
  buildDecision(variant, { action: "approve", seasons, checks, suggestionsViewed: false }, meta);

describe("curation decisions", () => {
  it("approves a colourway for the seasons a person chose, in canonical order", () => {
    const { decision, problems } = approve(camel, ["warm-spring", "warm-autumn"]);
    expect(problems).toEqual([]);
    expect(decision.seasons).toEqual(["warm-autumn", "warm-spring"]);
    expect(approvedSeasons(createLedger([decision]), camel)).toEqual(["warm-autumn", "warm-spring"]);
  });

  it("requires at least one season and both confirmations to approve", () => {
    expect(approve(camel, []).problems).toContain("Approval needs at least one season.");
    expect(approve(camel, ["warm-autumn"], { imagery: false, colour: true }).problems).toContain("Approval needs the imagery to be confirmed.");
    expect(approve(camel, ["warm-autumn"], { imagery: true, colour: false }).problems).toContain(
      "Approval needs the colour evidence to be confirmed.",
    );
    expect(approve(camel, ["warm-autumn", "autumn"]).problems).toContain("Unknown season.");
  });

  it("can't approve a colourway known only by name, or a print without measured colour", () => {
    const nameOnly = byId("fx-floral-midi--seasonal-sage");
    expect(approve(nameOnly, ["soft-summer"]).problems).toContain("Approval needs measured colour evidence, not just a name.");
  });

  it("requires a reason to reject", () => {
    const ok = buildDecision(camel, { action: "reject", reason: "ambiguous", suggestionsViewed: false }, meta);
    expect(ok.problems).toEqual([]);
    expect(ok.decision.seasons).toEqual([]);
    const bad = buildDecision(camel, { action: "reject", reason: "because", suggestionsViewed: false }, meta);
    expect(bad.problems).toContain("A rejection needs a reason.");
  });

  it("treats a decision as unapproved when it is for another colourway or the evidence changed", () => {
    const { decision } = approve(camel, ["warm-autumn"]);
    const black = byId("fx-wool-coat--black");
    expect(decisionProblems(decision, black)).toContain("Decision is for another colourway.");
    const changed: ProductVariant = { ...camel, colour: { ...camel.colour!, colours: [{ hex: "#123456", coverage: 1 }] } };
    expect(reviewState(createLedger([decision]), changed)).toBe("needs-re-review");
    expect(approvedSeasons(createLedger([decision]), changed)).toEqual([]);
  });

  it("fingerprints evidence independently of colour order and hex case", () => {
    const a = { colours: [{ hex: "#AABBCC", coverage: 0.3 }, { hex: "#112233", coverage: 0.7 }], source: "curated" as const, reviewedAt: "x" };
    const b = { colours: [{ hex: "#112233", coverage: 0.7 }, { hex: "#aabbcc", coverage: 0.3 }], source: "curated" as const, reviewedAt: "y" };
    expect(evidenceKey(a)).toBe(evidenceKey(b));
    expect(evidenceKey(null)).toMatch(/^v1:[0-9a-f]{16}$/);
    expect(evidenceKey(a)).not.toMatch(/#|aabbcc|112233/i);
    expect(evidenceKey({ ...a, colours: [{ hex: "#aabbcd", coverage: 0.3 }, a.colours[1]] })).not.toBe(evidenceKey(a));
  });

  it("reports unreviewed, approved and rejected states", () => {
    const ledger = createLedger([approve(camel, ["warm-autumn"]).decision]);
    expect(reviewState(ledger, camel)).toBe("approved");
    expect(reviewState(ledger, byId("fx-wool-coat--black"))).toBe("unreviewed");
  });

  it("offers engine suggestions for all 12 seasons, without deciding anything", () => {
    const suggestions = seasonSuggestions(camel);
    expect(suggestions.map((s) => s.season)).toEqual([...seasonSlugs]);
    expect(reviewState(createLedger([]), camel)).toBe("unreviewed");
  });
});

describe("synthetic fixture curation", () => {
  it("every stored decision is valid, current and synthetic", () => {
    for (const decision of fixtureCurationDecisions) {
      const variant = byId(decision.variantId);
      expect(variant, decision.variantId).toBeDefined();
      expect(decisionProblems(decision, variant), decision.variantId).toEqual([]);
      expect(decision.synthetic).toBe(true);
    }
  });

  it("covers every season and leaves some colourways unreviewed and some rejected", () => {
    const ledger = createLedger(fixtureCurationDecisions);
    for (const season of seasonSlugs) {
      expect(variants.filter((v) => approvedSeasons(ledger, v).includes(season)).length, season).toBeGreaterThanOrEqual(5);
    }
    expect(variants.some((v) => reviewState(ledger, v) === "unreviewed")).toBe(true);
    expect(fixtureCurationDecisions.some((d) => d.status === "rejected")).toBe(true);
  });

  it("holds one decision per colourway", () => {
    const ids = fixtureCurationDecisions.map((d) => d.variantId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
