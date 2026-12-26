import { describe, expect, it } from "vitest";
import {
  isProductAvailable,
  sortProducts,
  validateOrderSubmission,
  validatePlayerId,
} from "@/domain/catalog";
import { parseStoreData } from "@/domain/schema";
import type { Product } from "@/domain/types";
import {
  dismissAnnouncement,
  findNewProductIds,
  hashText,
  isAnnouncementDismissed,
  resolveAnnouncementText,
} from "../storefrontFeatures";

function makeProduct(partial: Partial<Product>): Product {
  return {
    id: "p1",
    name: "Game",
    publisher: "Pub",
    fulfillmentType: "id",
    imageUrl: "/assets/x.jpg",
    offers: [{ id: "o1", label: "Pack", price: "500 DA" }],
    ...partial,
  };
}

describe("validatePlayerId", () => {
  it("accepts a typical numeric ID with surrounding spaces trimmed", () => {
    expect(
      validatePlayerId("  123456789  ", {
        type: "alphanumeric",
        minLength: 4,
        maxLength: 20,
      }).valid,
    ).toBe(true);
  });

  it("rejects letters for numeric format", () => {
    const result = validatePlayerId("123abc", {
      type: "numeric",
      minLength: 4,
      maxLength: 20,
    });
    expect(result.valid).toBe(false);
    expect(result.code).toBe("idInvalidChars");
  });

  it("rejects symbols for alphanumeric and spaces for free", () => {
    expect(
      validatePlayerId("12-34", {
        type: "alphanumeric",
        minLength: 4,
        maxLength: 20,
      }).code,
    ).toBe("idInvalidChars");
    expect(
      validatePlayerId("ab cd", {
        type: "free",
        minLength: 4,
        maxLength: 20,
      }).code,
    ).toBe("idInvalidChars");
    expect(
      validatePlayerId("ab_cd-1", {
        type: "free",
        minLength: 4,
        maxLength: 20,
      }).valid,
    ).toBe(true);
  });

  it("enforces length bounds with params", () => {
    expect(
      validatePlayerId("12", {
        type: "numeric",
        minLength: 4,
        maxLength: 20,
      }),
    ).toMatchObject({ valid: false, code: "idTooShort", params: { min: 4 } });
    expect(
      validatePlayerId("123456", {
        type: "numeric",
        minLength: 4,
        maxLength: 5,
      }),
    ).toMatchObject({ valid: false, code: "idTooLong", params: { max: 5 } });
  });

  it("blocks order submission with an invalid ID", () => {
    const errors = validateOrderSubmission({
      product: makeProduct({
        idFormat: { type: "numeric", minLength: 6, maxLength: 12 },
      }),
      offer: { id: "o1", label: "Pack", price: "500 DA" },
      accountIdentifier: "abc",
      customerPhone: "0550123456",
      paymentMethod: {
        id: "baridimob",
        name: "BaridiMob",
        accountLabel: "RIP",
        value: "123",
      },
      receiptFileName: "receipt.jpg",
      bannedIdentifiers: [],
    });
    expect(errors.some((error) => error.field === "accountIdentifier")).toBe(
      true,
    );
  });
});

describe("availability and sorting", () => {
  it("treats missing available as available", () => {
    expect(isProductAvailable(makeProduct({}))).toBe(true);
    expect(isProductAvailable(makeProduct({ available: false }))).toBe(false);
  });

  it("sorts featured first by default, stable otherwise", () => {
    const a = makeProduct({ id: "a" });
    const b = makeProduct({ id: "b", featured: true });
    const c = makeProduct({ id: "c" });
    expect(sortProducts([a, b, c], "featured").map((p) => p.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });

  it("sorts by cheapest pack price both ways", () => {
    const cheap = makeProduct({
      id: "cheap",
      offers: [
        { id: "o1", label: "A", price: "900 DA" },
        { id: "o2", label: "B", price: "290 DA" },
      ],
    });
    const mid = makeProduct({
      id: "mid",
      offers: [{ id: "o1", label: "A", price: "650 DA" }],
    });
    const pricey = makeProduct({
      id: "pricey",
      offers: [{ id: "o1", label: "A", price: "1,450 DA" }],
    });
    expect(
      sortProducts([pricey, cheap, mid], "priceAsc").map((p) => p.id),
    ).toEqual(["cheap", "mid", "pricey"]);
    expect(
      sortProducts([pricey, cheap, mid], "priceDesc").map((p) => p.id),
    ).toEqual(["pricey", "mid", "cheap"]);
  });
});

describe("announcement", () => {
  it("resolves locale text with fallback and hides when empty", () => {
    expect(resolveAnnouncementText(undefined, "ar")).toBe("");
    expect(
      resolveAnnouncementText({ ar: "مرحباً", en: "", fr: "" }, "en"),
    ).toBe("مرحباً");
    expect(
      resolveAnnouncementText({ ar: "مرحباً", en: "Hello", fr: "" }, "en"),
    ).toBe("Hello");
  });

  it("dismissal is keyed by text hash", () => {
    dismissAnnouncement("عرض اليوم");
    expect(isAnnouncementDismissed("عرض اليوم")).toBe(true);
    expect(isAnnouncementDismissed("إعلان آخر")).toBe(false);
    expect(hashText("x")).toBe(hashText("x"));
    expect(hashText("x")).not.toBe(hashText("y"));
  });
});

describe("notification snapshot diff", () => {
  it("returns only new product ids, none on first visit", () => {
    expect(findNewProductIds(null, ["a", "b"])).toEqual([]);
    expect(findNewProductIds(["a"], ["a", "b", "c"])).toEqual(["b", "c"]);
    expect(findNewProductIds(["a", "b"], ["a"])).toEqual([]);
  });
});

describe("schema backward compatibility", () => {
  it("parses legacy data without new fields and defaults them", () => {
    const result = parseStoreData({
      schemaVersion: 1,
      name: "Store",
      whatsapp: "0550000000",
      logoUrl: "/assets/logo.jpg",
      backdropUrl: "/assets/bg.jpg",
      products: [
        {
          id: "free-fire",
          name: "Free Fire",
          publisher: "Garena",
          fulfillmentType: "id",
          imageUrl: "/assets/free-fire.jpg",
          offers: [{ id: "o1", label: "110", price: "290 DA" }],
        },
      ],
      paymentMethods: [],
      bannedIdentifiers: [],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.products[0]?.available).toBe(true);
      expect(result.data.announcement).toBeUndefined();
    }
  });

  it("parses announcement and idFormat when present", () => {
    const result = parseStoreData({
      schemaVersion: 1,
      name: "Store",
      whatsapp: "0550000000",
      logoUrl: "/assets/logo.jpg",
      backdropUrl: "/assets/bg.jpg",
      announcement: { ar: "مرحباً", en: "", fr: "" },
      products: [
        {
          id: "free-fire",
          name: "Free Fire",
          publisher: "Garena",
          fulfillmentType: "id",
          available: false,
          idFormat: { type: "numeric", minLength: 6, maxLength: 12 },
          imageUrl: "/assets/free-fire.jpg",
          offers: [{ id: "o1", label: "110", price: "290 DA" }],
        },
      ],
      paymentMethods: [],
      bannedIdentifiers: [],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.announcement?.ar).toBe("مرحباً");
      expect(result.data.products[0]?.available).toBe(false);
      expect(result.data.products[0]?.idFormat?.type).toBe("numeric");
    }
  });
});
