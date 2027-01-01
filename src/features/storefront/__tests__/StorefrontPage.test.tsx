import { useState, type ReactElement } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StoreDataProvider } from "@/context/StoreDataContext";
import type { Locale, StoreData } from "@/domain/types";
import { I18nProvider, LOCALE_STORAGE_KEY } from "@/i18n/I18nContext";
import { DRAFT_STORAGE_KEY } from "@/services/storeRepository";
import {
  CUSTOMER_DETAILS_STORAGE_KEY,
  FAVORITES_STORAGE_KEY,
  ORDERS_STORAGE_KEY,
} from "../customerActivity";
import { CHECKOUT_DRAFT_STORAGE_KEY } from "../storefrontUtils";
import { StorefrontPage, type StorefrontView } from "../StorefrontPage";

const BASE_STORE_DATA: StoreData = {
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
        { id: "ff-583", label: "583 Diamonds", price: "1,450 DA" },
        { id: "ff-weekly", label: "Weekly Membership", price: "650 DA" },
        { id: "ff-monthly", label: "Monthly Membership", price: "3,100 DA" },
        { id: "ff-booyah", label: "Booyah Pass", price: "600 DA" },
      ],
    },
    {
      id: "pubg-mobile",
      name: "PUBG Mobile",
      publisher: "Krafton",
      fulfillmentType: "id",
      imageUrl: "/assets/pubg-mobile.jpg",
      offers: [
        { id: "pubg-120", label: "120 UC", price: "650 DA" },
        { id: "pubg-325", label: "325 UC", price: "1,350 DA" },
        { id: "pubg-660", label: "660 UC", price: "2,600 DA" },
      ],
    },
    {
      id: "yalla-ludo",
      name: "Yalla Ludo",
      publisher: "Aviva Sun",
      fulfillmentType: "id",
      imageUrl: "/assets/yalla-ludo.jpg",
      offers: [
        { id: "yl-68k", label: "68,500 Gold", price: "1,300 DA" },
        { id: "yl-830d", label: "830 Diamonds", price: "1,000 DA" },
      ],
    },
    {
      id: "sugo",
      name: "Sugo",
      publisher: "Sugo",
      fulfillmentType: "id",
      imageUrl: "/assets/sugo.jpg",
      offers: [
        { id: "sugo-1200", label: "1,200 Coins", price: "900 DA" },
        { id: "sugo-2400", label: "2,400 Coins", price: "1,200 DA" },
      ],
    },
  ],
  paymentMethods: [
    {
      id: "baridimob",
      name: "BaridiMob",
      accountLabel: "BaridiMob RIP",
      value: "00799999002298148844",
    },
    {
      id: "binance",
      name: "Binance ID",
      accountLabel: "Binance Pay ID",
      value: "541429837",
    },
    {
      id: "bybit",
      name: "Bybit ID",
      accountLabel: "Bybit UID",
      value: "396701175",
    },
  ],
  bannedIdentifiers: [],
};

function mockFetchStoreData(data: StoreData): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    statusText: "OK",
    json: () => Promise.resolve(data),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

interface StatefulHarnessProps {
  initialView: StorefrontView;
  onNavigateAdmin: () => void;
}

function StatefulStorefrontHarness({
  initialView,
  onNavigateAdmin,
}: StatefulHarnessProps): ReactElement {
  const [view, setView] = useState<StorefrontView>(initialView);

  return (
    <StorefrontPage
      view={view}
      onNavigateHome={() => {
        setView({ kind: "home" });
      }}
      onSelectGame={(productId) => {
        setView({ kind: "game", productId });
      }}
      onProceedToCheckout={(productId, offerIndex) => {
        setView({ kind: "checkout", productId, offerIndex });
      }}
      onNavigateAdmin={onNavigateAdmin}
      onNavigateInfo={(kind) => {
        setView({ kind });
      }}
    />
  );
}

interface RenderStorefrontOptions {
  data?: StoreData;
  initialLocale?: Locale;
  initialView?: StorefrontView;
  onNavigateAdmin?: () => void;
}

function renderStorefront(options: RenderStorefrontOptions = {}) {
  const {
    data = BASE_STORE_DATA,
    initialLocale = "en",
    initialView = { kind: "home" },
    onNavigateAdmin = vi.fn(),
  } = options;

  mockFetchStoreData(data);

  const view = render(
    <I18nProvider initialLocale={initialLocale}>
      <StoreDataProvider>
        <StatefulStorefrontHarness
          initialView={initialView}
          onNavigateAdmin={onNavigateAdmin}
        />
      </StoreDataProvider>
    </I18nProvider>,
  );

  return { ...view, onNavigateAdmin };
}

