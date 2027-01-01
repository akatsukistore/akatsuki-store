import { useCallback, useRef, type ReactElement } from "react";
import {
  BellIcon,
  DownloadIcon,
  ReceiptIcon,
  SearchIcon,
  SettingsIcon,
} from "@/components/Icons";
import { sanitizeAssetUrl } from "@/domain/catalog";
import { getSearchSuggestions } from "@/domain/quickView";
import type { Product } from "@/domain/types";
import type { CategoryFilter, Locale } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";

export interface TopNavProps {
  storeName: string;
  logoUrl: string;
  categories: readonly CategoryFilter[];
  categoryCounts?: Readonly<Record<CategoryFilter, number>> | undefined;
  activeCategory: CategoryFilter;
  showCategoryFilter: boolean;
  searchQuery: string;
  showSearch: boolean;
  onSearchChange: (query: string) => void;
  onSelectCategory: (category: CategoryFilter) => void;
  onNavigateHome: () => void;
  onNavigateAdmin: () => void;
  showInstallButton?: boolean | undefined;
  onInstallClick?: (() => void) | undefined;
  onNavigateOrders?: (() => void) | undefined;
  ordersCount?: number | undefined;
  onNotificationsClick?: (() => void) | undefined;
  notificationsEnabled?: boolean | undefined;
  searchSuggestions?: readonly Product[] | undefined;
  onSelectSuggestion?: ((productId: string) => void) | undefined;
}

