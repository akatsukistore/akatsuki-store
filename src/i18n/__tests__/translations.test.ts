import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ar, en, fr, translate, translations } from "../translations";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;
const EM_OR_EN_DASH_PATTERN = /[\u2013\u2014]/;

function collectStrings(value: unknown, path = "root"): Array<[string, string]> {
  if (typeof value === "string") {
    return [[path, value]];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      collectStrings(item, `${path}[${index}]`),
    );
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      collectStrings(child, `${path}.${key}`),
    );
  }
  return [];
}

describe("translations and store-data copy hygiene", () => {
  it("ensures ar, en, and fr share identical non-empty key sets", () => {
    const enKeys = Object.keys(en).sort();
    const arKeys = Object.keys(ar).sort();
    const frKeys = Object.keys(fr).sort();

    expect(arKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);

    for (const locale of ["ar", "en", "fr"] as const) {
      for (const [key, value] of Object.entries(translations[locale])) {
        expect(
          value.trim().length,
          `${locale}.${key} must be non-empty`,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("contains zero emojis and zero em/en dashes across all translations", () => {
    for (const locale of ["ar", "en", "fr"] as const) {
      for (const [key, value] of Object.entries(translations[locale])) {
        expect(
          EMOJI_PATTERN.test(value),
          `Emoji detected in ${locale}.${key}: "${value}"`,
        ).toBe(false);
        expect(
          EM_OR_EN_DASH_PATTERN.test(value),
          `Em/en dash detected in ${locale}.${key}: "${value}"`,
        ).toBe(false);
      }
    }
  });

  it("contains zero emojis and zero em/en dashes across public/store-data.json", () => {
    const raw = readFileSync(
      resolve(process.cwd(), "public/store-data.json"),
      "utf-8",
    );
    const data: unknown = JSON.parse(raw);
    const stringEntries = collectStrings(data);

    expect(stringEntries.length).toBeGreaterThan(0);
    for (const [path, value] of stringEntries) {
      expect(
        EMOJI_PATTERN.test(value),
        `Emoji detected in store-data.json at ${path}: "${value}"`,
      ).toBe(false);
      expect(
        EM_OR_EN_DASH_PATTERN.test(value),
        `Em/en dash detected in store-data.json at ${path}: "${value}"`,
      ).toBe(false);
    }
  });

  it("interpolates template parameters cleanly", () => {
    expect(translate("en", "catalog.offersCount", { count: 6 })).toBe(
      "6 offers",
    );
    expect(translate("ar", "catalog.startingFrom", { price: "290 DA" })).toBe(
      "ابتداءً من 290 DA",
    );
  });
});
