import { useCallback, useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  prompt: () => Promise<void>;
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export const PWA_DISMISS_STORAGE_KEY = "akatsuki-pwa-install-dismissed-at";
export const PWA_DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

export function isStandaloneDisplay(
  displayModeStandalone: boolean,
  navigatorStandalone: boolean,
): boolean {
  return displayModeStandalone || navigatorStandalone;
}

export function isIosDevice(
  userAgent: string,
  platform: string,
  maxTouchPoints: number,
): boolean {
  if (/iphone|ipad|ipod/i.test(userAgent)) {
    return true;
  }
  // iPadOS 13+ reports as MacIntel but has a touch screen.
  return platform === "MacIntel" && maxTouchPoints > 1;
}

export interface BraveNavigatorLike {
  brave?: {
    isBrave?: () => Promise<boolean>;
  };
}

/**
 * Brave exposes navigator.brave.isBrave(). Its PWA install prompt can hang
 * on "downloading" without ever installing, so Brave users get guided to
 * Chrome instead. Failure-safe: any error means "not Brave".
 */
export async function isBraveBrowser(
  nav: BraveNavigatorLike | undefined,
): Promise<boolean> {
  try {
    if (!nav?.brave || typeof nav.brave.isBrave !== "function") {
      return false;
    }
    return await nav.brave.isBrave();
  } catch {
    return false;
  }
}

function detectBrave(): Promise<boolean> {
  if (typeof navigator === "undefined") {
    return Promise.resolve(false);
  }
  return isBraveBrowser(navigator as Navigator & BraveNavigatorLike);
}

export function isDismissalActive(
  storedValue: string | null,
  now: number,
  cooldownMs: number = PWA_DISMISS_COOLDOWN_MS,
): boolean {
  if (storedValue === null) {
    return false;
  }
  const dismissedAt = Number.parseInt(storedValue, 10);
  if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) {
    return false;
  }
  return now - dismissedAt < cooldownMs;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const navigatorStandalone =
    "standalone" in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return isStandaloneDisplay(displayModeStandalone, navigatorStandalone);
}

function detectIos(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return isIosDevice(
    navigator.userAgent,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- needed to spot iPadOS desktop UA
    navigator.platform,
    navigator.maxTouchPoints,
  );
}

function readDismissal(): boolean {
  try {
    return isDismissalActive(
      window.localStorage.getItem(PWA_DISMISS_STORAGE_KEY),
      Date.now(),
    );
  } catch {
    return false;
  }
}

export interface PwaInstallState {
  /** True when running as an installed app (standalone display). */
  isInstalled: boolean;
  isIos: boolean;
  /** Brave browser: native install prompt hangs, guide user to Chrome. */
  isBrave: boolean;
  /** Native install prompt is available (Chrome/Android). */
  canPromptInstall: boolean;
  /** Banner may show: not installed and not within dismissal cooldown. */
  showBanner: boolean;
  instructionsOpen: boolean;
  /** Trigger native prompt when available, otherwise open instructions. */
  requestInstall: () => Promise<void>;
  dismissBanner: () => void;
  closeInstructions: () => void;
}

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandalone);
  const [isIos] = useState<boolean>(detectIos);
  const [isBrave, setIsBrave] = useState<boolean>(false);
  const [bannerDismissed, setBannerDismissed] =
    useState<boolean>(readDismissal);
  const [instructionsOpen, setInstructionsOpen] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    void detectBrave().then((brave) => {
      if (!cancelled && brave) {
        setIsBrave(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event): void => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = (): void => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setInstructionsOpen(false);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const requestInstall = useCallback(async (): Promise<void> => {
    // Re-check at tap time in case detection had not finished yet. In Brave
    // the native prompt hangs on "downloading", so never trigger it there.
    const brave = isBrave || (await detectBrave());
    if (brave) {
      setIsBrave(true);
      setInstructionsOpen(true);
      return;
    }
    if (deferredPrompt !== null) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setIsInstalled(true);
        }
      } catch {
        setInstructionsOpen(true);
      } finally {
        // A captured prompt can only be used once.
        setDeferredPrompt(null);
      }
      return;
    }
    setInstructionsOpen(true);
  }, [deferredPrompt, isBrave]);

  const dismissBanner = useCallback((): void => {
    setBannerDismissed(true);
    try {
      window.localStorage.setItem(
        PWA_DISMISS_STORAGE_KEY,
        String(Date.now()),
      );
    } catch {
      // Storage unavailable (private mode): session dismissal still applies.
    }
  }, []);

  const closeInstructions = useCallback((): void => {
    setInstructionsOpen(false);
  }, []);

  return {
    isInstalled,
    isIos,
    isBrave,
    canPromptInstall: deferredPrompt !== null && !isBrave,
    showBanner: !isInstalled && !bannerDismissed,
    instructionsOpen,
    requestInstall,
    dismissBanner,
    closeInstructions,
  };
}
