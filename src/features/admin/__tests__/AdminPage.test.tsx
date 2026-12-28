import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StoreDataProvider } from "@/context/StoreDataContext";
import type { StoreData } from "@/domain/types";
import { AdminPage } from "@/features/admin/AdminPage";
import { I18nProvider } from "@/i18n/I18nContext";
import { GITHUB_CONFIG_STORAGE_KEY } from "@/services/githubPublisher";
import { DRAFT_STORAGE_KEY } from "@/services/storeRepository";

const FIXTURE_STORE_DATA: StoreData = {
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

function mockStoreFetch(data: StoreData = FIXTURE_STORE_DATA) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

function renderAdminPage(onNavigateStorefront = vi.fn()) {
  const result = render(
    <I18nProvider initialLocale="en">
      <StoreDataProvider>
        <AdminPage onNavigateStorefront={onNavigateStorefront} />
      </StoreDataProvider>
    </I18nProvider>,
  );

  return { ...result, onNavigateStorefront };
}

describe("AdminPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockStoreFetch();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders catalog products, brand logo continuity, and store settings from loaded store data", async () => {
    const user = userEvent.setup();
    renderAdminPage();

    await screen.findByRole("tablist");
    expect(
      screen.getByRole("heading", { name: "Store Admin Console" }),
    ).toBeInTheDocument();

    // Brand logo and exact wordmark continuity
    const logoImg = document.querySelector<HTMLImageElement>(".admin-brand__logo");
    expect(logoImg).not.toBeNull();
    expect(logoImg?.getAttribute("src")).toBe("/assets/logo.jpg");
    expect(screen.getByText("akatsuki-Store")).toBeInTheDocument();

    // Locale buttons carry explicit lang attributes
    expect(screen.getByRole("button", { name: "AR" })).toHaveAttribute("lang", "ar");
    expect(screen.getByRole("button", { name: "EN" })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("button", { name: "FR" })).toHaveAttribute("lang", "fr");

    // Save Local Draft starts disabled when there are no unsaved edits
    const saveDraftBtn = screen.getByRole("button", {
      name: /Save Local Draft/i,
    });
    expect(saveDraftBtn).toBeDisabled();
    expect(saveDraftBtn).toHaveClass("admin-btn--secondary");

    expect(screen.getByText("Free Fire")).toBeInTheDocument();
    expect(screen.getByText("PUBG Mobile")).toBeInTheDocument();

    // First product editor is open by default with "Done" button and lazy thumbnails
    expect(screen.getByRole("button", { name: "Done" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByDisplayValue("110 Diamonds")).toBeInTheDocument();
    expect(screen.getByDisplayValue("290 DA")).toBeInTheDocument();

    const thumbImgs = document.querySelectorAll<HTMLImageElement>(
      ".admin-product-thumb__img",
    );
    expect(thumbImgs.length).toBeGreaterThan(0);
    for (const img of thumbImgs) {
      expect(img).toHaveAttribute("loading", "lazy");
      expect(img).toHaveAttribute("decoding", "async");
    }

    // Upload Artwork trigger is a focusable button while the file input is hidden from tab order
    const uploadArtworkBtn = screen.getByRole("button", {
      name: /Upload Artwork/i,
    });
    expect(uploadArtworkBtn).toBeEnabled();
    const hiddenProductInput = document.getElementById(
      "admin-product-artwork-free-fire",
    );
    expect(hiddenProductInput).toHaveAttribute("tabindex", "-1");
    expect(hiddenProductInput).toHaveAttribute("aria-hidden", "true");

    // Collapsing toggles "Done" back to "Edit"
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("button", { name: "Done" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(2);

    // Switch to Settings tab and verify identity fields & accessible upload triggers
    await user.click(screen.getByRole("tab", { name: /Settings/i }));
    expect(screen.getByLabelText("Store Name")).toHaveValue("akatsuki-Store");
    expect(screen.getByLabelText("WhatsApp Number")).toHaveValue("0658613828");
    expect(screen.getByLabelText("Logo Image URL")).toHaveValue(
      "/assets/logo.jpg",
    );
    expect(screen.getByLabelText("Backdrop Image URL")).toHaveValue(
      "/assets/akatsuki-cloud-bg.jpg",
    );
    expect(
      screen.getAllByRole("button", { name: /Upload Image/i }),
    ).toHaveLength(2);
  });

  it("supports WAI-ARIA tablist roving tabindex and RTL-aware arrow keyboard navigation", async () => {
    const user = userEvent.setup();
    renderAdminPage();

    const tablist = await screen.findByRole("tablist");
    expect(tablist.closest("nav")).not.toBeNull();

    const catalogTab = screen.getByRole("tab", { name: /Catalog/i });
    const paymentsTab = screen.getByRole("tab", { name: /Payments/i });
    const publishTab = screen.getByRole("tab", { name: /Publish and Backup/i });

    expect(catalogTab).toHaveAttribute("tabindex", "0");
    expect(paymentsTab).toHaveAttribute("tabindex", "-1");

    catalogTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(paymentsTab).toHaveAttribute("aria-selected", "true");
    expect(paymentsTab).toHaveAttribute("tabindex", "0");
    expect(paymentsTab).toHaveFocus();
    expect(catalogTab).toHaveAttribute("tabindex", "-1");

    await user.keyboard("{End}");
    expect(publishTab).toHaveAttribute("aria-selected", "true");
    expect(publishTab).toHaveFocus();

    await user.keyboard("{Home}");
    expect(catalogTab).toHaveAttribute("aria-selected", "true");
    expect(catalogTab).toHaveFocus();

    // Switch to Arabic RTL: ArrowLeft advances to the next tab (Payments)
    await user.click(screen.getByRole("button", { name: "AR" }));
    const arCatalogTab = screen.getByRole("tab", { name: /المنتجات/i });
    const arPaymentsTab = screen.getByRole("tab", { name: /وسائل الدفع/i });

    arCatalogTab.focus();
    await user.keyboard("{ArrowLeft}");
    expect(arPaymentsTab).toHaveAttribute("aria-selected", "true");
    expect(arPaymentsTab).toHaveFocus();
  });

  it("adds, edits, reorders, and deletes an offer inside a product", async () => {
    const user = userEvent.setup();
    renderAdminPage();

    await screen.findByDisplayValue("110 Diamonds");

    // Add a new offer
    await user.click(screen.getByRole("button", { name: /Add Offer/i }));
    const labelInputs = screen.getAllByLabelText("Pack Label");
    const priceInputs = screen.getAllByLabelText("Price (DA)");
    expect(labelInputs).toHaveLength(3);

    const newLabelInput = labelInputs[2];
    const newPriceInput = priceInputs[2];
    expect(newLabelInput).toBeDefined();
    expect(newPriceInput).toBeDefined();

    if (newLabelInput && newPriceInput) {
      await user.type(newLabelInput, "Booyah Pass");
      await user.type(newPriceInput, "600 DA");
    }

    expect(screen.getByDisplayValue("Booyah Pass")).toBeInTheDocument();
    expect(screen.getByDisplayValue("600 DA")).toBeInTheDocument();

    // Move the newly added 3rd offer up to position 2
    const moveUpButtons = screen.getAllByRole("button", {
      name: "Move offer up",
    });
    const thirdMoveUp = moveUpButtons[2];
    expect(thirdMoveUp).toBeDefined();
    if (thirdMoveUp) {
      await user.click(thirdMoveUp);
    }

    const reorderedLabels = screen.getAllByLabelText("Pack Label");
    expect(reorderedLabels[1]).toHaveValue("Booyah Pass");
    expect(reorderedLabels[2]).toHaveValue("231 Diamonds");

    // Delete the 2nd offer ("Booyah Pass")
    const removeButtons = screen.getAllByRole("button", {
      name: "Remove Offer",
    });
    const secondRemove = removeButtons[1];
    expect(secondRemove).toBeDefined();
    if (secondRemove) {
      await user.click(secondRemove);
    }

    expect(screen.queryByDisplayValue("Booyah Pass")).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Pack Label")).toHaveLength(2);
  });

  it("adds, rejects duplicates, and removes banned identifiers", async () => {
    const user = userEvent.setup();
    renderAdminPage();

    await screen.findByRole("tablist");
    await user.click(screen.getByRole("tab", { name: /Ban List/i }));

    expect(
      screen.getByText("No identifiers are currently banned."),
    ).toBeInTheDocument();

    const banInput = screen.getByPlaceholderText(
      "Enter player ID, username, or phone number",
    );
    const addButton = screen.getByRole("button", { name: /Add to Ban List/i });

    await user.type(banInput, "0550112233");
    await user.click(addButton);

    expect(screen.getByText("0550112233")).toBeInTheDocument();
    expect(banInput).toHaveValue("");

    // Attempt duplicate entry
    await user.type(banInput, "0550112233");
    await user.click(addButton);
    expect(
      screen.getByText("This identifier is already on the ban list."),
    ).toBeInTheDocument();

    // Remove banned entry
    await user.click(screen.getByRole("button", { name: /^Remove$/i }));
    expect(screen.queryByText("0550112233")).not.toBeInTheDocument();
    expect(
      screen.getByText("No identifiers are currently banned."),
    ).toBeInTheDocument();
  });

  it("intercepts leaving with unsaved changes and supports direct header discard confirmation", async () => {
    const user = userEvent.setup();
    const onNavigateStorefront = vi.fn();
    renderAdminPage(onNavigateStorefront);

    await screen.findByRole("tablist");

    // Edit store name in Settings tab
    await user.click(screen.getByRole("tab", { name: /Settings/i }));
    const storeNameInput = screen.getByLabelText("Store Name");
    await user.clear(storeNameInput);
    await user.type(storeNameInput, "akatsuki-Store DZ");

    expect(
      screen.getByText("You have unsaved changes in the editor."),
    ).toBeInTheDocument();

    // Attempting to navigate back opens unsaved leave confirmation instead of discarding silently
    await user.click(screen.getByRole("button", { name: /View Storefront/i }));
    expect(onNavigateStorefront).not.toHaveBeenCalled();

    const leaveAlert = screen.getByRole("alert");
    expect(leaveAlert).toHaveTextContent(
      "You have unsaved changes. Leave the admin console and discard them?",
    );

    // Stay dismisses the prompt
    await user.click(within(leaveAlert).getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onNavigateStorefront).not.toHaveBeenCalled();

    // Re-open and choose Leave without saving
    await user.click(screen.getByRole("button", { name: /View Storefront/i }));
    await user.click(
      screen.getByRole("button", { name: "Leave without saving" }),
    );
    expect(onNavigateStorefront).toHaveBeenCalledTimes(1);

    // Save Local Draft from header CTA (now enabled and crimson primary)
    const saveDraftBtn = screen.getByRole("button", {
      name: /Save Local Draft/i,
    });
    expect(saveDraftBtn).toBeEnabled();
    expect(saveDraftBtn).toHaveClass("admin-btn--primary");
    await user.click(saveDraftBtn);

    expect(
      await screen.findByText(
        "Local draft saved. You can preview changes on the storefront.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Local Draft Active")).toBeInTheDocument();

    const storedDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    expect(storedDraft).not.toBeNull();
    expect(storedDraft).toContain("akatsuki-Store DZ");

    // Header Discard Local Draft triggers inline confirmation directly on current tab
    await user.click(
      screen.getByRole("button", { name: /Discard Local Draft/i }),
    );
    const confirmAlert = screen.getByRole("alert");
    expect(confirmAlert).toHaveTextContent(
      "Discard all local draft changes and reload live store data?",
    );
    // Still on Settings tab (no silent tab switch)
    expect(
      screen.getByRole("tab", { name: /Settings/i }),
    ).toHaveAttribute("aria-selected", "true");

    await user.click(
      within(confirmAlert).getByRole("button", {
        name: /Discard Local Draft/i,
      }),
    );

    await waitFor(() => {
      expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    });
    expect(screen.getByText("Synced with Live Data")).toBeInTheDocument();
  });

  it("reports validation errors on invalid JSON import and accepts valid JSON import", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    renderAdminPage();

    await screen.findByRole("tablist");
    await user.click(screen.getByRole("tab", { name: /Publish and Backup/i }));

    // Keyboard-accessible upload trigger button + hidden file input
    expect(
      screen.getByRole("button", { name: /Import JSON File/i }),
    ).toBeEnabled();
    const fileInput = document.getElementById(
      "admin-json-import-input",
    ) as HTMLInputElement | null;
    expect(fileInput).not.toBeNull();
    expect(fileInput).toHaveAttribute("tabindex", "-1");
    expect(fileInput).toHaveAttribute("aria-hidden", "true");

    // 1. Invalid JSON file (missing required fields)
    const invalidJsonFile = new File(
      [JSON.stringify({ schemaVersion: 1, name: "" })],
      "broken.json",
      { type: "application/json" },
    );
    if (fileInput) {
      await user.upload(fileInput, invalidJsonFile);
    }

    expect(await screen.findByRole("alert")).toHaveTextContent(/Import failed/i);

    // 2. Valid JSON file
    const importedData: StoreData = {
      ...FIXTURE_STORE_DATA,
      name: "Imported Akatsuki Shop",
      bannedIdentifiers: ["999888777"],
    };
    const validJsonFile = new File(
      [JSON.stringify(importedData)],
      "store-data.json",
      { type: "application/json" },
    );
    if (fileInput) {
      await user.upload(fileInput, validJsonFile);
    }

    expect(
      await screen.findByText("Backup imported and validated successfully."),
    ).toBeInTheDocument();
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("products"),
    );

    // Verify imported data took effect in Settings and Bans
    await user.click(screen.getByRole("tab", { name: /Settings/i }));
    expect(screen.getByLabelText("Store Name")).toHaveValue(
      "Imported Akatsuki Shop",
    );
  });

  it("saves and confirms clearing GitHub config, switches language to Arabic RTL, and navigates back to storefront", async () => {
    const user = userEvent.setup();
    const onNavigateStorefront = vi.fn();
    renderAdminPage(onNavigateStorefront);

    await screen.findByRole("tablist");

    // Save GitHub config
    await user.click(screen.getByRole("tab", { name: /Publish and Backup/i }));
    await user.type(screen.getByLabelText("GitHub Token"), "ghp_testtoken123");
    await user.click(screen.getByRole("button", { name: /Save Config/i }));

    const savedConfig = window.localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY);
    expect(savedConfig).toContain("ghp_testtoken123");

    // Clear Saved Config requires inline confirmation
    await user.click(
      screen.getByRole("button", { name: /Clear Saved Config/i }),
    );
    const clearAlert = screen.getByRole("alert");
    expect(clearAlert).toHaveTextContent("Clear saved GitHub token?");
    expect(window.localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY)).toContain(
      "ghp_testtoken123",
    );

    await user.click(
      within(clearAlert).getByRole("button", { name: /Clear Saved Config/i }),
    );
    expect(window.localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY)).toBeNull();

    // Switch language to Arabic and verify RTL direction
    await user.click(screen.getByRole("button", { name: "AR" }));
    expect(document.documentElement.dir).toBe("rtl");
    expect(
      screen.getByRole("heading", { name: "لوحة إدارة المتجر" }),
    ).toBeInTheDocument();

    // Navigate back to storefront (no unsaved changes -> navigates immediately)
    const topbarBackButton = screen.getAllByRole("button", {
      name: "عرض المتجر",
    })[0];
    expect(topbarBackButton).toBeDefined();
    if (topbarBackButton) {
      await user.click(topbarBackButton);
    }
    expect(onNavigateStorefront).toHaveBeenCalledTimes(1);
  });

  it("requires confirmation to delete payment methods and prevents saving invalid drafts", async () => {
    const user = userEvent.setup();
    renderAdminPage();

    await screen.findByRole("tablist");
    await user.click(screen.getByRole("tab", { name: /Payments/i }));

    expect(screen.getByDisplayValue("BaridiMob")).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("00799999002298148844"),
    ).toBeInTheDocument();

    // Add a new payment method and leave it blank to verify Zod validation blocks draft save
    await user.click(
      screen.getByRole("button", { name: /Add Payment Method/i }),
    );
    await user.click(screen.getByRole("button", { name: /Save Local Draft/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Payment method name is required/i,
    );

    // Clicking Remove opens inline confirmation before deleting
    const deleteButtons = screen.getAllByRole("button", { name: /^Remove$/i });
    const lastDelete = deleteButtons[deleteButtons.length - 1];
    expect(lastDelete).toBeDefined();
    if (lastDelete) {
      await user.click(lastDelete);
    }

    const confirmAlert = screen.getByText("Remove this payment method?").closest(
      "[role='alert']",
    );
    expect(confirmAlert).not.toBeNull();
    if (confirmAlert instanceof HTMLElement) {
      await user.click(
        within(confirmAlert).getByRole("button", { name: /^Remove$/i }),
      );
    }

    // Back to original state -> Save Local Draft is disabled again
    expect(
      screen.getByRole("button", { name: /Save Local Draft/i }),
    ).toBeDisabled();

    // Edit the remaining payment method and verify saving succeeds
    const methodNameInput = screen.getByDisplayValue("BaridiMob");
    await user.clear(methodNameInput);
    await user.type(methodNameInput, "BaridiMob DZ");

    await user.click(screen.getByRole("button", { name: /Save Local Draft/i }));
    expect(
      await screen.findByText(
        "Local draft saved. You can preview changes on the storefront.",
      ),
    ).toBeInTheDocument();
  });
});
