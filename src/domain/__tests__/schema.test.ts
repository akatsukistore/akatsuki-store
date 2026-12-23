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
    expect(result.data.paymentMethods.map((method) => method.id)).toEqual([
      "baridimob",
      "binance",
      "bybit",
    ]);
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
