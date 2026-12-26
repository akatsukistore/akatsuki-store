export const FAVORITES_STORAGE_KEY = "aks_favorites";
export const RECENT_STORAGE_KEY = "aks_recent_products";
export const ORDERS_STORAGE_KEY = "aks_order_history";

export const MAX_RECENT_PRODUCTS = 8;
export const MAX_SAVED_ORDERS = 20;

export interface SavedOrder {
  id: string;
  productId: string;
  productName: string;
  offerId: string;
  offerLabel: string;
  amountLabel: string;
  paymentMethodName: string;
  accountIdentifier: string;
  createdAt: string;
}

function readJson(key: string): unknown {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable in restricted browsing contexts.
  }
}

function parseIdList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      ids.push(item);
    }
  }
  return ids;
}

export function readFavoriteIds(): string[] {
  return parseIdList(readJson(FAVORITES_STORAGE_KEY));
}

export function toggleFavoriteId(
  favorites: readonly string[],
  productId: string,
): string[] {
  const next = favorites.includes(productId)
    ? favorites.filter((id) => id !== productId)
    : [productId, ...favorites];
  writeJson(FAVORITES_STORAGE_KEY, next);
  return next;
}

export function readRecentIds(): string[] {
  return parseIdList(readJson(RECENT_STORAGE_KEY)).slice(
    0,
    MAX_RECENT_PRODUCTS,
  );
}

export function recordRecentId(
  recent: readonly string[],
  productId: string,
): string[] {
  const next = [
    productId,
    ...recent.filter((id) => id !== productId),
  ].slice(0, MAX_RECENT_PRODUCTS);
  writeJson(RECENT_STORAGE_KEY, next);
  return next;
}

function isSavedOrder(value: unknown): value is SavedOrder {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.productId === "string" &&
    typeof record.productName === "string" &&
    typeof record.offerId === "string" &&
    typeof record.offerLabel === "string" &&
    typeof record.amountLabel === "string" &&
    typeof record.paymentMethodName === "string" &&
    typeof record.accountIdentifier === "string" &&
    typeof record.createdAt === "string" &&
    !Number.isNaN(Date.parse(record.createdAt))
  );
}

export function readSavedOrders(): SavedOrder[] {
  const parsed = readJson(ORDERS_STORAGE_KEY);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.filter(isSavedOrder).slice(0, MAX_SAVED_ORDERS);
}

export function addSavedOrder(
  orders: readonly SavedOrder[],
  order: Omit<SavedOrder, "id" | "createdAt">,
  now: Date = new Date(),
): SavedOrder[] {
  const entry: SavedOrder = {
    ...order,
    id: `${now.getTime()}-${order.productId}-${order.offerId}`,
    createdAt: now.toISOString(),
  };
  const next = [entry, ...orders].slice(0, MAX_SAVED_ORDERS);
  writeJson(ORDERS_STORAGE_KEY, next);
  return next;
}

export function removeSavedOrder(
  orders: readonly SavedOrder[],
  orderId: string,
): SavedOrder[] {
  const next = orders.filter((order) => order.id !== orderId);
  writeJson(ORDERS_STORAGE_KEY, next);
  return next;
}

export function clearSavedOrders(): SavedOrder[] {
  writeJson(ORDERS_STORAGE_KEY, []);
  return [];
}

export type ShareOutcome = "shared" | "copied" | "failed";

export async function shareProductLink(
  title: string,
  text: string,
  url: string,
): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "shared";
      }
      // Fall through to clipboard.
    }
  }
  const clipboard: Clipboard | undefined =
    typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  if (clipboard && typeof clipboard.writeText === "function") {
    try {
      await clipboard.writeText(url);
      return "copied";
    } catch {
      return "failed";
    }
  }
  return "failed";
}