const LOCALES: readonly { readonly code: Locale; readonly label: string }[] = [
  { code: "ar", label: "AR" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
];

const CATEGORY_LABEL_KEYS: Readonly<Record<CategoryFilter, TranslationKey>> = {
  all: "catalog.filterAll",
  games: "catalog.sectionGames",
  live: "catalog.sectionLive",
  cards: "catalog.sectionCards",
};

const SECRET_ADMIN_TAP_COUNT = 5;
const SECRET_ADMIN_TAP_WINDOW_MS = 2500;

export function TopNav({
  storeName,
  logoUrl,
  categories,
  categoryCounts,
  activeCategory,
  showCategoryFilter,
  searchQuery,
  showSearch,
  onSearchChange,
  onSelectCategory,
  onNavigateHome,
  onNavigateAdmin,
  showInstallButton = false,
  onInstallClick,
  onNavigateOrders,
  ordersCount = 0,
  onNotificationsClick,
  notificationsEnabled = false,
  searchSuggestions = [],
  onSelectSuggestion,
}: TopNavProps): ReactElement {
  const { locale, setLocale, t } = useI18n();
  const tapTimestampsRef = useRef<number[]>([]);

  const safeLogoUrl = sanitizeAssetUrl(logoUrl, "/assets/logo.jpg");
  const showCategories = showCategoryFilter && categories.length > 2;

  const handleBrandClick = useCallback((): void => {
    const now = Date.now();
    const recentTaps = tapTimestampsRef.current.filter(
      (timestamp) => now - timestamp <= SECRET_ADMIN_TAP_WINDOW_MS,
    );
    recentTaps.push(now);
    tapTimestampsRef.current = recentTaps;

    if (recentTaps.length >= SECRET_ADMIN_TAP_COUNT) {
      tapTimestampsRef.current = [];
      onNavigateAdmin();
      return;
    }

    onNavigateHome();
  }, [onNavigateAdmin, onNavigateHome]);

  return (
    <header className="sf-header">
      <div className="sf-topbar">
        <button
          type="button"
          className="sf-brand"
          onClick={handleBrandClick}
          aria-label={storeName}
        >
          <span className="sf-brand__mark-wrap" aria-hidden="true">
            <img
              className="sf-brand__mark"
              src={safeLogoUrl}
              alt=""
              width={36}
              height={36}
            />
          </span>
          <span className="sf-brand__name ltr-value">{storeName}</span>
        </button>

        {showSearch ? (
          <div className="sf-search-wrap">
          <label className="sf-search">
            <SearchIcon size={18} className="sf-search__icon" />
            <span className="sr-only">{t("nav.searchLabel")}</span>
            <input
              type="search"
              className="sf-search__input"
              value={searchQuery}
              placeholder={t("nav.searchPlaceholder")}
              aria-label={t("nav.searchLabel")}
              onChange={(event) => {
                onSearchChange(event.target.value);
              }}
            />
          </label>
          {onSelectSuggestion &&
          getSearchSuggestions(searchSuggestions, searchQuery).length > 0 ? (
            <ul
              className="sf-search-suggestions"
              aria-label={t("nav.searchSuggestions")}
            >
              {getSearchSuggestions(searchSuggestions, searchQuery).map(
                (product) => {
                  const iconUrl = sanitizeAssetUrl(product.imageUrl);
                  return (
                    <li key={product.id}>
                      <button
                        type="button"
                        className="sf-search-suggestion"
                        onClick={() => {
                          onSelectSuggestion(product.id);
                        }}
                      >
                        {iconUrl ? (
                          <img
                            src={iconUrl}
                            alt=""
                            aria-hidden="true"
                            className="sf-search-suggestion__img"
                            width={36}
                            height={36}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : null}
                        <span className="sf-search-suggestion__name ltr-value">
                          {product.name}
                        </span>
                        <span className="sf-search-suggestion__publisher ltr-value">
                          {product.publisher}
                        </span>
                      </button>
                    </li>
                  );
                },
              )}
            </ul>
          ) : null}
          </div>
        ) : null}

        <div className="sf-topbar__controls">
          {showInstallButton ? (
            <button
              type="button"
              className="sf-install-btn"
              onClick={onInstallClick}
              aria-label={t("pwa.installApp")}
            >
              <DownloadIcon size={16} className="sf-install-btn__icon" />
              <span className="sf-install-btn__label">
                {t("pwa.installApp")}
              </span>
            </button>
          ) : null}

          <div
            className="sf-lang-switch"
            role="group"
            aria-label={t("nav.language")}
          >
            {LOCALES.map((item) => {
              const isCurrent = locale === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  lang={item.code}
                  className={
                    isCurrent
                      ? "sf-lang-switch__btn sf-lang-switch__btn--active"
                      : "sf-lang-switch__btn"
                  }
                  aria-pressed={isCurrent}
                  onClick={() => {
                    setLocale(item.code);
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {onNavigateOrders ? (
            <button
              type="button"
              className="sf-orders-btn"
              onClick={onNavigateOrders}
              aria-label={t("orders.title")}
            >
              <ReceiptIcon size={16} />
              <span className="sf-orders-btn__label">{t("orders.title")}</span>
              {ordersCount > 0 ? (
                <span className="sf-orders-btn__count tabular-nums">
                  {ordersCount}
                </span>
              ) : null}
            </button>
          ) : null}

          {onNotificationsClick ? (
            <button
              type="button"
              className={
                notificationsEnabled
                  ? "sf-bell-btn sf-bell-btn--active"
                  : "sf-bell-btn"
              }
              aria-pressed={notificationsEnabled}
              aria-label={t("notifications.title")}
              title={t("notifications.title")}
              onClick={onNotificationsClick}
            >
              <BellIcon size={17} />
            </button>
          ) : null}

          <button
            type="button"
            className="sf-admin-btn"
            onClick={onNavigateAdmin}
            aria-label={t("nav.admin")}
          >
            <SettingsIcon size={16} className="sf-admin-btn__icon" />
            <span className="sf-admin-btn__label">{t("nav.admin")}</span>
          </button>
        </div>
      </div>

      {showCategories ? (
        <nav className="sf-cats" aria-label={t("nav.categoryFilter")}>
          {categories.map((category) => {
            const isActive = category === activeCategory;
            return (
              <button
                key={category}
                type="button"
                className={
                  isActive ? "sf-cat-tab sf-cat-tab--active" : "sf-cat-tab"
                }
                aria-pressed={isActive}
                onClick={() => {
                  onSelectCategory(category);
                }}
              >
                <span>{t(CATEGORY_LABEL_KEYS[category])}</span>
                {categoryCounts ? (
                  <span className="sf-cat-tab__count tabular-nums">
                    {categoryCounts[category]}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      ) : null}
    </header>
  );
}
