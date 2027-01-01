import type { ReactElement } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/domain/types";
import { I18nProvider, LOCALE_STORAGE_KEY } from "@/i18n/I18nContext";
import { CatalogHomeView } from "../CatalogHomeView";

function makeProducts(
  prefix: string,
  count: number,
  section: Product["section"],
  fulfillmentType: Product["fulfillmentType"],
): Product[] {
  return Array.from({ length: count }, (_, index) => {
    const label = `${prefix} ${String(index + 1).padStart(2, "0")}`;
    return {
      id: label.toLowerCase().replace(" ", "-"),
      name: label,
      publisher: "Studio",
      fulfillmentType,
      section,
      imageUrl: "/assets/logo.jpg",
      offers: [{ id: `${label}-pack`, label: "Pack", price: "100 DA" }],
    };
  });
}

const LARGE_CATALOG: Product[] = [
  ...makeProducts("Game", 40, "games", "id"),
  ...makeProducts("Live", 10, "live", "user"),
  ...makeProducts("Card", 10, "cards", "email"),
];

function wrap(node: ReactElement): ReactElement {
  return <I18nProvider>{node}</I18nProvider>;
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
});

describe("CatalogHomeView large catalog", () => {
  it("pages 48 at a time, resets on filter change, and badges delivery", async () => {
    const user = userEvent.setup();
    const onDeliveryFilterChange = vi.fn();
    const view = (resetKey: string): ReactElement =>
      wrap(
        <CatalogHomeView
          products={LARGE_CATALOG}
          allProducts={LARGE_CATALOG}
          activeCategory="all"
          deliveryFilter="all"
          onDeliveryFilterChange={onDeliveryFilterChange}
          deliveryCounts={{ all: 60, direct: 50, "email-code": 10 }}
          resetKey={resetKey}
          onSelectGame={vi.fn()}
        />,
      );
    const { container, rerender } = render(view("a"));

    const gridCards = (): number =>
      container.querySelectorAll(".sf-catalog-grid .sf-poster-card").length;
    expect(gridCards()).toBe(48);
    expect(screen.getByText("Showing 48 of 60 products")).toBeInTheDocument();
    // Round-robin paging: live and card sections appear on page one.
    expect(container.textContent).toContain("Live 01");
    expect(container.textContent).toContain("Card 01");
    expect(container.textContent).toContain("Code by email");
    expect(container.textContent).toContain("Direct top-up");
    expect(
      container.querySelector('img[alt="Game 05"]'),
    ).toHaveAttribute("loading", "lazy");
    expect(
      container.querySelector('img[alt="Game 05"]'),
    ).toHaveAttribute("decoding", "async");

    await user.click(
      screen.getByRole("button", { name: /Show more · 12 remaining/ }),
    );
    expect(gridCards()).toBe(60);

    // A filter/search change (new resetKey) returns to the first page.
    rerender(view("b"));
    expect(gridCards()).toBe(48);

    const deliveryGroup = screen.getByRole("group", {
      name: "Delivery method",
    });
    await user.click(
      within(deliveryGroup).getByRole("button", {
        name: /Codes by email 10/,
      }),
    );
    expect(onDeliveryFilterChange).toHaveBeenCalledWith("email-code");
  });

  it("shows an empty state with a reset action", async () => {
    const user = userEvent.setup();
    const onResetFilter = vi.fn();
    render(
      wrap(
        <CatalogHomeView
          products={[]}
          allProducts={LARGE_CATALOG}
          isSearching
          deliveryFilter="email-code"
          onDeliveryFilterChange={vi.fn()}
          deliveryCounts={{ all: 0, direct: 0, "email-code": 0 }}
          onSelectGame={vi.fn()}
          onResetFilter={onResetFilter}
        />,
      ),
    );
    expect(screen.getByText(/No results for your search/)).toBeInTheDocument();
    expect(
      screen.getByText("Try another section, delivery method, or search word."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All" }));
    expect(onResetFilter).toHaveBeenCalledTimes(1);
  });
});
