import { extractDigits, isOrderBanned } from "./banCheck";
import type {
  CategoryFilter,
  FulfillmentType,
  Offer,
  OrderValidationError,
  PaymentMethod,
  Product,
} from "./types";

const CANONICAL_FULFILLMENT_TYPES: readonly FulfillmentType[] = [
  "id",
  "user",
  "email",
];

const SAFE_DATA_IMAGE_PATTERN =
  /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIN_PHONE_DIGITS = 9;

export interface OrderValidationInput {
  product: Product | null;
  offer: Offer | null;
  accountIdentifier: string;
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

  return products.filter((product) => product.fulfillmentType === category);
}

export function getAvailableCategories(
  products: readonly Product[],
): CategoryFilter[] {
  const presentTypes = new Set<FulfillmentType>(
    products.map((product) => product.fulfillmentType),
  );

  const categories: CategoryFilter[] = ["all"];
  for (const fulfillmentType of CANONICAL_FULFILLMENT_TYPES) {
    if (presentTypes.has(fulfillmentType)) {
      categories.push(fulfillmentType);
    }
  }

  return categories;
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

  if (trimmedAccount.length === 0) {
    errors.push({ field: "accountIdentifier", code: "accountRequired" });
  } else if (
    input.product?.fulfillmentType === "email" &&
    !EMAIL_PATTERN.test(trimmedAccount)
  ) {
    errors.push({ field: "accountIdentifier", code: "invalidEmail" });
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
    isOrderBanned(trimmedAccount, trimmedPhone, input.bannedIdentifiers)
  ) {
    errors.push({ field: "banned", code: "identifierBanned" });
  }

  return errors;
}
