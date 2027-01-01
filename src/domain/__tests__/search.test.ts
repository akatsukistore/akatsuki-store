import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRODUCT_ALIASES,
  normalizeSearchText,
  productMatchesSearch,
  type SearchableProduct,
} from "../search";

const FREE_FIRE: SearchableProduct = {
  id: "free-fire",
  name: "Free Fire",
  publisher: "Garena",
};
const PUBG: SearchableProduct = {
  id: "pubg-mobile",
  name: "PUBG Mobile",
  publisher: "Krafton",
};
const YALLA: SearchableProduct = {
  id: "yalla-ludo",
  name: "Yalla Ludo",
  publisher: "Aviva Sun",
};
const SUGO: SearchableProduct = {
  id: "sugo",
  name: "Sugo",
  publisher: "Sugo",
};

describe("normalizeSearchText", () => {
  it("lowercases and collapses punctuation and spaces", () => {
    expect(normalizeSearchText("  Free-Fire!  MAX ")).toBe("free fire max");
    expect(normalizeSearchText("PUBG_Mobile")).toBe("pubg mobile");
  });

  it("strips Arabic diacritics and tatweel", () => {
    expect(normalizeSearchText("فْرِي فَايِر")).toBe("فري فاير");
    expect(normalizeSearchText("فريـــ فاير")).toBe("فري فاير");
  });

  it("unifies ة/ه, ى/ي and hamza-alef variants", () => {
    expect(normalizeSearchText("لعبة")).toBe(normalizeSearchText("لعبه"));
    expect(normalizeSearchText("موسى")).toBe(normalizeSearchText("موسي"));
    expect(normalizeSearchText("إسلام أحمد آدم")).toBe("اسلام احمد ادم");
  });

  it("strips Latin accents", () => {
    expect(normalizeSearchText("Pokémon Café")).toBe("pokemon cafe");
  });
});

describe("productMatchesSearch", () => {
  it("matches built-in Arabic and short aliases", () => {
    expect(productMatchesSearch(FREE_FIRE, "فري فاير")).toBe(true);
    expect(productMatchesSearch(FREE_FIRE, "ff")).toBe(true);
    expect(productMatchesSearch(FREE_FIRE, "freefire")).toBe(true);
    expect(productMatchesSearch(PUBG, "بوبجي")).toBe(true);
    expect(productMatchesSearch(PUBG, "pubg")).toBe(true);
    expect(productMatchesSearch(YALLA, "يلا لودو")).toBe(true);
    expect(productMatchesSearch(YALLA, "لودو")).toBe(true);
    expect(productMatchesSearch(SUGO, "سوغو")).toBe(true);
  });

  it("matches Arabic spelling variants of aliases", () => {
    expect(productMatchesSearch(FREE_FIRE, "فْرِي فاير")).toBe(true);
    expect(productMatchesSearch(FREE_FIRE, "فريــ فاير")).toBe(true);
    expect(productMatchesSearch(PUBG, "بُوبجي")).toBe(true);
  });

  it("matches name, publisher and id with token matching", () => {
    expect(productMatchesSearch(FREE_FIRE, "garena")).toBe(true);
    expect(productMatchesSearch(FREE_FIRE, "fire garena")).toBe(true);
    expect(productMatchesSearch(YALLA, "لودو يلا")).toBe(true);
    expect(productMatchesSearch(PUBG, "mobile krafton")).toBe(true);
  });

  it("matches admin-defined aliases with ة/ه and ى/ي variants", () => {
    const product: SearchableProduct = {
      id: "custom",
      name: "Custom Game",
      publisher: "Studio",
      aliases: ["لعبة الأسطورة", "موسى"],
    };
    expect(productMatchesSearch(product, "لعبه الاسطوره")).toBe(true);
    expect(productMatchesSearch(product, "موسي")).toBe(true);
  });

  it("applies generic aliases when the product name contains the keyword", () => {
    const mlbb: SearchableProduct = {
      id: "ml-1",
      name: "Mobile Legends: Bang Bang",
      publisher: "Moonton",
    };
    expect(productMatchesSearch(mlbb, "موبايل ليجندز")).toBe(true);
    expect(productMatchesSearch(mlbb, "mlbb")).toBe(true);

    const roblox: SearchableProduct = {
      id: "rbx",
      name: "Roblox",
      publisher: "Roblox Corporation",
    };
    expect(productMatchesSearch(roblox, "روبلوكس")).toBe(true);

    const tiktok: SearchableProduct = {
      id: "tt-coins",
      name: "TikTok Coins",
      publisher: "TikTok",
    };
    expect(productMatchesSearch(tiktok, "تيك توك")).toBe(true);
    expect(productMatchesSearch(tiktok, "tiktok")).toBe(true);
  });

  it("matches region words already in product names", () => {
    const steamUs: SearchableProduct = {
      id: "steam-wallet-us",
      name: "Steam Wallet US",
      publisher: "Valve",
      aliases: ["ستيم أمريكا"],
    };
    const steamEu: SearchableProduct = {
      id: "steam-wallet-eu",
      name: "Steam Wallet EU",
      publisher: "Valve",
    };
    const bonus: SearchableProduct = {
      id: "bonus-pack",
      name: "Bonus Pack",
      publisher: "Studio",
    };
    expect(productMatchesSearch(steamUs, "steam us")).toBe(true);
    expect(productMatchesSearch(steamUs, "us")).toBe(true);
    expect(productMatchesSearch(steamUs, "ستيم")).toBe(true);
    expect(productMatchesSearch(steamEu, "steam us")).toBe(false);
    expect(productMatchesSearch(steamEu, "eu")).toBe(true);
    // Short region codes must start a word: "us" is inside "bonus".
    expect(productMatchesSearch(bonus, "us")).toBe(false);
    expect(productMatchesSearch(bonus, "bon")).toBe(true);
  });

  it("does not match unrelated products and matches empty queries", () => {
    expect(productMatchesSearch(FREE_FIRE, "بوبجي")).toBe(false);
    expect(productMatchesSearch(SUGO, "ff")).toBe(false);
    expect(productMatchesSearch(FREE_FIRE, "")).toBe(true);
    expect(productMatchesSearch(FREE_FIRE, "   ")).toBe(true);
  });

  it("seeds the documented default aliases", () => {
    expect(DEFAULT_PRODUCT_ALIASES["free-fire"]).toContain("فري فاير");
    expect(DEFAULT_PRODUCT_ALIASES["pubg"]).toContain("بوبجي");
    expect(DEFAULT_PRODUCT_ALIASES["yalla-ludo"]).toContain("يلا لودو");
    expect(DEFAULT_PRODUCT_ALIASES["sugo"]).toContain("سوغو");
  });
});
