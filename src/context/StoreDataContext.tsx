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
import type { StoreData } from "@/domain/types";
import {
  clearLocalDraft,
  fetchStoreData,
  saveLocalDraft,
} from "@/services/storeRepository";

export interface StoreDataContextValue {
  storeData: StoreData | null;
  isDraft: boolean;
  isLoading: boolean;
  error: string | null;
  reload: (ignoreDraft?: boolean) => Promise<void>;
  applyLocalDraft: (nextData: StoreData) => void;
  discardLocalDraft: () => Promise<void>;
}

const StoreDataContext = createContext<StoreDataContextValue | null>(null);

export interface StoreDataProviderProps {
  children: ReactNode;
}

export function StoreDataProvider({
  children,
}: StoreDataProviderProps): ReactElement {
  const [storeData, setStoreData] = useState<StoreData | null>(null);
  const [isDraft, setIsDraft] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (ignoreDraft = false): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const loaded = await fetchStoreData({ ignoreDraft });
      setStoreData(loaded.data);
      setIsDraft(loaded.isDraft);
    } catch (caught: unknown) {
      const message =
        caught instanceof Error ? caught.message : "Failed to load store data";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(false);
  }, [reload]);

  const applyLocalDraft = useCallback((nextData: StoreData): void => {
    const saved = saveLocalDraft(nextData);
    setStoreData(saved);
    setIsDraft(true);
  }, []);

  const discardLocalDraft = useCallback(async (): Promise<void> => {
    clearLocalDraft();
    await reload(true);
  }, [reload]);

  const value = useMemo<StoreDataContextValue>(
    () => ({
      storeData,
      isDraft,
      isLoading,
      error,
      reload,
      applyLocalDraft,
      discardLocalDraft,
    }),
    [storeData, isDraft, isLoading, error, reload, applyLocalDraft, discardLocalDraft],
  );

  return (
    <StoreDataContext.Provider value={value}>
      {children}
    </StoreDataContext.Provider>
  );
}

export function useStoreData(): StoreDataContextValue {
  const ctx = useContext(StoreDataContext);
  if (ctx === null) {
    throw new Error("useStoreData must be used within a StoreDataProvider");
  }
  return ctx;
}
