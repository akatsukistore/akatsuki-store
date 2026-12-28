import { describe, expect, it } from "vitest";
import {
  collectHighlightOffers,
  getBestValueOfferIndex,
  getOfferPricePer100Units,
  getSearchSuggestions,
  parseOfferUnits,
} from "../quickView";
import type { Product } from "../types";

const pubg: Product = {
  id: "pubg-mobile",
  name: "PUBG Mobile",
  publisher: "Krafton",
  fulfillmentType: "id",
  featured: true,
  imageUrl: "/assets/pubg-mobile.jpg",
  offers: [
    { id: "a", label: "120 UC", price: "650 DA" },
    { id: "b", label: "660 UC", price: "2,600 DA" },
    { id: "c", label: "Weekly Membership", price: "600 DA" },
  ],
};

const discounted: Product = {
  id: "sugo",
  name: "Sugo",
  publisher: "Sugo",
  fulfillmentType: "id",
  imageUrl: "/assets/sugo.jpg",
  offers: [
    { id: "d", label: "1,200 Coins", price: "900 DA", compareAtPrice: "1,200 DA" },
  ],
};

const unavailable: Product = {
  ...discounted,
  id: "hidden",
  name: "Hidden",
  available: false,
  featured: true,
};

describe("quickView helpers", () => {
  it("parses pack quantities and per-100 price", () => {
    expect(parseOfferUnits("1,800 UC")).toBe(1800);
    expect(parseOfferUnits("Weekly Membership")).toBeNull();
    expect(getOfferPricePer100Units({ id: "b", label: "660 UC", price: "2,600 DA" })).toBeCloseTo(393.9, 0);
    expect(getOfferPricePer100Units({ id: "c", label: "Weekly Membership", price: "600 DA" })).toBeNull();
  });

  it("finds best value only among comparable packs", () => {
    expect(getBestValueOfferIndex(pubg.offers)).toBe(1);
    expect(getBestValueOfferIndex([{ id: "a", label: "120 UC", price: "650 DA" }])).toBeNull();
  });

  it("collects real discounted offers before featured cheapest, skipping unavailable", () => {
    const highlights = collectHighlightOffers([pubg, discounted, unavailable]);
    expect(highlights[0]?.product.id).toBe("sugo");
    expect(highlights[0]?.discountPercent).toBe(25);
    expect(highlights.some((h) => h.product.id === "pubg-mobile")).toBe(true);
    expect(highlights.some((h) => h.product.id === "hidden")).toBe(false);
  });

  it("returns search suggestions via aliases", () => {
    expect(getSearchSuggestions([pubg, discounted], "بوبجي")[0]?.id).toBe(
      "pubg-mobile",
    );
    expect(getSearchSuggestions([pubg], "  ")).toEqual([]);
  });
});
