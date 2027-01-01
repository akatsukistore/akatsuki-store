import { extractDigits, isOrderBanned } from "./banCheck";
import {
  DEFAULT_PLAYER_ID_FORMAT,
  type CategoryFilter,
  type DeliveryFilter,
  type DeliveryType,
  type FulfillmentType,
  type Offer,
  type OrderValidationError,
  type OrderValidationErrorCode,
  type PaymentMethod,
  type PlayerIdFormat,
  type Product,
  type ProductSection,
} from "./types";

export const CANONICAL_PRODUCT_SECTIONS: readonly ProductSection[] = [
  "games",
  "live",
  "cards",
];

export function getProductSection(product: Product): ProductSection {
  return product.section ?? "games";
}

export interface ProductSectionGroup {
  section: ProductSection;
  products: Product[];
}

export function groupProductsBySection(
  products: readonly Product[],
): ProductSectionGroup[] {
  return CANONICAL_PRODUCT_SECTIONS.map((section) => ({
    section,
    products: products.filter(
      (product) => getProductSection(product) === section,
    ),
  })).filter((group) => group.products.length > 0);
}

/**
 * Delivery type derived from fulfillmentType: email products are codes
 * sent to the customer's email; id/user products are direct top-ups.
 */
export function getDeliveryType(
  product: Pick<Product, "fulfillmentType"> | FulfillmentType,
): DeliveryType {
  const fulfillmentType =
    typeof product === "string" ? product : product.fulfillmentType;
  return fulfillmentType === "email" ? "email-code" : "direct";
}

export function isCodeProduct(
  product: Pick<Product, "fulfillmentType">,
): boolean {
  return getDeliveryType(product) === "email-code";
}

export function filterProductsByDelivery(
  products: readonly Product[],
  delivery: DeliveryFilter,
): Product[] {
  if (delivery === "all") {
    return [...products];
  }
  return products.filter(
    (product) => getDeliveryType(product) === delivery,
  );
}

export function countProductsBySection(
  products: readonly Product[],
): Record<CategoryFilter, number> {
  const counts: Record<CategoryFilter, number> = {
    all: products.length,
    games: 0,
    live: 0,
    cards: 0,
  };
  for (const product of products) {
    counts[getProductSection(product)] += 1;
  }
  return counts;
}

export function countProductsByDelivery(
  products: readonly Product[],
): Record<DeliveryFilter, number> {
  const counts: Record<DeliveryFilter, number> = {
    all: products.length,
    direct: 0,
    "email-code": 0,
  };
  for (const product of products) {
    counts[getDeliveryType(product)] += 1;
  }
  return counts;
}

/** Products rendered per "show more" step on the catalog home. */
export const CATALOG_PAGE_SIZE = 48;

/**
 * First `visibleCount` products for the catalog grid, round-robin across
 * sections so the "all" view shows games, live apps and cards from the
 * first page instead of one long section. Within a section the incoming
 * (sorted) order is preserved.
 */
