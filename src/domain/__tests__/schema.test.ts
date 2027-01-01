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
    expect(result.data.products).toHaveLength(325);
    expect(result.data.products.slice(0, 66).map((product) => product.id)).toEqual([
      "free-fire",
      "pubg-mobile",
      "yalla-ludo",
      "sugo",
      "poppo-live",
      "amar",
      "olamet",
      "hiya-chat",
      "super-meet",
      "yoyo",
      "imo",
      "talktalk",
      "jackaroo-king",
      "yahlive",
      "tango-live",
      "layla",
      "yoki",
      "tami",
      "mico-live",
      "mango-live",
      "echo",
      "haya-chat",
      "super-live",
      "blood-strike-max",
      "mobile-legends",
      "genshin-impact",
      "honkai-star-rail",
      "zenless-zone-zero",
      "wuthering-waves",
      "honor-of-kings",
      "call-of-duty-mobile",
      "arena-breakout",
      "delta-force",
      "roblox",
      "valorant",
      "wild-rift",
      "bigo-live",
      "soulchill",
      "likee",
      "starmaker",
      "telegram",
      "8-ball-pool",
      "stumble-guys",
      "eggy-party",
      "growtopia",
      "avakin-life",
      "zepeto",
      "jawaker",
      "teen-patti-gold",
      "state-of-survival",
      "whiteout-survival",
      "kingshot",
      "identity-v",
      "sky-children-of-the-light",
      "eafc-mobile",
      "farlight-84",
      "super-sus",
      "blockman-go",
      "sausage-man",
      "knives-out",
      "metal-slug-awakening",
      "honkai-impact-3rd",
      "punishing-gray-raven",
      "azur-lane",
      "afk-journey",
      "watcher-of-realms",
    ]);
    expect(
      result.data.products.slice(0, 66).map((product) => [
        product.id,
        product.section,
        product.featured,
      ]),
    ).toEqual([
      ["free-fire", "games", true],
      ["pubg-mobile", "games", true],
      ["yalla-ludo", "live", true],
      ["sugo", "live", true],
      ["poppo-live", "live", true],
      ["amar", "live", true],
      ["olamet", "live", true],
      ["hiya-chat", "live", true],
      ["super-meet", "live", true],
      ["yoyo", "live", true],
      ["imo", "live", true],
      ["talktalk", "live", true],
      ["jackaroo-king", "live", true],
      ["yahlive", "live", true],
      ["tango-live", "live", true],
      ["layla", "live", true],
      ["yoki", "live", true],
      ["tami", "live", true],
      ["mico-live", "live", true],
      ["mango-live", "live", true],
      ["echo", "live", true],
      ["haya-chat", "live", true],
      ["super-live", "live", true],
      ["blood-strike-max", "games", true],
      ["mobile-legends", "games", false],
      ["genshin-impact", "games", false],
      ["honkai-star-rail", "games", false],
      ["zenless-zone-zero", "games", false],
      ["wuthering-waves", "games", false],
      ["honor-of-kings", "games", false],
      ["call-of-duty-mobile", "games", false],
      ["arena-breakout", "games", false],
      ["delta-force", "games", false],
      ["roblox", "games", false],
      ["valorant", "games", false],
      ["wild-rift", "games", false],
      ["bigo-live", "live", false],
      ["soulchill", "live", false],
      ["likee", "live", false],
      ["starmaker", "live", false],
      ["telegram", "live", false],
      ["8-ball-pool", "games", false],
      ["stumble-guys", "games", false],
      ["eggy-party", "games", false],
      ["growtopia", "games", false],
      ["avakin-life", "games", false],
      ["zepeto", "live", false],
      ["jawaker", "games", false],
      ["teen-patti-gold", "games", false],
      ["state-of-survival", "games", false],
      ["whiteout-survival", "games", false],
      ["kingshot", "games", false],
      ["identity-v", "games", false],
      ["sky-children-of-the-light", "games", false],
      ["eafc-mobile", "games", false],
      ["farlight-84", "games", false],
      ["super-sus", "games", false],
      ["blockman-go", "games", false],
      ["sausage-man", "games", false],
      ["knives-out", "games", false],
      ["metal-slug-awakening", "games", false],
      ["honkai-impact-3rd", "games", false],
      ["punishing-gray-raven", "games", false],
      ["azur-lane", "games", false],
      ["afk-journey", "games", false],
      ["watcher-of-realms", "games", false],
    ]);
    // Free Fire top-ups are currently unavailable (owner, 2026-12-27):
    // it stays listed with its prices, flagged available: false. Flip that
    // one value in store-data.json (and this expectation) to re-enable it.
    expect(
      result.data.products.slice(0, 66).map((product) => [product.id, product.available]),
    ).toEqual([
      ["free-fire", false],
      ["pubg-mobile", true],
      ["yalla-ludo", true],
      ["sugo", true],
      ["poppo-live", true],
      ["amar", true],
      ["olamet", true],
      ["hiya-chat", true],
      ["super-meet", true],
      ["yoyo", true],
      ["imo", true],
      ["talktalk", true],
      ["jackaroo-king", true],
      ["yahlive", true],
      ["tango-live", true],
      ["layla", true],
      ["yoki", true],
      ["tami", true],
      ["mico-live", true],
      ["mango-live", true],
      ["echo", true],
      ["haya-chat", true],
      ["super-live", true],
      ["blood-strike-max", true],
      ["mobile-legends", true],
      ["genshin-impact", true],
      ["honkai-star-rail", true],
      ["zenless-zone-zero", true],
      ["wuthering-waves", true],
      ["honor-of-kings", true],
      ["call-of-duty-mobile", true],
      ["arena-breakout", true],
      ["delta-force", true],
      ["roblox", true],
      ["valorant", true],
      ["wild-rift", true],
      ["bigo-live", true],
      ["soulchill", true],
      ["likee", true],
      ["starmaker", true],
      ["telegram", true],
      ["8-ball-pool", true],
      ["stumble-guys", true],
      ["eggy-party", true],
      ["growtopia", true],
      ["avakin-life", true],
      ["zepeto", true],
      ["jawaker", true],
      ["teen-patti-gold", true],
      ["state-of-survival", true],
      ["whiteout-survival", true],
      ["kingshot", true],
      ["identity-v", true],
      ["sky-children-of-the-light", true],
      ["eafc-mobile", true],
      ["farlight-84", true],
      ["super-sus", true],
      ["blockman-go", true],
      ["sausage-man", true],
      ["knives-out", true],
      ["metal-slug-awakening", true],
      ["honkai-impact-3rd", true],
      ["punishing-gray-raven", true],
      ["azur-lane", true],
      ["afk-journey", true],
      ["watcher-of-realms", true],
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
