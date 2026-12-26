import type { Locale, StoreAnnouncement } from "@/domain/types";

export const ANNOUNCEMENT_DISMISSED_KEY = "aks_announcement_dismissed";
export const NOTIFICATIONS_OPT_IN_KEY = "aks_notifications_opt_in";
export const CATALOG_SNAPSHOT_KEY = "aks_catalog_snapshot";

export function hashText(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

export function resolveAnnouncementText(
  announcement: StoreAnnouncement | undefined,
  locale: Locale,
): string {
  if (!announcement) {
    return "";
  }
  const localized = announcement[locale].trim();
  if (localized.length > 0) {
    return localized;
  }
  return (
    announcement.ar.trim() ||
    announcement.en.trim() ||
    announcement.fr.trim()
  );
}

function readStorage(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(
  storage: Storage | undefined,
  key: string,
  value: string,
): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Storage may be unavailable in restricted browsing contexts.
  }
}

function sessionStorageSafe(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.sessionStorage;
}

function localStorageSafe(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

export function isAnnouncementDismissed(text: string): boolean {
  if (text.trim().length === 0) {
    return true;
  }
  return (
    readStorage(sessionStorageSafe(), ANNOUNCEMENT_DISMISSED_KEY) ===
    hashText(text)
  );
}

export function dismissAnnouncement(text: string): void {
  writeStorage(
    sessionStorageSafe(),
    ANNOUNCEMENT_DISMISSED_KEY,
    hashText(text),
  );
}

export type NotificationSupport = "supported" | "unsupported";

export function getNotificationSupport(): NotificationSupport {
  return typeof window !== "undefined" && "Notification" in window
    ? "supported"
    : "unsupported";
}

export function readNotificationsOptIn(): boolean {
  return readStorage(localStorageSafe(), NOTIFICATIONS_OPT_IN_KEY) === "1";
}

export function writeNotificationsOptIn(enabled: boolean): void {
  writeStorage(
    localStorageSafe(),
    NOTIFICATIONS_OPT_IN_KEY,
    enabled ? "1" : "0",
  );
}

export function readCatalogSnapshot(): string[] | null {
  const raw = readStorage(localStorageSafe(), CATALOG_SNAPSHOT_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    return parsed.filter(
      (item): item is string => typeof item === "string" && item.length > 0,
    );
  } catch {
    return null;
  }
}

export function writeCatalogSnapshot(productIds: readonly string[]): void {
  writeStorage(
    localStorageSafe(),
    CATALOG_SNAPSHOT_KEY,
    JSON.stringify([...productIds]),
  );
}

export function findNewProductIds(
  previousIds: readonly string[] | null,
  currentIds: readonly string[],
): string[] {
  if (previousIds === null) {
    return [];
  }
  const previous = new Set(previousIds);
  return currentIds.filter((id) => !previous.has(id));
}
