import { describe, expect, it } from "vitest";
import {
  extractNumericPrice,
  filterProductsByCategory,
  getAvailableCategories,
  getBestDiscountPercent,
  getOfferDiscountPercent,
  groupProductsBySection,
  getLowestPriceLabel,
  sanitizeAssetUrl,
  validateOrderSubmission,
} from "../catalog";
import type { PaymentMethod, Product } from "../types";

const sampleProducts: Product[] = [
  {
    id: "free-fire",
    name: "Free Fire",
    publisher: "Garena",
    fulfillmentType: "id",
    imageUrl: "/assets/free-fire.jpg",
    offers: [
      { id: "ff-231", label: "231 Diamonds", price: "580 DA" },
      { id: "ff-110", label: "110 Diamonds", price: "290 DA" },
      { id: "ff-583", label: "583 Diamonds", price: "1,450 DA" },
    ],
  },
  {
    id: "psn-card",
    name: "PlayStation Card",
    publisher: "Sony",
    fulfillmentType: "email",
    section: "cards",
    imageUrl: "/assets/logo.jpg",
    offers: [{ id: "psn-10", label: "10 USD", price: "2,400 DA" }],
  },
];

const samplePayment: PaymentMethod = {
  id: "baridimob",
  name: "BaridiMob",
  accountLabel: "BaridiMob RIP",
  value: "00799999002298148844",
};

describe("catalog domain helpers", () => {
  it("filters products by store section, defaulting to games", () => {
    expect(filterProductsByCategory(sampleProducts, "all")).toHaveLength(2);
    expect(filterProductsByCategory(sampleProducts, "games")).toHaveLength(1);
    expect(filterProductsByCategory(sampleProducts, "cards")).toHaveLength(1);
    expect(filterProductsByCategory(sampleProducts, "live")).toHaveLength(0);
  });

  it("always offers all section tabs in canonical order", () => {
    expect(getAvailableCategories()).toEqual([
      "all",
      "games",
      "live",
      "cards",
    ]);
    expect(getAvailableCategories()).toEqual([
      "all",
      "games",
      "live",
      "cards",
    ]);
  });

  it("groups products into non-empty sections in canonical order", () => {
    const groups = groupProductsBySection(sampleProducts);
    expect(groups.map((group) => group.section)).toEqual(["games", "cards"]);
    expect(groups[0]?.products.map((product) => product.id)).toEqual([
      "free-fire",
    ]);
    expect(groupProductsBySection([])).toEqual([]);
  });

  it("computes discount percent only from a real compare-at price", () => {
    expect(
      getOfferDiscountPercent({
        id: "a",
        label: "Pack",
        price: "800 DA",
        compareAtPrice: "1,000 DA",
      }),
    ).toBe(20);
    expect(
      getOfferDiscountPercent({ id: "b", label: "Pack", price: "800 DA" }),
    ).toBeNull();
    expect(
      getOfferDiscountPercent({
        id: "c",
        label: "Pack",
        price: "1,000 DA",
        compareAtPrice: "800 DA",
      }),
    ).toBeNull();
    expect(
      getBestDiscountPercent([
        { id: "a", label: "Pack", price: "900 DA", compareAtPrice: "1,000 DA" },
        { id: "b", label: "Pack", price: "500 DA", compareAtPrice: "1,000 DA" },
        { id: "c", label: "Pack", price: "500 DA" },
      ]),
    ).toBe(50);
    expect(getBestDiscountPercent(sampleProducts[0]?.offers ?? [])).toBeNull();
  });

  it("sanitizes allowed asset URLs and blocks unsafe schemes", () => {
    expect(sanitizeAssetUrl("/assets/free-fire.jpg")).toBe(
      "/assets/free-fire.jpg",
    );
    expect(sanitizeAssetUrl("https://cdn.example.com/game.webp")).toBe(
      "https://cdn.example.com/game.webp",
    );
    expect(
      sanitizeAssetUrl("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD"),
    ).toBe("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD");

    expect(sanitizeAssetUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeAssetUrl("http://insecure.example.com/a.jpg")).toBe("");
    expect(sanitizeAssetUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe("");
    expect(sanitizeAssetUrl("/assets/../etc/passwd")).toBe("");
    expect(sanitizeAssetUrl("invalid", "/assets/logo.jpg")).toBe(
      "/assets/logo.jpg",
    );
  });

  it("extracts numeric prices and selects the lowest offer label", () => {
    expect(extractNumericPrice("290 DA")).toBe(290);
    expect(extractNumericPrice("1,450 DA")).toBe(1450);
    expect(extractNumericPrice("23,500 DA")).toBe(23500);
    expect(extractNumericPrice("Free")).toBeNull();

    const firstProduct = sampleProducts[0];
    expect(firstProduct).toBeDefined();
    if (firstProduct) {
      expect(getLowestPriceLabel(firstProduct.offers)).toBe("290 DA");
    }
    expect(getLowestPriceLabel([])).toBeNull();
  });

  it("validates complete order submissions and reports specific errors", () => {
    const product = sampleProducts[0] ?? null;
    const offer = product?.offers[0] ?? null;

    const validErrors = validateOrderSubmission({
      product,
      offer,
      accountIdentifier: "512345678",
      customerPhone: "0550123456",
      paymentMethod: samplePayment,
      receiptFileName: "receipt.png",
      bannedIdentifiers: [],
    });
    expect(validErrors).toEqual([]);

    const emailProduct = sampleProducts[1] ?? null;
    const invalidEmailErrors = validateOrderSubmission({
      product: emailProduct,
      offer: emailProduct?.offers[0] ?? null,
      accountIdentifier: "not-an-email",
      customerPhone: "12345",
      paymentMethod: null,
      receiptFileName: "",
      bannedIdentifiers: [],
    });
    expect(invalidEmailErrors.map((err) => err.code)).toEqual([
      "invalidEmail",
      "phoneInvalid",
      "paymentMethodRequired",
      "receiptRequired",
    ]);

    const bannedErrors = validateOrderSubmission({
      product,
      offer,
      accountIdentifier: "512345678",
      customerPhone: "+213 550 12 34 56",
      paymentMethod: samplePayment,
      receiptFileName: "receipt.png",
      bannedIdentifiers: ["0550123456"],
    });
    expect(bannedErrors).toEqual([
      { field: "banned", code: "identifierBanned" },
    ]);
  });
});
