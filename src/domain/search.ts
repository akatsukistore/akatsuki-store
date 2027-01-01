import type { Product } from "./types";

/**
 * Built-in search aliases, keyed by product id / name keyword.
 * A key applies to a product when its normalized id or name contains the
 * key (so "pubg" covers the "pubg-mobile" product) or contains one of the
 * longer aliases (so an Arabic-named product still matches).
 */
export const DEFAULT_PRODUCT_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "free-fire": ["فري فاير", "ff", "freefire", "free fire"],
  pubg: ["بوبجي", "pubg", "ببجي"],
  "yalla-ludo": ["يلا لودو", "yalla", "لودو", "yalla ludo"],
  sugo: ["سوغو", "sugo"],
  "mobile-legends": ["mobile legends", "موبايل ليجندز", "mlbb"],
  roblox: ["roblox", "روبلوكس"],
  tiktok: ["tiktok", "tik tok", "تيك توك"],
};

const ARABIC_DIACRITICS = /[\u064b-\u065f\u0670]/g;
const TATWEEL = /\u0640/g;
const COMBINING_MARKS = /[\u0300-\u036f]/g;
const NON_ALPHANUMERIC = /[^\p{L}\p{N}]+/gu;

/**
 * Normalizes text for search comparison: lowercase, Arabic diacritics and
 * tatweel removed, ة/ه, ى/ي and hamza-alef variants unified, Latin accents
 * stripped, and punctuation collapsed to single spaces.
 */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(ARABIC_DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[إأآ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(NON_ALPHANUMERIC, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(text: string): string {
  return normalizeSearchText(text).replace(/ /g, "");
}

function defaultAliasesFor(product: Pick<Product, "id" | "name">): string[] {
  const idCompact = compact(product.id);
  const nameCompact = compact(product.name);
  const aliases: string[] = [];

  for (const [key, keyAliases] of Object.entries(DEFAULT_PRODUCT_ALIASES)) {
    const keyCompact = compact(key);
    const keyApplies =
      idCompact === keyCompact ||
      idCompact.includes(keyCompact) ||
      nameCompact.includes(keyCompact) ||
      keyAliases.some((alias) => {
        const aliasCompact = compact(alias);
        // Short aliases such as "ff" would match unrelated names.
        return (
          aliasCompact.length >= 3 &&
          (nameCompact.includes(aliasCompact) ||
            idCompact.includes(aliasCompact))
        );
      });
    if (keyApplies) {
      aliases.push(...keyAliases);
    }
  }

  return aliases;
}

export type SearchableProduct = Pick<
  Product,
  "id" | "name" | "publisher" | "aliases"
>;

export function productMatchesSearch(
  product: SearchableProduct,
  query: string,
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) {
    return true;
  }

  const fields = [
    product.name,
    product.publisher,
    product.id,
    ...(product.aliases ?? []),
    ...defaultAliasesFor(product),
  ];
  const normalizedFields = fields.map(normalizeSearchText);
  const compactQuery = normalizedQuery.replace(/ /g, "");

  // Very short queries (region codes, "ff") go through word-prefix token
  // matching below only, so "us" does not match inside "bonus".
  if (
    compactQuery.length >= 3 &&
    normalizedFields.some(
      (field) =>
        field.includes(normalizedQuery) ||
        field.replace(/ /g, "").includes(compactQuery),
    )
  ) {
    return true;
  }

  // Token matching: every query word must appear somewhere across fields,
  // so "لودو يلا", "fire garena" and region words already in product
  // names ("steam us", "psn eu") still match. Short tokens (region codes
  // like "us"/"eu") must start a word, so "us" does not match "bonus";
  // longer tokens may also match inside the compacted fields.
  const words = normalizedFields.flatMap((field) =>
    field.split(" ").filter((word) => word.length > 0),
  );
  const combinedCompact = normalizedFields.join("").replace(/ /g, "");
  return normalizedQuery
    .split(" ")
    .every(
      (token) =>
        words.some((word) => word.startsWith(token)) ||
        (token.length >= 4 && combinedCompact.includes(token)),
    );
}
