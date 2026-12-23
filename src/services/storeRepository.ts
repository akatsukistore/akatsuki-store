import { parseStoreData, type ParseStoreDataResult } from "@/domain/schema";
import type { StoreData } from "@/domain/types";

export const DRAFT_STORAGE_KEY = "aks_draft_store_data";
export const STORE_DATA_URL = "/store-data.json";

export interface LoadedStoreData {
  data: StoreData;
  isDraft: boolean;
}

export interface FetchStoreDataOptions {
  ignoreDraft?: boolean;
}

function readLocalDraft(): StoreData | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!rawDraft) {
      return null;
    }

    const parsedJson: unknown = JSON.parse(rawDraft);
    const validated = parseStoreData(parsedJson);
    if (!validated.success) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      return null;
    }

    return validated.data;
  } catch {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage access failures.
    }
    return null;
  }
}

export function hasLocalDraft(): boolean {
  return readLocalDraft() !== null;
}

export function saveLocalDraft(data: StoreData): StoreData {
  const validated = parseStoreData(data);
  if (!validated.success) {
    throw new Error(`Invalid store data draft: ${validated.error}`);
  }

  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      serializeStoreData(validated.data),
    );
  }

  return validated.data;
}

export function clearLocalDraft(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access failures.
  }
}

export function serializeStoreData(data: StoreData): string {
  const validated = parseStoreData(data);
  if (!validated.success) {
    throw new Error(`Cannot serialize invalid store data: ${validated.error}`);
  }

  return `${JSON.stringify(validated.data, null, 2)}\n`;
}

export function parseImportedStoreJson(text: string): ParseStoreDataResult {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {
      success: false,
      error: "JSON input is empty",
      issues: ["JSON input is empty"],
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Malformed JSON syntax";
    return {
      success: false,
      error: `Invalid JSON: ${message}`,
      issues: [`Invalid JSON: ${message}`],
    };
  }

  return parseStoreData(parsedJson);
}

export async function fetchStoreData(
  options?: FetchStoreDataOptions,
): Promise<LoadedStoreData> {
  if (options?.ignoreDraft !== true) {
    const draft = readLocalDraft();
    if (draft !== null) {
      return {
        data: draft,
        isDraft: true,
      };
    }
  }

  const response = await fetch(STORE_DATA_URL, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch store data (HTTP ${response.status} ${response.statusText})`,
    );
  }

  const payload: unknown = await response.json();
  const validated = parseStoreData(payload);
  if (!validated.success) {
    throw new Error(`Store data validation failed: ${validated.error}`);
  }

  return {
    data: validated.data,
    isDraft: false,
  };
}
