import {
  extractNumericPrice,
  getOfferDiscountPercent,
  isProductAvailable,
} from "./catalog";
import { productMatchesSearch } from "./search";
import type { Offer, Product } from "./types";

/**
 * Helpers for the tap-to-open shopping experience (icon rail, quick view,
 * highlighted offers), inspired by Codashop / UniPin / SEAGM / BitTopup.
 * Everything is derived from real catalog data only: no invented prices,
 * discounts or popularity claims.
 */

/** Leading quantity in a pack label, e.g. "1,800 UC" -> 1800. */
export function parseOfferUnits(label: string): number | null {
  const match = /^\s*([\d][\d,.\s]*)/.exec(label);
  if (!match?.[1]) return null;
  const value = Number(match[1].replace(/[\s,]/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Final price per 100 units, for honest pack comparison.
 * Returns null when the label has no quantity or the price is unparsable.
 */
export function getOfferPricePer100Units(offer: Offer): number | null {
  const units = parseOfferUnits(offer.label);
  const price = extractNumericPrice(offer.price);
  if (units === null || price === null) return null;
  return (price / units) * 100;
}

/**
 * Index of the best-value pack (lowest price per 100 units) among packs
 * that share the same unit word, or null when fewer than two comparable
 * packs exist. Never compares different currencies/units.
 */
export function getBestValueOfferIndex(
  offers: readonly Offer[],
): number | null {
  const groups = new Map<string, { index: number; per100: number }[]>();
  offers.forEach((offer, index) => {
    const per100 = getOfferPricePer100Units(offer);
    if (per100 === null) return;
    const unitWord = offer.label.replace(/^[\d,.\s]+/, "").trim().toLowerCase();
    const group = groups.get(unitWord) ?? [];
    group.push({ index, per100 });
    groups.set(unitWord, group);
  });

  let best: { index: number; per100: number } | null = null;
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const entry of group) {
      if (best === null || entry.per100 < best.per100) best = entry;
    }
  }
  return best?.index ?? null;
}

export interface HighlightOffer {
  product: Product;
  offer: Offer;
  offerIndex: number;
  discountPercent: number | null;
}

/**
 * Offers strip: real discounted packs first (only when a genuine
 * compare-at price exists), then the cheapest pack of each featured
 * available product. No invented deals.
 */
export function collectHighlightOffers(
  products: readonly Product[],
  limit = 8,
): HighlightOffer[] {
  const discounted: HighlightOffer[] = [];
  const featuredCheapest: HighlightOffer[] = [];

  for (const product of products) {
    if (!isProductAvailable(product)) continue;
    product.offers.forEach((offer, offerIndex) => {
      const discountPercent = getOfferDiscountPercent(offer);
      if (discountPercent !== null) {
        discounted.push({ product, offer, offerIndex, discountPercent });
      }
    });
    if (product.featured && product.offers.length > 0) {
      let cheapestIndex = 0;
      let cheapestPrice = Number.POSITIVE_INFINITY;
      product.offers.forEach((offer, offerIndex) => {
        const price = extractNumericPrice(offer.price);
        if (price !== null && price < cheapestPrice) {
          cheapestPrice = price;
          cheapestIndex = offerIndex;
        }
      });
      const offer = product.offers[cheapestIndex];
      if (offer) {
        featuredCheapest.push({
          product,
          offer,
          offerIndex: cheapestIndex,
          discountPercent: getOfferDiscountPercent(offer),
        });
      }
    }
  }

  discounted.sort(
    (a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0),
  );
  const seen = new Set<string>();
  const result: HighlightOffer[] = [];
  for (const entry of [...discounted, ...featuredCheapest]) {
    const key = `${entry.product.id}:${entry.offer.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
    if (result.length >= limit) break;
  }
  return result;
}

/** Instant search suggestions reusing the smart alias search. */
export function getSearchSuggestions(
  products: readonly Product[],
  query: string,
  limit = 5,
): Product[] {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];
  return products
    .filter((product) => productMatchesSearch(product, trimmed))
    .slice(0, limit);
}
