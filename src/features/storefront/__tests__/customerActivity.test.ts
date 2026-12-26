import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FAVORITES_STORAGE_KEY,
  MAX_RECENT_PRODUCTS,
  MAX_SAVED_ORDERS,
  ORDERS_STORAGE_KEY,
  addSavedOrder,
  clearSavedOrders,
  readFavoriteIds,
  readRecentIds,
  readSavedOrders,
  recordRecentId,
  removeSavedOrder,
  shareProductLink,
  toggleFavoriteId,
  type SavedOrder,
} from "../customerActivity";

const ORDER_INPUT = {
  productId: "free-fire",
  productName: "Free Fire",
  offerId: "ff-110",
  offerLabel: "110 Diamonds",
  amountLabel: "290 DA",
  paymentMethodName: "BaridiMob",
  accountIdentifier: "123456",
};

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("favorites", () => {
  it("toggles and persists favorite ids", () => {
    const added = toggleFavoriteId([], "free-fire");
    expect(added).toEqual(["free-fire"]);
    expect(readFavoriteIds()).toEqual(["free-fire"]);

    const removed = toggleFavoriteId(added, "free-fire");
    expect(removed).toEqual([]);
    expect(readFavoriteIds()).toEqual([]);
  });

  it("ignores corrupted storage", () => {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, "{bad json");
    expect(readFavoriteIds()).toEqual([]);
    window.localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(["a", "a", 3, ""]),
    );
    expect(readFavoriteIds()).toEqual(["a"]);
  });
});

describe("recently viewed", () => {
  it("keeps most recent first, deduped and capped", () => {
    let recent: string[] = [];
    for (let index = 0; index < MAX_RECENT_PRODUCTS + 3; index += 1) {
      recent = recordRecentId(recent, `product-${index}`);
    }
    expect(recent).toHaveLength(MAX_RECENT_PRODUCTS);
    expect(recent[0]).toBe(`product-${MAX_RECENT_PRODUCTS + 2}`);

    recent = recordRecentId(recent, recent[2] as string);
    expect(new Set(recent).size).toBe(recent.length);
    expect(readRecentIds()).toEqual(recent);
  });
});

describe("saved orders", () => {
  it("adds, persists, removes and clears orders", () => {
    const now = new Date("2026-12-26T18:00:00.000Z");
    const orders = addSavedOrder([], ORDER_INPUT, now);
    expect(orders).toHaveLength(1);
    expect(orders[0]?.createdAt).toBe(now.toISOString());
    expect(readSavedOrders()).toEqual(orders);

    const afterRemove = removeSavedOrder(orders, orders[0]?.id as string);
    expect(afterRemove).toEqual([]);
    expect(readSavedOrders()).toEqual([]);

    addSavedOrder([], ORDER_INPUT, now);
    expect(clearSavedOrders()).toEqual([]);
    expect(readSavedOrders()).toEqual([]);
  });

  it("caps history and drops invalid entries", () => {
    let orders: SavedOrder[] = [];
    for (let index = 0; index < MAX_SAVED_ORDERS + 5; index += 1) {
      orders = addSavedOrder(
        orders,
        ORDER_INPUT,
        new Date(2026, 11, 26, 18, index),
      );
    }
    expect(orders).toHaveLength(MAX_SAVED_ORDERS);

    window.localStorage.setItem(
      ORDERS_STORAGE_KEY,
      JSON.stringify([{ id: "x" }, orders[0]]),
    );
    expect(readSavedOrders()).toEqual([orders[0]]);
  });
});

describe("shareProductLink", () => {
  it("uses the Web Share API when available", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, "share", {
      value: share,
      configurable: true,
    });
    await expect(
      shareProductLink("Free Fire", "text", "https://example.com/game/ff"),
    ).resolves.toBe("shared");
    expect(share).toHaveBeenCalledOnce();
  });

  it("falls back to copying the link", async () => {
    Object.defineProperty(window.navigator, "share", {
      value: undefined,
      configurable: true,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    await expect(
      shareProductLink("Free Fire", "text", "https://example.com/game/ff"),
    ).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://example.com/game/ff");
  });
});
