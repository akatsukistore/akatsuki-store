import { describe, expect, it } from "vitest";
import {
  countProductsByDelivery,
  countProductsBySection,
  extractNumericPrice,
  filterProductsByCategory,
  filterProductsByDelivery,
  getAvailableCategories,
  getBestDiscountPercent,
  getDeliveryType,
  getOfferDiscountPercent,
  getVisibleCatalogProducts,
  groupProductsBySection,
  getLowestPriceLabel,
  isCodeProduct,
  isValidEmail,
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

  it("derives delivery type from fulfillmentType", () => {
    expect(getDeliveryType("email")).toBe("email-code");
    expect(getDeliveryType("id")).toBe("direct");
    expect(getDeliveryType("user")).toBe("direct");
    const [game, card] = sampleProducts as [Product, Product];
    expect(getDeliveryType(game)).toBe("direct");
    expect(getDeliveryType(card)).toBe("email-code");
    expect(isCodeProduct(card)).toBe(true);
    expect(isCodeProduct(game)).toBe(false);
    expect(isCodeProduct({ fulfillmentType: "user" })).toBe(false);
  });

  it("filters and counts products by delivery and section", () => {
    const live: Product = {
      id: "bigo",
      name: "Bigo Live",
      publisher: "Bigo",
      fulfillmentType: "user",
      section: "live",
      imageUrl: "/assets/logo.jpg",
      offers: [{ id: "b-1", label: "100 Beans", price: "300 DA" }],
    };
    const all = [...sampleProducts, live];
    expect(filterProductsByDelivery(all, "all")).toHaveLength(3);
    expect(
      filterProductsByDelivery(all, "direct").map((p) => p.id),
    ).toEqual(["free-fire", "bigo"]);
    expect(
      filterProductsByDelivery(all, "email-code").map((p) => p.id),
    ).toEqual(["psn-card"]);
    expect(countProductsByDelivery(all)).toEqual({
      all: 3,
      direct: 2,
      "email-code": 1,
    });
    expect(countProductsBySection(all)).toEqual({
      all: 3,
      games: 1,
      live: 1,
      cards: 1,
    });
    expect(countProductsByDelivery([])).toEqual({
      all: 0,
      direct: 0,
      "email-code": 0,
    });
  });

  it("pages the catalog round-robin across sections", () => {
    const make = (id: string, section: Product["section"]): Product => ({
      id,
      name: id,
      publisher: "Studio",
      fulfillmentType: "id",
      section,
      imageUrl: "/assets/logo.jpg",
      offers: [{ id: `${id}-1`, label: "Pack", price: "100 DA" }],
    });
    const many = [
      make("g1", "games"), make("g2", "games"), make("g3", "games"),
      make("l1", "live"), make("l2", "live"),
      make("c1", "cards"),
    ];
    expect(
      getVisibleCatalogProducts(many, 3).map((p) => p.id),
    ).toEqual(["g1", "l1", "c1"]);
    expect(
      getVisibleCatalogProducts(many, 5).map((p) => p.id),
    ).toEqual(["g1", "l1", "c1", "g2", "l2"]);
    expect(getVisibleCatalogProducts(many, 48)).toHaveLength(6);
    expect(
      getVisibleCatalogProducts(
        many.filter((p) => p.section === "games"),
        2,
      ).map((p) => p.id),
    ).toEqual(["g1", "g2"]);
  });

  it("validates delivery emails", () => {
    expect(isValidEmail("gamer@example.com")).toBe(true);
    expect(isValidEmail(" first.last+tag@sub.domain.co ")).toBe(true);
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("name@gmail")).toBe(false);
    expect(isValidEmail("name@.com")).toBe(false);
    expect(isValidEmail("name@example.c")).toBe(false);
    expect(isValidEmail("na me@example.com")).toBe(false);
    expect(isValidEmail("name@@example.com")).toBe(false);
    expect(isValidEmail(".name@example.com")).toBe(false);
    expect(isValidEmail("na..me@example.com")).toBe(false);
    expect(isValidEmail("name@-example.com")).toBe(false);
  });

  it("requires a valid customer email for code products, not a player ID", () => {
    const emailProduct = sampleProducts[1] as Product;
    const base = {
      product: emailProduct,
      offer: emailProduct.offers[0] ?? null,
      accountIdentifier: "",
      customerPhone: "0550123456",
      paymentMethod: samplePayment,
      receiptFileName: "receipt.png",
      bannedIdentifiers: [],
    };
    expect(
      validateOrderSubmission({ ...base, customerEmail: "" }),
    ).toEqual([{ field: "customerEmail", code: "emailRequired" }]);
    expect(
      validateOrderSubmission({ ...base, customerEmail: "bad@" }),
    ).toEqual([{ field: "customerEmail", code: "invalidEmail" }]);
    expect(
      validateOrderSubmission({
        ...base,
        customerEmail: "gamer@example.com",
      }),
    ).toEqual([]);
    // Legacy callers passing the email as accountIdentifier still work.
    expect(
      validateOrderSubmission({
        ...base,
        accountIdentifier: "gamer@example.com",
      }),
    ).toEqual([]);
  });

  it("requires a server for dropdown and typed server products", () => {
    const base = {
      offer: sampleProducts[0]?.offers[0] ?? null,
      accountIdentifier: "512345678",
      customerPhone: "0550123456",
      paymentMethod: samplePayment,
      receiptFileName: "receipt.png",
      bannedIdentifiers: [],
    };
    const first = sampleProducts[0];
    if (!first) throw new Error("sample product missing");
    const dropdownProduct: Product = {
      ...first,
      serverOptions: [
        { value: "America", label: "America" },
        { value: "Europe", label: "Europe" },
      ],
    };
    expect(
      validateOrderSubmission({ ...base, product: dropdownProduct }).map(
        (e) => e.code,
      ),
    ).toContain("serverRequired");
    expect(
      validateOrderSubmission({
        ...base,
        product: dropdownProduct,
        server: "Europe",
      }),
    ).toEqual([]);
    expect(
      validateOrderSubmission({
        ...base,
        product: dropdownProduct,
        server: "Atlantis",
      }).map((e) => e.code),
    ).toContain("serverRequired");
    const typedProduct: Product = {
      ...first,
      serverInput: "typed",
    };
    expect(
      validateOrderSubmission({ ...base, product: typedProduct }).map(
        (e) => e.code,
      ),
    ).toContain("serverRequired");
    expect(
      validateOrderSubmission({ ...base, product: typedProduct, server: "1234" }),
    ).toEqual([]);
  });
});
