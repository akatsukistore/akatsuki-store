import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import type { Locale } from "@/domain/types";
import {
  isLocale,
  translate,
  type TranslationKey,
  type TranslationParams,
} from "./translations";

export const LOCALE_STORAGE_KEY = "aks_locale";
export const DEFAULT_LOCALE: Locale = "ar";

export type TextDirection = "rtl" | "ltr";

export interface I18nContextValue {
  locale: Locale;
  dir: TextDirection;
  setLocale: (nextLocale: Locale) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getLocaleFromUrl(): Locale | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get("lang")?.trim().toLowerCase();
    return isLocale(langParam) ? langParam : null;
  } catch {
    return null;
  }
}

function getLocaleFromStorage(): Locale | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

function resolveInitialLocale(initialLocale?: Locale): Locale {
  if (initialLocale && isLocale(initialLocale)) {
    return initialLocale;
  }

  return getLocaleFromUrl() ?? getLocaleFromStorage() ?? DEFAULT_LOCALE;
}

export interface I18nProviderProps {
  children: ReactNode;
  initialLocale?: Locale;
}

export function I18nProvider({
  children,
  initialLocale,
}: I18nProviderProps): ReactElement {
  const [locale, setLocaleState] = useState<Locale>(() =>
    resolveInitialLocale(initialLocale),
  );

  const dir: TextDirection = locale === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
      document.documentElement.dir = dir;
    }

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // Ignore storage quota or private-mode restrictions.
      }
    }
  }, [locale, dir]);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams): string =>
      translate(locale, key, params),
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      setLocale,
      t,
    }),
    [locale, dir, setLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (context === null) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
