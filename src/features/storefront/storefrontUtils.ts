export const CHECKOUT_DRAFT_STORAGE_KEY = "aks_checkout_draft";

export interface CheckoutDraft {
  productId: string;
  offerIndex: number;
  accountIdentifier: string;
  customerPhone: string;
  paymentMethodId: string;
}

const LATIN_LEADING_PATTERN = /^[0-9A-Za-z]/;

export function isLatinLeading(value: string): boolean {
  return LATIN_LEADING_PATTERN.test(value.trim());
}

export function readCheckoutDraft(): Partial<CheckoutDraft> {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return {};
    }

    const record = parsed as Record<string, unknown>;
    const draft: Partial<CheckoutDraft> = {};

    if (typeof record.productId === "string") {
      draft.productId = record.productId;
    }
    if (
      typeof record.offerIndex === "number" &&
      Number.isInteger(record.offerIndex) &&
      record.offerIndex >= 0
    ) {
      draft.offerIndex = record.offerIndex;
    }
    if (typeof record.accountIdentifier === "string") {
      draft.accountIdentifier = record.accountIdentifier;
    }
    if (typeof record.customerPhone === "string") {
      draft.customerPhone = record.customerPhone;
    }
    if (typeof record.paymentMethodId === "string") {
      draft.paymentMethodId = record.paymentMethodId;
    }

    return draft;
  } catch {
    return {};
  }
}

export function patchCheckoutDraft(patch: Partial<CheckoutDraft>): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const existing = readCheckoutDraft();
    const next: CheckoutDraft = {
      productId: patch.productId ?? existing.productId ?? "",
      offerIndex: patch.offerIndex ?? existing.offerIndex ?? 0,
      accountIdentifier:
        patch.accountIdentifier ?? existing.accountIdentifier ?? "",
      customerPhone: patch.customerPhone ?? existing.customerPhone ?? "",
      paymentMethodId: patch.paymentMethodId ?? existing.paymentMethodId ?? "",
    };
    window.sessionStorage.setItem(
      CHECKOUT_DRAFT_STORAGE_KEY,
      JSON.stringify(next),
    );
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
}

export function clearCheckoutDraft(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function getNextRadioIndex(
  key: string,
  currentIndex: number,
  count: number,
  isRtl: boolean,
): number | null {
  if (count <= 0) {
    return null;
  }

  switch (key) {
    case "ArrowRight":
      return isRtl
        ? (currentIndex - 1 + count) % count
        : (currentIndex + 1) % count;
    case "ArrowLeft":
      return isRtl
        ? (currentIndex + 1) % count
        : (currentIndex - 1 + count) % count;
    case "ArrowDown":
      return (currentIndex + 1) % count;
    case "ArrowUp":
      return (currentIndex - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