describe("StorefrontPage 3-view distilled flow", () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";

    URL.createObjectURL = vi.fn(() => "blob:mock-receipt-preview");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("renders a clean visual catalog on Home with zero forms or payment rails", async () => {
    renderStorefront({ initialLocale: "en" });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Choose Your Game" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Direct game top-ups in Algerian Dinars/i),
    ).toBeInTheDocument();

    // All 4 game poster cards appear with starting prices and offer counts
    expect(screen.getAllByRole("button", { name: /Free Fire Garena/i })[0] as HTMLElement).toHaveTextContent(
      "From 290 DA",
    );
    expect(screen.getAllByRole("button", { name: /Free Fire Garena/i })[0] as HTMLElement).toHaveTextContent(
      "6 offers",
    );
    expect(screen.getByRole("button", { name: /PUBG Mobile Krafton/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Yalla Ludo Aviva Sun/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sugo Sugo/i })).toBeInTheDocument();

    // Zero forms, zero payment numbers, zero 4-step explanation wall on home
    expect(screen.queryByLabelText(/Player ID/i)).not.toBeInTheDocument();
    expect(screen.queryByText("00799999002298148844")).not.toBeInTheDocument();
    expect(screen.queryByText(/How Ordering Works/i)).not.toBeInTheDocument();
  });

  it("navigates Home -> Game Drop Sheet -> Checkout and back with clean state transitions", async () => {
    const user = userEvent.setup();
    renderStorefront({ initialLocale: "en" });

    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    // Click Free Fire card -> View 2 (GameDropView)
    await user.click(screen.getAllByRole("button", { name: /Free Fire Garena/i })[0] as HTMLElement);

    expect(
      screen.getByRole("heading", { level: 1, name: "Free Fire" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Garena")).toBeInTheDocument();

    // Default first offer selected, zero checkout inputs visible on Game view
    expect(screen.getByRole("radio", { name: /110 Diamonds/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.queryByLabelText(/Player ID/i)).not.toBeInTheDocument();
    expect(screen.queryByText("00799999002298148844")).not.toBeInTheDocument();

    // Select 231 Diamonds (580 DA) and verify Continue CTA updates
    await user.click(screen.getByRole("radio", { name: /231 Diamonds/i }));
    const continueBtn = screen.getByRole("button", {
      name: /Continue to Checkout/i,
    });
    expect(continueBtn).toHaveTextContent("580 DA");

    // Proceed to View 3 (CheckoutView)
    await user.click(continueBtn);

    expect(
      screen.getByRole("heading", { level: 1, name: "Checkout" }),
    ).toBeInTheDocument();
    expect(screen.getByText("231 Diamonds")).toBeInTheDocument();
    expect(screen.getByText("00799999002298148844")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Send Order via WhatsApp/i }),
    ).toHaveTextContent("580 DA");

    // Click Change Pack -> returns to Free Fire GameDropView with 231 Diamonds preserved
    await user.click(screen.getByRole("button", { name: /Change Pack/i }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Free Fire" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /231 Diamonds/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    // Quick-switch to PUBG Mobile resets offer selection to index 0
    await user.click(screen.getByRole("button", { name: /^PUBG Mobile$/i }));
    expect(
      screen.getByRole("heading", { level: 1, name: "PUBG Mobile" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /120 UC/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    // Click All Games -> returns to Home catalog
    await user.click(screen.getByRole("button", { name: /All Games/i }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Choose Your Game" }),
    ).toBeInTheDocument();
  });

  it("gracefully falls back to CatalogHomeView for an unknown product ID", async () => {
    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "game", productId: "non-existent-game" },
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Choose Your Game" }),
    ).toBeInTheDocument();
  });

  it("switches between AR, EN, and FR and updates document dir and lang", async () => {
    const user = userEvent.setup();
    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "free-fire", offerIndex: 0 },
    });

    await screen.findByRole("heading", { level: 1, name: "Checkout" });
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");

    // Switch to Arabic RTL
    await user.click(screen.getByRole("button", { name: "AR" }));
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("ar");
    expect(
      screen.getByRole("button", { name: /إرسال الطلب عبر واتساب/i }),
    ).toBeInTheDocument();

    // Switch to French LTR
    await user.click(screen.getByRole("button", { name: "FR" }));
    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");
    expect(
      screen.getByRole("button", { name: /Envoyer la commande sur WhatsApp/i }),
    ).toBeInTheDocument();
  });

  it("copies the BaridiMob RIP to the clipboard and switches payment account values", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "free-fire", offerIndex: 0 },
    });
    await screen.findByRole("heading", { level: 1, name: "Checkout" });

    const copyBtn = screen.getByRole("button", { name: /^Copy$/i });
    await user.click(copyBtn);

    expect(writeText).toHaveBeenCalledWith("00799999002298148844");
    expect(
      await screen.findByRole("button", { name: /^Copied$/i }),
    ).toBeInTheDocument();

    // Switch to Binance ID
    await user.click(screen.getByRole("radio", { name: "Binance ID" }));
    expect(screen.getByText("541429837")).toBeInTheDocument();
    expect(screen.getByText("Binance Pay ID")).toBeInTheDocument();
  });

  it("blocks order submission when payment receipt image is missing", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "free-fire", offerIndex: 0 },
    });
    await screen.findByRole("heading", { level: 1, name: "Checkout" });

    await user.type(screen.getByLabelText(/Player ID/i), "2849104721");
    await user.type(
      screen.getByLabelText(/WhatsApp \/ Phone Number/i),
      "0551234567",
    );

    await user.click(
      screen.getByRole("button", { name: /Send Order via WhatsApp/i }),
    );

    expect(
      await screen.findByText(
        /Please attach your payment receipt image before sending/i,
      ),
    ).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("blocks orders from banned Player IDs or phone numbers", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    const dataWithBan: StoreData = {
      ...BASE_STORE_DATA,
      bannedIdentifiers: ["999888777", "0550001122"],
    };

    renderStorefront({
      data: dataWithBan,
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "free-fire", offerIndex: 0 },
    });
    await screen.findByRole("heading", { level: 1, name: "Checkout" });

    await user.type(screen.getByLabelText(/Player ID/i), "123456789");
    await user.type(
      screen.getByLabelText(/WhatsApp \/ Phone Number/i),
      "+213 550 00 11 22",
    );

    const fileInput = screen.getByLabelText(/Upload Receipt Image/i);
    const receipt = new File(["receipt-bytes"], "receipt.png", {
      type: "image/png",
    });
    await user.upload(fileInput, receipt);

    await user.click(
      screen.getByRole("button", { name: /Send Order via WhatsApp/i }),
    );

    expect(
      await screen.findByText(/restricted from placing orders/i),
    ).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("launches a properly formatted WhatsApp URL on valid end-to-end 3-view order", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    renderStorefront({ initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    // View 1 -> View 2
    await user.click(screen.getAllByRole("button", { name: /Free Fire Garena/i })[0] as HTMLElement);
    await user.click(screen.getByRole("radio", { name: /231 Diamonds/i }));

    // View 2 -> View 3
    await user.click(
      screen.getByRole("button", { name: /Continue to Checkout/i }),
    );

    await user.type(screen.getByLabelText(/Player ID/i), "2849104721");
    await user.type(
      screen.getByLabelText(/WhatsApp \/ Phone Number/i),
      "0661234567",
    );
    await user.click(screen.getByRole("radio", { name: "Bybit ID" }));

    const fileInput = screen.getByLabelText(/Upload Receipt Image/i);
    const receipt = new File(["valid-image-data"], "baridi-proof.jpg", {
      type: "image/jpeg",
    });
    await user.upload(fileInput, receipt);

    expect(
      screen.getByText(/Receipt attached: baridi-proof\.jpg/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Send Order via WhatsApp/i }),
    );

    expect(openSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, target, features] = openSpy.mock.calls[0] ?? [];
    expect(target).toBe("_blank");
    expect(features).toBe("noopener,noreferrer");

    const urlString = String(calledUrl);
    expect(urlString.startsWith("https://wa.me/213658613828?text=")).toBe(true);

    const decoded = decodeURIComponent(urlString.split("?text=")[1] ?? "");
    expect(decoded).toContain("akatsuki-Store Order");
    expect(decoded).toContain("Product: Free Fire");
    expect(decoded).toContain("Offer: 231 Diamonds");
    expect(decoded).toContain("Price: 580 DA");
    expect(decoded).toContain("Player ID: 2849104721");
    expect(decoded).toContain("Phone: 0661234567");
    expect(decoded).toContain("Payment Method: Bybit ID");
    expect(decoded).toContain("Receipt: baridi-proof.jpg (attached in chat)");

    // Player ID + payment method remembered on this device (no receipt)
    expect(
      JSON.parse(
        window.localStorage.getItem(CUSTOMER_DETAILS_STORAGE_KEY) ?? "{}",
      ),
    ).toEqual({
      playerIds: { "free-fire": "2849104721" },
      paymentMethodId: "bybit",
    });

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("filters categories on Home only and switches delivery field dynamically in Checkout", async () => {
    const user = userEvent.setup();
    const multiCategoryData: StoreData = {
      ...BASE_STORE_DATA,
      products: [
        ...BASE_STORE_DATA.products,
        {
          id: "psn-card",
          name: "PSN Gift Card",
          publisher: "Sony",
          fulfillmentType: "email",
          section: "cards",
          imageUrl: "/assets/free-fire.jpg",
          offers: [{ id: "psn-10", label: "10 USD Card", price: "2,400 DA" }],
        },
      ],
    };

    renderStorefront({ data: multiCategoryData, initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    // Category filter nav renders on Home when > 2 categories exist
    const desktopCatNav = screen.getAllByRole("navigation", {
      name: /Filter by category/i,
    })[0];
    if (!desktopCatNav) {
      throw new Error("Expected category navigation");
    }
    // Delivery chips carry counts and filter code-by-email products.
    const deliveryGroup = screen.getByRole("group", {
      name: "Delivery method",
    });
    await user.click(
      within(deliveryGroup).getByRole("button", {
        name: /Codes by email 1/,
      }),
    );
    expect(
      screen.getByRole("button", { name: /PSN Gift Card Sony/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Free Fire Garena/i }),
    ).not.toBeInTheDocument();
    await user.click(
      within(deliveryGroup).getByRole("button", { name: /All 5/ }),
    );

    // Section tabs carry product counts.
    expect(
      within(desktopCatNav).getByRole("button", { name: /All 5/ }),
    ).toBeInTheDocument();
    await user.click(
      within(desktopCatNav).getByRole("button", { name: /Cards & Codes 1/ }),
    );

    expect(
      screen.getByRole("button", { name: /PSN Gift Card Sony/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Free Fire Garena/i }),
    ).not.toBeInTheDocument();

    // Open PSN Gift Card -> category filter tabs hide on Game view
    await user.click(screen.getByRole("button", { name: /PSN Gift Card Sony/i }));
    expect(
      screen.queryByRole("navigation", { name: /Filter by category/i }),
    ).not.toBeInTheDocument();
    // Code products show the email delivery note, never the ID guide.
    expect(
      screen.getAllByText(
        "The code is sent directly to your email after payment is confirmed.",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/How to find your ID/i),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Continue to Checkout/i }),
    );

    const emailInput = screen.getByLabelText(/Delivery Email/i);
    expect(emailInput).toHaveAttribute("type", "email");
    expect(emailInput).toBeRequired();
    expect(screen.queryByLabelText(/Player ID/i)).not.toBeInTheDocument();
    // Invalid email is flagged live after blur.
    await user.type(emailInput, "not-an-email");
    await user.tab();
    expect(
      await screen.findByText("Please enter a valid email address."),
    ).toBeInTheDocument();
  });

  it("shows local draft notice, navigates home on brand tap, and opens admin on 5 rapid brand taps", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify(BASE_STORE_DATA),
    );

    const onNavigateAdmin = vi.fn();
    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "game", productId: "free-fire" },
      onNavigateAdmin,
    });

    expect(
      await screen.findByText(/Previewing local admin draft/i),
    ).toBeInTheDocument();

    const brandBtn = screen.getByRole("button", { name: "akatsuki-Store" });

    // Single tap navigates home
    await user.click(brandBtn);
    expect(
      screen.getByRole("heading", { level: 1, name: "Choose Your Game" }),
    ).toBeInTheDocument();

    // 4 more rapid taps (5 total within window) opens Admin
    for (let i = 0; i < 4; i += 1) {
      await user.click(brandBtn);
    }

    expect(onNavigateAdmin).toHaveBeenCalledTimes(1);
  });

  it("displays an error state with a working retry button when catalog loading fails", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: "Service Unavailable",
        json: () => Promise.resolve({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: "OK",
        json: () => Promise.resolve(BASE_STORE_DATA),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <I18nProvider initialLocale="en">
        <StoreDataProvider>
          <StorefrontPage
            view={{ kind: "home" }}
            onNavigateHome={vi.fn()}
            onSelectGame={vi.fn()}
            onProceedToCheckout={vi.fn()}
            onNavigateAdmin={vi.fn()}
          />
        </StoreDataProvider>
      </I18nProvider>,
    );

    expect(
      await screen.findByText(/Unable to load store catalog/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Try Again/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Choose Your Game" }),
      ).toBeInTheDocument();
    });
  });

  it("persists checkout draft in sessionStorage across reloads and clears it after WhatsApp handoff", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    const firstRender = renderStorefront({
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "pubg-mobile", offerIndex: 1 },
    });
    await screen.findByRole("heading", { level: 1, name: "Checkout" });

    await user.type(screen.getByLabelText(/Player ID/i), "5588991122");
    await user.type(
      screen.getByLabelText(/WhatsApp \/ Phone Number/i),
      "0559988776",
    );
    await user.click(screen.getByRole("radio", { name: "Binance ID" }));

    const storedRaw = window.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    expect(JSON.parse(String(storedRaw))).toEqual({
      productId: "pubg-mobile",
      offerIndex: 1,
      accountIdentifier: "5588991122",
      customerPhone: "0559988776",
      paymentMethodId: "binance",
    });

    // Simulate reload on the same checkout route
    firstRender.unmount();
    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "pubg-mobile", offerIndex: 1 },
    });

    await screen.findByRole("heading", { level: 1, name: "Checkout" });
    expect(screen.getByLabelText(/Player ID/i)).toHaveValue("5588991122");
    expect(screen.getByLabelText(/WhatsApp \/ Phone Number/i)).toHaveValue(
      "0559988776",
    );
    expect(screen.getByRole("radio", { name: "Binance ID" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    const fileInput = screen.getByLabelText(/Upload Receipt Image/i);
    const receipt = new File(["img"], "binance-receipt.png", {
      type: "image/png",
    });
    await user.upload(fileInput, receipt);
    await user.click(
      screen.getByRole("button", { name: /Send Order via WhatsApp/i }),
    );

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(
      window.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY),
    ).toBeNull();
    expect(
      screen.getByText(/WhatsApp opened with your order details/i),
    ).toBeInTheDocument();
  });

  it("supports WAI-ARIA roving tabindex and RTL-aware arrow-key radio navigation", async () => {
    const user = userEvent.setup();
    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "game", productId: "free-fire" },
    });
    await screen.findByRole("heading", { level: 1, name: "Free Fire" });

    // Pack radiogroup on Game view
    const firstPack = screen.getByRole("radio", { name: /110 Diamonds/i });
    const secondPack = screen.getByRole("radio", { name: /231 Diamonds/i });
    const lastPack = screen.getByRole("radio", { name: /Booyah Pass/i });

    expect(firstPack).toHaveAttribute("tabindex", "0");
    expect(secondPack).toHaveAttribute("tabindex", "-1");

    firstPack.focus();
    await user.keyboard("{ArrowRight}");
    expect(secondPack).toHaveAttribute("aria-checked", "true");
    expect(secondPack).toHaveAttribute("tabindex", "0");
    expect(secondPack).toHaveFocus();

    await user.keyboard("{End}");
    expect(lastPack).toHaveAttribute("aria-checked", "true");
    expect(lastPack).toHaveFocus();

    await user.keyboard("{Home}");
    expect(firstPack).toHaveAttribute("aria-checked", "true");
    expect(firstPack).toHaveFocus();

    // Proceed to Checkout and verify payment radiogroup in Arabic RTL
    await user.click(
      screen.getByRole("button", { name: /Continue to Checkout/i }),
    );
    await user.click(screen.getByRole("button", { name: "AR" }));
    expect(document.documentElement.dir).toBe("rtl");

    const baridiRadio = screen.getByRole("radio", { name: "BaridiMob" });
    const binanceRadio = screen.getByRole("radio", { name: "Binance ID" });

    expect(baridiRadio).toHaveAttribute("tabindex", "0");
    expect(binanceRadio).toHaveAttribute("tabindex", "-1");

    baridiRadio.focus();
    await user.keyboard("{ArrowLeft}");
    expect(binanceRadio).toHaveAttribute("aria-checked", "true");
    expect(binanceRadio).toHaveAttribute("tabindex", "0");
    expect(binanceRadio).toHaveFocus();
  });

  it("renders footer outside main as contentinfo landmark and shows section tabs", async () => {
    renderStorefront({ initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    const main = screen.getByRole("main");
    const footer = screen.getByRole("contentinfo");
    expect(main.contains(footer)).toBe(false);

    const sectionNav = screen.getByRole("navigation", {
      name: /Filter by category/i,
    });
    expect(
      within(sectionNav).getByRole("button", { name: /All 4/ }),
    ).toBeInTheDocument();
    expect(
      within(sectionNav).getByRole("button", { name: /Games 4/ }),
    ).toBeInTheDocument();
    expect(
      within(sectionNav).getByRole("button", { name: /Live Apps 0/ }),
    ).toBeInTheDocument();
    expect(
      within(sectionNav).getByRole("button", { name: /Cards & Codes 0/ }),
    ).toBeInTheDocument();
    // Floating WhatsApp support button is present on the storefront
    expect(
      screen.getByRole("link", { name: /Chat with us on WhatsApp/i }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/213658613828?text="),
    );
  });

  it("favorites a product, shows favorites/recent sections, and persists", async () => {
    const user = userEvent.setup();
    renderStorefront({ initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    const favoriteButtons = screen.getAllByRole("button", {
      name: "Add Free Fire to favorites",
    });
    await user.click(favoriteButtons[0] as HTMLElement);

    expect(
      await screen.findByRole("heading", { name: "My Favorites" }),
    ).toBeInTheDocument();
    expect(
      JSON.parse(window.localStorage.getItem(FAVORITES_STORAGE_KEY) ?? "[]"),
    ).toEqual(["free-fire"]);

    const pubgCards = screen.getAllByRole("button", { name: /PUBG Mobile Krafton/ });
    await user.click(pubgCards[0] as HTMLElement);
    await screen.findByRole("heading", { level: 1, name: /PUBG Mobile/ });
    // Share button is available on the product page
    expect(
      screen.getByRole("button", { name: "Share" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All Games" }));
    expect(
      await screen.findByRole("heading", { name: "Recently Viewed" }),
    ).toBeInTheDocument();
  });

  it("shows saved orders and reorders to checkout", async () => {
    window.localStorage.setItem(
      ORDERS_STORAGE_KEY,
      JSON.stringify([
        {
          id: "order-1",
          productId: "free-fire",
          productName: "Free Fire",
          offerId: "ff-231",
          offerLabel: "231 Diamonds",
          amountLabel: "580 DA",
          paymentMethodName: "BaridiMob",
          accountIdentifier: "123456",
          createdAt: "2026-12-26T18:00:00.000Z",
        },
      ]),
    );
    const user = userEvent.setup();
    renderStorefront({ initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    await user.click(screen.getAllByRole("button", { name: "My Orders" })[0] as HTMLElement);
    expect(
      await screen.findByRole("heading", { name: "My Orders" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/231 Diamonds/)).toBeInTheDocument();
    expect(screen.getByText("580 DA")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reorder" }));
    expect(
      await screen.findByRole("heading", { name: "Checkout" }),
    ).toBeInTheDocument();
  });

  it("finds products by Arabic aliases and short search terms", async () => {
    const user = userEvent.setup();
    renderStorefront({ initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    const searchInput = screen.getByLabelText(/Search games and services/i);
    await user.type(searchInput, "بوبجي");
    expect(
      screen.getAllByRole("button", { name: /PUBG Mobile Krafton/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /Free Fire Garena/i }),
    ).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, "ff");
    expect(
      screen.getAllByRole("button", { name: /Free Fire Garena/i })[0] as HTMLElement,
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /PUBG Mobile Krafton/i }),
    ).not.toBeInTheDocument();
  });

  it("opens About and Policy pages from the footer", async () => {
    const user = userEvent.setup();
    renderStorefront({ initialLocale: "ar" });
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: "من نحن" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "من نحن" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "وسائل الدفع" })).toBeInTheDocument();
    expect(screen.getAllByText(/BaridiMob/).length).toBeGreaterThan(0);

    await user.click(
      screen.getAllByRole("button", {
        name: "سياسة الاستبدال والاسترجاع",
      })[0] as HTMLElement,
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "سياسة الاستبدال والاسترجاع",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/تحقق من المعرف قبل الطلب/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "العودة إلى المتجر" }));
    expect(
      await screen.findByRole("heading", { level: 1 }),
    ).toBeInTheDocument();
  });

  it("prefills saved player ID and payment method, and clears them on request", async () => {
    window.localStorage.setItem(
      CUSTOMER_DETAILS_STORAGE_KEY,
      JSON.stringify({
        playerIds: { "free-fire": "99887766" },
        paymentMethodId: "binance",
      }),
    );
    const user = userEvent.setup();
    renderStorefront({
      initialLocale: "en",
      initialView: { kind: "checkout", productId: "free-fire", offerIndex: 0 },
    });

    expect(await screen.findByLabelText(/Player ID/i)).toHaveValue("99887766");
    expect(screen.getByRole("radio", { name: /Binance/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await user.click(
      screen.getByRole("button", { name: "Clear saved details" }),
    );
    expect(screen.getByLabelText(/Player ID/i)).toHaveValue("");
    expect(
      window.localStorage.getItem(CUSTOMER_DETAILS_STORAGE_KEY),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Clear saved details" }),
    ).not.toBeInTheDocument();
  });

  it("opens quick view from the app icon rail and orders the chosen pack", async () => {
    const user = userEvent.setup();
    renderStorefront({ initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    const iconTiles = screen.getAllByRole("button", {
      name: "Quick view of PUBG Mobile",
    });
    await user.click(iconTiles[0] as HTMLElement);

    const dialog = await screen.findByRole("dialog", {
      name: "Quick view of PUBG Mobile",
    });
    expect(within(dialog).getByText("Choose a pack")).toBeInTheDocument();
    expect(within(dialog).getByText("Best value")).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("radio", { name: /660 UC/ }),
    );
    expect(within(dialog).getByText("Total to pay")).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: /Order this pack/ }),
    );

    expect(
      await screen.findByRole("heading", { name: /Checkout|PUBG/i }),
    ).toBeInTheDocument();
  });

  it("marks an unavailable product, keeps it out of offers/featured, and blocks ordering", async () => {
    const user = userEvent.setup();
    const data: StoreData = {
      ...BASE_STORE_DATA,
      products: BASE_STORE_DATA.products.map((product) =>
        product.id === "free-fire"
          ? { ...product, section: "games", featured: true, available: false }
          : { ...product, section: "games", featured: true },
      ),
    };
    renderStorefront({ data, initialLocale: "en" });
    await screen.findByRole("heading", { level: 1, name: "Choose Your Game" });

    // Visible with a clear unavailable badge on its card and icon tile.
    expect(
      screen.getAllByText("Currently unavailable").length,
    ).toBeGreaterThanOrEqual(2);
    const iconTile = screen.getByRole("button", {
      name: "Quick view of Free Fire — Currently unavailable",
    });

    // Not sold in the highlighted-offers strip or the featured row.
    const offersSection = screen
      .getByRole("heading", { name: "Highlighted offers" })
      .closest("section") as HTMLElement;
    expect(within(offersSection).queryByText("Free Fire")).not.toBeInTheDocument();
    expect(within(offersSection).getByText("PUBG Mobile")).toBeInTheDocument();
    const featuredSection = screen
      .getByRole("heading", { name: "Featured Products" })
      .closest("section") as HTMLElement;
    expect(
      within(featuredSection).queryByRole("button", {
        name: /Free Fire Garena/i,
      }),
    ).not.toBeInTheDocument();

    // Quick view from the icon rail shows unavailability, order disabled.
    await user.click(iconTile);
    const dialog = await screen.findByRole("dialog", {
      name: "Quick view of Free Fire",
    });
    expect(
      within(dialog).getByText(
        "This product is currently unavailable for ordering.",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /Currently unavailable/ }),
    ).toBeDisabled();
    await user.click(
      within(dialog).getByRole("button", { name: "Close quick view" }),
    );

    // Product page shows the note and cannot continue to checkout.
    await user.click(
      screen.getAllByRole("button", { name: /Free Fire Garena/i })[0] as HTMLElement,
    );
    expect(
      await screen.findByText("This product is currently unavailable"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Currently unavailable/ }),
    ).toBeDisabled();
    expect(screen.queryByLabelText(/Player ID/i)).not.toBeInTheDocument();
  });
});
