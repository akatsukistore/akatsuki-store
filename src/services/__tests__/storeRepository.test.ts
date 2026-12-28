import { afterEach, describe, expect, it, vi } from "vitest";
import type { StoreData } from "@/domain/types";
import {
  clearLocalDraft,
  DRAFT_STORAGE_KEY,
  fetchStoreData,
  hasLocalDraft,
  parseImportedStoreJson,
  saveLocalDraft,
  serializeStoreData,
} from "../storeRepository";

const validStoreData: StoreData = {
  schemaVersion: 1,
  name: "akatsuki-Store",
  whatsapp: "0658613828",
  logoUrl: "/assets/logo.jpg",
  backdropUrl: "/assets/akatsuki-cloud-bg.jpg",
  usdRateDzd: 271.99,
  products: [
    {
      id: "free-fire",
      name: "Free Fire",
      publisher: "Garena",
      fulfillmentType: "id",
      section: "games",
      featured: false,
      available: true,
      aliases: [],
      imageUrl: "/assets/free-fire.jpg",
      offers: [{ id: "ff-110", label: "110 Diamonds", price: "290 DA" }],
    },
  ],
  paymentMethods: [
    {
      id: "baridimob",
      name: "BaridiMob",
      accountLabel: "BaridiMob RIP",
      value: "00799999002298148844",
      currency: "DZD",
    },
  ],
  bannedIdentifiers: [],
};

describe("storeRepository", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("fetches and validates live store data with cache no-store", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validStoreData), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const loaded = await fetchStoreData();

    expect(loaded).toEqual({ data: validStoreData, isDraft: false });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/store-data.json",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("prefers valid local draft when present and allows ignoring draft", async () => {
    const draftData: StoreData = {
      ...validStoreData,
      name: "akatsuki-Store Draft",
    };
    saveLocalDraft(draftData);
    expect(hasLocalDraft()).toBe(true);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validStoreData), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const fromDraft = await fetchStoreData();
    expect(fromDraft).toEqual({ data: draftData, isDraft: true });
    expect(fetchSpy).not.toHaveBeenCalled();

    const fromLive = await fetchStoreData({ ignoreDraft: true });
    expect(fromLive).toEqual({ data: validStoreData, isDraft: false });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    clearLocalDraft();
    expect(hasLocalDraft()).toBe(false);
  });

  it("clears corrupted local draft and falls back to live store data", async () => {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, "{broken-json");

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validStoreData), { status: 200 }),
    );

    const loaded = await fetchStoreData();
    expect(loaded.isDraft).toBe(false);
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("serializes and parses imported store JSON safely", () => {
    const serialized = serializeStoreData(validStoreData);
    const imported = parseImportedStoreJson(serialized);

    expect(imported.success).toBe(true);
    if (imported.success) {
      expect(imported.data).toEqual(validStoreData);
    }

    const malformed = parseImportedStoreJson("{bad");
    expect(malformed.success).toBe(false);

    const empty = parseImportedStoreJson("   ");
    expect(empty.success).toBe(false);
  });
});
