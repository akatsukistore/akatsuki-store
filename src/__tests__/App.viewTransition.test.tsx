import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import type { StoreData } from "@/domain/types";

const MOCK_STORE: StoreData = {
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
      imageUrl: "/assets/free-fire.jpg",
      offers: [
        { id: "ff-110", label: "110 Diamonds", price: "290 DA" },
        { id: "ff-231", label: "231 Diamonds", price: "580 DA" },
      ],
    },
    {
      id: "pubg-mobile",
      name: "PUBG Mobile",
      publisher: "Krafton",
      fulfillmentType: "id",
      imageUrl: "/assets/pubg-mobile.jpg",
      offers: [{ id: "pubg-120", label: "120 UC", price: "650 DA" }],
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

function stubMatchMedia(reducedMotion: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe("App native View Transitions choreography", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/?lang=en");
    delete document.documentElement.dataset.navDir;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: "OK",
        json: () => Promise.resolve(MOCK_STORE),
      }),
    );
    vi.stubGlobal("scrollTo", vi.fn());
  });

  afterEach(() => {
    delete (document as Partial<Document>).startViewTransition;
    delete document.documentElement.dataset.navDir;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sets directional data-nav-dir, tags only one active-game-cover before snapshot, and cleans up after finish", async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();

    const capturedNavDirs: (string | undefined)[] = [];
    const oldSnapshotTargetCounts: number[] = [];

    const startViewTransition = vi.fn((callback: () => void) => {
      capturedNavDirs.push(document.documentElement.dataset.navDir);
      const taggedMedia = Array.from(
        document.querySelectorAll<HTMLElement>(".sf-poster-card__media"),
      ).filter((el) => el.style.getPropertyValue("view-transition-name") === "active-game-cover");
      oldSnapshotTargetCounts.push(taggedMedia.length);

      callback();

      return {
        finished: Promise.resolve(),
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        skipTransition: vi.fn(),
        types: new Set<string>(),
      };
    });

    Object.defineProperty(document, "startViewTransition", {
      value: startViewTransition,
      configurable: true,
      writable: true,
    });

    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    // Forward: Home -> Game
    const freeFireCards = screen.getAllByRole("button", {
      name: /Free Fire Garena/i,
    });
    await user.click(freeFireCards[freeFireCards.length - 1] as HTMLElement);
    expect(
      screen.getByRole("heading", { level: 1, name: "Free Fire" }),
    ).toBeInTheDocument();
    expect(capturedNavDirs[0]).toBe("forward");
    expect(oldSnapshotTargetCounts[0]).toBe(1);

    await waitFor(() => {
      expect(document.documentElement.dataset.navDir).toBeUndefined();
    });

    // Forward: Game -> Checkout
    await user.click(
      screen.getByRole("button", { name: /Continue to Checkout/i }),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Checkout" }),
    ).toBeInTheDocument();
    expect(capturedNavDirs[1]).toBe("forward");

    // Back: Checkout -> Game
    await user.click(screen.getByRole("button", { name: /Change Pack/i }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Free Fire" }),
    ).toBeInTheDocument();
    expect(capturedNavDirs[2]).toBe("back");

    // Back: Game -> Home
    await user.click(screen.getByRole("button", { name: /All Games/i }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Choose Your Game" }),
    ).toBeInTheDocument();
    expect(capturedNavDirs[3]).toBe("back");

    await waitFor(() => {
      expect(document.documentElement.dataset.navDir).toBeUndefined();
    });
  }, 20000);

  it("bypasses startViewTransition cleanly under prefers-reduced-motion: reduce", async () => {
    stubMatchMedia(true);
    const user = userEvent.setup();
    const startViewTransition = vi.fn();

    Object.defineProperty(document, "startViewTransition", {
      value: startViewTransition,
      configurable: true,
      writable: true,
    });

    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    const freeFireCards = screen.getAllByRole("button", {
      name: /Free Fire Garena/i,
    });
    await user.click(freeFireCards[freeFireCards.length - 1] as HTMLElement);
    expect(
      screen.getByRole("heading", { level: 1, name: "Free Fire" }),
    ).toBeInTheDocument();
    expect(startViewTransition).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.navDir).toBeUndefined();
  });
});
