import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

function hasUsableStorage(candidate: unknown): boolean {
  if (typeof candidate !== "object" || candidate === null) {
    return false;
  }

  return (
    "getItem" in candidate &&
    typeof candidate.getItem === "function" &&
    "setItem" in candidate &&
    typeof candidate.setItem === "function" &&
    "removeItem" in candidate &&
    typeof candidate.removeItem === "function" &&
    "clear" in candidate &&
    typeof candidate.clear === "function"
  );
}

function ensureLocalStorage(): void {
  if (typeof window === "undefined") {
    return;
  }

  let existing: unknown;
  try {
    existing = window.localStorage;
  } catch {
    existing = undefined;
  }

  if (!hasUsableStorage(existing)) {
    const memoryStorage = new MemoryStorage();
    Object.defineProperty(window, "localStorage", {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "localStorage", {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
  }
}

ensureLocalStorage();
