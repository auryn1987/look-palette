import { describe, expect, it } from "vitest";
import { colourLabel, hasMerchantName, merchantDisplayName } from "@/lib/shop/display";
import { approvedMerchantIds } from "@/lib/shop/offers";

describe("merchantDisplayName", () => {
  it("uses the retailer's own name for listed merchants", () => {
    expect(merchantDisplayName("colehaan.com")).toBe("Cole Haan");
    expect(merchantDisplayName("us.gobicashmere.com")).toBe("Gobi Cashmere");
    expect(merchantDisplayName("VINCE.COM")).toBe("Vince");
    expect(hasMerchantName("vince.com")).toBe(true);
  });

  it("falls back to a readable name, never a raw domain", () => {
    expect(merchantDisplayName("www.example-store.com")).toBe("Example Store");
    expect(merchantDisplayName("shop.us.example.co.uk")).toBe("Example");
    expect(hasMerchantName("example-store.com")).toBe(false);
  });
});

describe("colourLabel", () => {
  it("capitalizes all-caps and all-lowercase labels naturally", () => {
    expect(colourLabel("INSIGNIA BLUE")).toBe("Insignia Blue");
    expect(colourLabel("dark azure")).toBe("Dark Azure");
    expect(colourLabel("NAVY/WHITE")).toBe("Navy/White");
    expect(colourLabel("BLUE-GREY")).toBe("Blue-Grey");
    expect(colourLabel("SALT AND PEPPER")).toBe("Salt and Pepper");
    expect(colourLabel("  heather   grey ")).toBe("Heather Grey");
  });

  it("keeps the retailer's own mixed-case styling", () => {
    expect(colourLabel("McQueen Red")).toBe("McQueen Red");
    expect(colourLabel("Black")).toBe("Black");
  });

  it("leaves labels without letters alone", () => {
    expect(colourLabel("001")).toBe("001");
  });
});

describe("merchant approval", () => {
  it("approves only synthetic samples or merchants with a listed display name", () => {
    for (const id of approvedMerchantIds) {
      expect(id.startsWith("sample-retailer-") || hasMerchantName(id), id).toBe(true);
    }
  });
});
