import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseStoreData } from "../schema";

describe("storeDataSchema", () => {
  it("validates the production public/store-data.json with all real catalog data", () => {
    const raw = readFileSync(
      resolve(process.cwd(), "public/store-data.json"),
      "utf-8",
    );
    const parsedJson: unknown = JSON.parse(raw);
    const result = parseStoreData(parsedJson);

    expect(result.success).toBe(true);
    if (!result.success) {
      return;
    }

    expect(result.data.schemaVersion).toBe(1);
    expect(result.data.name).toBe("akatsuki-Store");
    expect(result.data.whatsapp).toBe("0658613828");
    expect(result.data.products.map((product) => product.id)).toEqual([
      "free-fire",
      "pubg-mobile",
      "yalla-ludo",
      "sugo",
    ]);
    expect(
      result.data.products.map((product) => [
        product.id,
        product.section,
        product.featured,
      ]),
    ).toEqual([
      ["free-fire", "games", true],
      ["pubg-mobile", "games", true],
      ["yalla-ludo", "live", true],
      ["sugo", "live", true],
    ]);
    expect(result.data.paymentMethods.map((method) => method.id)).toEqual([
      "baridimob",
      "binance",
      "bybit",
    ]);
    expect(result.data.usdRateDzd).toBe(271.99);
    expect(
      result.data.paymentMethods.map((method) => method.currency),
    ).toEqual(["DZD", "USD", "USD"]);
  });

  it("defaults section to games and featured to false for legacy data", () => {
    const result = parseStoreData({
      schemaVersion: 1,
      name: "akatsuki-Store",
      whatsapp: "0658613828",
      logoUrl: "/assets/logo.jpg",
      backdropUrl: "/assets/akatsuki-cloud-bg.jpg",
      products: [
        {
          id: "legacy",
          name: "Legacy Game",
          publisher: "Studio",
          fulfillmentType: "id",
          imageUrl: "/assets/logo.jpg",
          offers: [
            {
              id: "legacy-1",
              label: "Pack",
              price: "800 DA",
              compareAtPrice: "1,000 DA",
            },
          ],
        },
      ],
      paymentMethods: [
        {
          id: "legacy-pay",
          name: "Legacy Pay",
          accountLabel: "Account",
          value: "123",
        },
      ],
      bannedIdentifiers: [],
    });

    expect(result.success).toBe(true);
    if (!result.success) {
      return;
    }
    expect(result.data.usdRateDzd).toBe(271.99);
    expect(result.data.paymentMethods[0]?.currency).toBe("DZD");
    expect(result.data.products[0]?.section).toBe("games");
    expect(result.data.products[0]?.featured).toBe(false);
    expect(result.data.products[0]?.offers[0]?.compareAtPrice).toBe("1,000 DA");
  });

  it("rejects malformed payloads and unsafe asset URLs", () => {
    const invalidResult = parseStoreData({
      schemaVersion: 1,
      name: "akatsuki-Store",
      whatsapp: "0658613828",
      logoUrl: "javascript:alert(1)",
      backdropUrl: "/assets/akatsuki-cloud-bg.jpg",
      products: [],
      paymentMethods: [],
      bannedIdentifiers: [],
    });

    expect(invalidResult.success).toBe(false);
    if (!invalidResult.success) {
      expect(invalidResult.issues.length).toBeGreaterThan(0);
    }
  });
});
