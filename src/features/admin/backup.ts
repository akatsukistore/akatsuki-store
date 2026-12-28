import type { ParseStoreDataResult } from "@/domain/schema";
import type { StoreData } from "@/domain/types";
import {
  parseImportedStoreJson,
  serializeStoreData,
} from "@/services/storeRepository";

export const BACKUP_LAST_EXPORT_STORAGE_KEY = "aks_backup_last_export";

/** Serializes the full store data as a validated, pretty-printed backup. */
export function serializeBackup(data: StoreData): string {
  return serializeStoreData(data);
}

/**
 * Parses and validates a backup file's text. On failure the caller must
 * keep the current draft untouched.
 */
export function parseBackup(text: string): ParseStoreDataResult {
  return parseImportedStoreJson(text);
}

export function backupFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `akatsuki-store-backup-${year}-${month}-${day}.json`;
}

type BackupStorage = Pick<Storage, "getItem" | "setItem">;

function defaultBackupStorage(): BackupStorage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

export function readLastBackupExport(
  storage: BackupStorage | undefined = defaultBackupStorage(),
): string | null {
  try {
    const raw = storage?.getItem(BACKUP_LAST_EXPORT_STORAGE_KEY);
    if (!raw || Number.isNaN(Date.parse(raw))) {
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function recordLastBackupExport(
  date: Date = new Date(),
  storage: BackupStorage | undefined = defaultBackupStorage(),
): string {
  const iso = date.toISOString();
  try {
    storage?.setItem(BACKUP_LAST_EXPORT_STORAGE_KEY, iso);
  } catch {
    // Storage may be unavailable in restricted browsing contexts.
  }
  return iso;
}
