import { beforeEach, describe, expect, it } from "vitest";
import type { StoreData } from "@/domain/types";
import {
  BACKUP_LAST_EXPORT_STORAGE_KEY,
  backupFileName,
  parseBackup,
  readLastBackupExport,
  recordLastBackupExport,
  serializeBackup,
} from "../backup";

const STORE_DATA: StoreData = {
  schemaVersion: 1,
  name: "akatsuki-Store",
  whatsapp: "0658613828",
  logoUrl: "/assets/logo.jpg",
  backdropUrl: "/assets/akatsuki-cloud-bg.jpg",
  products: [
    {
      id: "free-fire",
      name: "Free Fire",
      publisher: "Garena",
      fulfillmentType: "id",
      aliases: ["فري فاير", "ff"],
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
    },
  ],
  bannedIdentifiers: [],
};

beforeEach(() => {
  window.localStorage.clear();
});

describe("backup helpers", () => {
  it("serializes and parses a valid backup round-trip", () => {
    const text = serializeBackup(STORE_DATA);
    const parsed = parseBackup(text);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("akatsuki-Store");
      expect(parsed.data.products).toHaveLength(1);
      expect(parsed.data.products[0]?.aliases).toEqual(["فري فاير", "ff"]);
      expect(parsed.data.paymentMethods).toHaveLength(1);
    }
  });

  it("rejects malformed, empty and schema-invalid backups", () => {
    expect(parseBackup("{bad json").success).toBe(false);
    expect(parseBackup("   ").success).toBe(false);
    const invalid = parseBackup(
      JSON.stringify({ schemaVersion: 1, name: "" }),
    );
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.issues.length).toBeGreaterThan(0);
    }
  });

  it("defaults aliases to an empty list for legacy backups", () => {
    const legacy = JSON.parse(serializeBackup(STORE_DATA)) as {
      products: Array<Record<string, unknown>>;
    };
    delete legacy.products[0]?.aliases;
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.products[0]?.aliases).toEqual([]);
    }
  });

  it("builds a dated backup file name", () => {
    expect(backupFileName(new Date(2026, 11, 26))).toBe(
      "akatsuki-store-backup-2026-12-26.json",
    );
    expect(backupFileName(new Date(2027, 0, 5))).toBe(
      "akatsuki-store-backup-2027-01-05.json",
    );
  });

  it("records and reads the last export date", () => {
    expect(readLastBackupExport()).toBeNull();
    const when = new Date("2026-12-26T20:00:00.000Z");
    expect(recordLastBackupExport(when)).toBe(when.toISOString());
    expect(readLastBackupExport()).toBe(when.toISOString());
    expect(
      window.localStorage.getItem(BACKUP_LAST_EXPORT_STORAGE_KEY),
    ).toBe(when.toISOString());

    window.localStorage.setItem(BACKUP_LAST_EXPORT_STORAGE_KEY, "not-a-date");
    expect(readLastBackupExport()).toBeNull();
  });
});
