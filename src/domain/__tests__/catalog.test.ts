import { describe, expect, it } from "vitest";
import {
  extractNumericPrice,
  filterProductsByCategory,
  getAvailableCategories,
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
  it("filters products by fulfillment category", () => {
    expect(filterProductsByCategory(sampleProducts, "all")).toHaveLength(2);
    expect(filterProductsByCategory(sampleProducts, "id")).toHaveLength(1);
    expect(filterProductsByCategory(sampleProducts, "email")).toHaveLength(1);
    expect(filterProductsByCategory(sampleProducts, "user")).toHaveLength(0);
  });

  it("derives available categories in canonical order", () => {
    expect(getAvailableCategories(sampleProducts)).toEqual([
      "all",
      "id",
      "email",
    ]);
    expect(getAvailableCategories([])).toEqual(["all"]);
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
