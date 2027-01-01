import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CUSTOMER_DETAILS_STORAGE_KEY,
  FAVORITES_STORAGE_KEY,
  MAX_RECENT_PRODUCTS,
  MAX_SAVED_ORDERS,
  ORDERS_STORAGE_KEY,
  addSavedOrder,
  clearSavedCustomerDetails,
  clearSavedOrders,
  hasSavedCustomerDetails,
  mergeSavedCustomerDetails,
  parseSavedCustomerDetails,
  readSavedCustomerDetails,
  saveCustomerDetails,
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

  it("persists the delivery email for code-by-email orders", () => {
    const now = new Date("2026-12-26T18:00:00.000Z");
    const orders = addSavedOrder(
      [],
      {
        ...ORDER_INPUT,
        productId: "psn-card",
        productName: "PSN Gift Card",
        accountIdentifier: "buyer@example.dz",
        customerEmail: "buyer@example.dz",
        fulfillmentType: "email",
      },
      now,
    );
    expect(readSavedOrders()).toEqual(orders);
    expect(readSavedOrders()[0]?.customerEmail).toBe("buyer@example.dz");
    expect(readSavedOrders()[0]?.fulfillmentType).toBe("email");

    // Entries with a malformed email/fulfillment field are dropped.
    window.localStorage.setItem(
      ORDERS_STORAGE_KEY,
      JSON.stringify([
        { ...orders[0], id: "bad-email", customerEmail: 42 },
        { ...orders[0], id: "bad-type", fulfillmentType: "pigeon" },
        orders[0],
      ]),
    );
    expect(readSavedOrders()).toEqual([orders[0]]);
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

describe("saved customer details", () => {
  it("parses only valid player ids and payment method", () => {
    expect(
      parseSavedCustomerDetails({
        playerIds: { "free-fire": " 123456 ", pubg: "", bad: 42 },
        paymentMethodId: " binance ",
        receipt: "should-be-dropped",
      }),
    ).toEqual({
      playerIds: { "free-fire": "123456" },
      paymentMethodId: "binance",
    });
    expect(parseSavedCustomerDetails(null)).toEqual({ playerIds: {} });
    expect(parseSavedCustomerDetails("nope")).toEqual({ playerIds: {} });
    expect(parseSavedCustomerDetails({ playerIds: ["x"] })).toEqual({
      playerIds: {},
    });
  });

  it("merges patches per product without losing other products", () => {
    const first = mergeSavedCustomerDetails(
      { playerIds: {} },
      { productId: "free-fire", playerId: "111", paymentMethodId: "binance" },
    );
    const second = mergeSavedCustomerDetails(first, {
      productId: "pubg-mobile",
      playerId: "222",
    });
    expect(second).toEqual({
      playerIds: { "free-fire": "111", "pubg-mobile": "222" },
      paymentMethodId: "binance",
    });

    const clearedOne = mergeSavedCustomerDetails(second, {
      productId: "free-fire",
      playerId: "",
      paymentMethodId: "",
    });
    expect(clearedOne).toEqual({ playerIds: { "pubg-mobile": "222" } });
    expect(hasSavedCustomerDetails(clearedOne)).toBe(true);
    expect(hasSavedCustomerDetails({ playerIds: {} })).toBe(false);
  });

  it("saves, reads and clears details in localStorage", () => {
    saveCustomerDetails({
      productId: "free-fire",
      playerId: "123456",
      paymentMethodId: "baridimob",
    });
    expect(readSavedCustomerDetails()).toEqual({
      playerIds: { "free-fire": "123456" },
      paymentMethodId: "baridimob",
    });
    expect(
      window.localStorage.getItem(CUSTOMER_DETAILS_STORAGE_KEY),
    ).not.toContain("receipt");

    expect(clearSavedCustomerDetails()).toEqual({ playerIds: {} });
    expect(readSavedCustomerDetails()).toEqual({ playerIds: {} });
    expect(
      window.localStorage.getItem(CUSTOMER_DETAILS_STORAGE_KEY),
    ).toBeNull();
  });

  it("ignores corrupted storage", () => {
    window.localStorage.setItem(CUSTOMER_DETAILS_STORAGE_KEY, "{bad");
    expect(readSavedCustomerDetails()).toEqual({ playerIds: {} });
  });
});