export function getVisibleCatalogProducts(
  products: readonly Product[],
  visibleCount: number,
): Product[] {
  if (visibleCount >= products.length) {
    return [...products];
  }
  const groups = groupProductsBySection(products);
  if (groups.length <= 1) {
    return products.slice(0, Math.max(0, visibleCount));
  }
  const visible: Product[] = [];
  const queues = groups.map((group) => [...group.products]);
  while (visible.length < visibleCount) {
    let progressed = false;
    for (const queue of queues) {
      if (visible.length >= visibleCount) break;
      const next = queue.shift();
      if (next) {
        visible.push(next);
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  return visible;
}

const SAFE_DATA_IMAGE_PATTERN =
  /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Practical email check for code delivery: one @, a dotted domain with a
 * real TLD, no spaces or leading/trailing/consecutive dots in the local
 * part. Deliberately stricter than "contains @ and a dot" so typos like
 * "name@gmail" or "name@.com" are caught before the code is sent.
 */
export function isValidEmail(rawValue: string): boolean {
  const value = rawValue.trim();
  if (value.length === 0 || value.length > 254 || /\s/.test(value)) {
    return false;
  }
  const parts = value.split("@");
  if (parts.length !== 2) {
    return false;
  }
  const [local, domain] = parts as [string, string];
  if (
    local.length === 0 ||
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..")
  ) {
    return false;
  }
  const labels = domain.split(".");
  if (labels.length < 2) {
    return false;
  }
  return labels.every(
    (label, index) =>
      /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label) &&
      (index < labels.length - 1 || /^[A-Za-z]{2,}$/.test(label)),
  );
}

const MIN_PHONE_DIGITS = 9;

export interface OrderValidationInput {
  product: Product | null;
  offer: Offer | null;
  accountIdentifier: string;
  /**
   * Delivery email for code-by-email products. When omitted, the
   * accountIdentifier is treated as the email (legacy callers).
   */
  customerEmail?: string | undefined;
  server?: string | undefined;
  customerPhone: string;
  paymentMethod: PaymentMethod | null;
  receiptFileName: string;
  bannedIdentifiers: readonly string[];
}

export function filterProductsByCategory(
  products: readonly Product[],
  category: CategoryFilter,
): Product[] {
  if (category === "all") {
    return [...products];
  }

  return products.filter(
    (product) => getProductSection(product) === category,
  );
}

export function getAvailableCategories(): CategoryFilter[] {
  return ["all", ...CANONICAL_PRODUCT_SECTIONS];
}

export function sanitizeAssetUrl(url: string, fallback = ""): string {
  const trimmed = url.trim();
  if (trimmed.length === 0) {
    return fallback;
  }

  if (trimmed.startsWith("/assets/")) {
    if (trimmed.includes("..") || /[\s\\]/.test(trimmed)) {
      return fallback;
    }
    return trimmed;
  }

  if (SAFE_DATA_IMAGE_PATTERN.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" && parsed.hostname.length > 0) {
        return parsed.toString();
      }
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export function extractNumericPrice(priceLabel: string): number | null {
  const match = /\d[\d,.\s]*/.exec(priceLabel);
  if (!match) {
    return null;
  }

  const rawToken = match[0].trim();
  const compact = rawToken.replace(/\s+/g, "");
  const normalized = compact.replace(/,/g, "");

  const numericValue = Number(normalized);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return null;
  }

  return numericValue;
}

export function getLowestPriceLabel(offers: readonly Offer[]): string | null {
  const firstOffer = offers[0];
  if (!firstOffer) {
    return null;
  }

  let lowestPrice = Number.POSITIVE_INFINITY;
  let lowestLabel: string | null = null;

  for (const offer of offers) {
    const parsed = extractNumericPrice(offer.price);
    if (parsed !== null && parsed < lowestPrice) {
      lowestPrice = parsed;
      lowestLabel = offer.price;
    }
  }

  return lowestLabel ?? firstOffer.price;
}

export function getOfferDiscountPercent(offer: Offer): number | null {
  if (!offer.compareAtPrice) {
    return null;
  }
  const price = extractNumericPrice(offer.price);
  const compareAt = extractNumericPrice(offer.compareAtPrice);
  if (price === null || compareAt === null || compareAt <= price || price <= 0) {
    return null;
  }
  const percent = Math.round((1 - price / compareAt) * 100);
  return percent > 0 ? percent : null;
}

export function getBestDiscountPercent(
  offers: readonly Offer[],
): number | null {
  let best: number | null = null;
  for (const offer of offers) {
    const percent = getOfferDiscountPercent(offer);
    if (percent !== null && (best === null || percent > best)) {
      best = percent;
    }
  }
  return best;
}

export function validateOrderSubmission(
  input: OrderValidationInput,
): OrderValidationError[] {
  const errors: OrderValidationError[] = [];
  const trimmedAccount = input.accountIdentifier.trim();
  const trimmedPhone = input.customerPhone.trim();
  const trimmedReceipt = input.receiptFileName.trim();

  if (input.product === null) {
    errors.push({ field: "product", code: "productRequired" });
  }

  if (input.offer === null) {
    errors.push({ field: "offer", code: "offerRequired" });
  }

  const isEmailProduct =
    input.product !== null && isCodeProduct(input.product);
  const trimmedEmail = (input.customerEmail ?? trimmedAccount).trim();

  if (isEmailProduct) {
    // Code products never require a player ID: the delivery email is
    // the only account detail.
    if (trimmedEmail.length === 0) {
      errors.push({ field: "customerEmail", code: "emailRequired" });
    } else if (!isValidEmail(trimmedEmail)) {
      errors.push({ field: "customerEmail", code: "invalidEmail" });
    }
  } else if (trimmedAccount.length === 0) {
    errors.push({ field: "accountIdentifier", code: "accountRequired" });
  } else if (input.product?.fulfillmentType === "id") {
    const result = validatePlayerId(
      trimmedAccount,
      resolvePlayerIdFormat(input.product),
    );
    if (!result.valid && result.code !== null) {
      errors.push({
        field: "accountIdentifier",
        code: result.code,
        params: result.params,
      });
    }
  }

  const needsServer =
    input.product !== null &&
    ((input.product.serverOptions?.length ?? 0) > 0 ||
      input.product.serverInput === "typed");
  if (needsServer && (input.server ?? "").trim().length === 0) {
    errors.push({ field: "server", code: "serverRequired" });
  } else if (
    needsServer &&
    (input.product?.serverOptions?.length ?? 0) > 0 &&
    !input.product?.serverOptions?.some(
      (option) => option.value === (input.server ?? "").trim(),
    )
  ) {
    errors.push({ field: "server", code: "serverRequired" });
  }

  if (trimmedPhone.length === 0) {
    errors.push({ field: "customerPhone", code: "phoneRequired" });
  } else if (extractDigits(trimmedPhone).length < MIN_PHONE_DIGITS) {
    errors.push({ field: "customerPhone", code: "phoneInvalid" });
  }

  if (input.paymentMethod === null) {
    errors.push({ field: "paymentMethod", code: "paymentMethodRequired" });
  }

  if (trimmedReceipt.length === 0) {
    errors.push({ field: "receipt", code: "receiptRequired" });
  }

  if (
    isOrderBanned(
      isEmailProduct ? trimmedEmail : trimmedAccount,
      trimmedPhone,
      input.bannedIdentifiers,
    )
  ) {
    errors.push({ field: "banned", code: "identifierBanned" });
  }

  return errors;
}

export function isProductAvailable(product: Product): boolean {
  return product.available !== false;
}

export type ProductSort = "featured" | "priceAsc" | "priceDesc";

export function getCheapestOfferPrice(product: Product): number | null {
  let cheapest: number | null = null;
  for (const offer of product.offers) {
    const parsed = extractNumericPrice(offer.price);
    if (parsed !== null && (cheapest === null || parsed < cheapest)) {
      cheapest = parsed;
    }
  }
  return cheapest;
}

export function sortProducts(
  products: readonly Product[],
  sort: ProductSort,
): Product[] {
  const indexed = products.map((product, index) => ({ product, index }));
  indexed.sort((a, b) => {
    if (sort === "featured") {
      const featuredDelta =
        Number(b.product.featured ?? false) -
        Number(a.product.featured ?? false);
      return featuredDelta !== 0 ? featuredDelta : a.index - b.index;
    }
    const priceA = getCheapestOfferPrice(a.product);
    const priceB = getCheapestOfferPrice(b.product);
    if (priceA === null && priceB === null) return a.index - b.index;
    if (priceA === null) return 1;
    if (priceB === null) return -1;
    const delta = sort === "priceAsc" ? priceA - priceB : priceB - priceA;
    return delta !== 0 ? delta : a.index - b.index;
  });
  return indexed.map((entry) => entry.product);
}

export function resolvePlayerIdFormat(product: Product): PlayerIdFormat {
  const format = product.idFormat;
  if (!format) return DEFAULT_PLAYER_ID_FORMAT;
  const minLength = Math.max(1, Math.floor(format.minLength) || 1);
  const maxLength = Math.max(minLength, Math.floor(format.maxLength) || minLength);
  return { type: format.type, minLength, maxLength };
}

export interface PlayerIdValidationResult {
  valid: boolean;
  code: OrderValidationErrorCode | null;
  params?: Readonly<Record<string, string | number>> | undefined;
}

export function validatePlayerId(
  rawValue: string,
  format: PlayerIdFormat,
): PlayerIdValidationResult {
  const value = rawValue.trim();
  if (value.length === 0) {
    return { valid: false, code: "accountRequired" };
  }
  if (value.length < format.minLength) {
    return {
      valid: false,
      code: "idTooShort",
      params: { min: format.minLength },
    };
  }
  if (value.length > format.maxLength) {
    return {
      valid: false,
      code: "idTooLong",
      params: { max: format.maxLength },
    };
  }
  if (format.type === "numeric" && !/^\d+$/.test(value)) {
    return { valid: false, code: "idInvalidChars" };
  }
  if (format.type === "alphanumeric" && !/^[A-Za-z0-9]+$/.test(value)) {
    return { valid: false, code: "idInvalidChars" };
  }
  if (format.type === "free" && /\s/.test(value)) {
    return { valid: false, code: "idInvalidChars" };
  }
  return { valid: true, code: null };
}
