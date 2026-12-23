import { useCallback, useRef, type ReactElement } from "react";
import { SettingsIcon } from "@/components/Icons";
import { sanitizeAssetUrl } from "@/domain/catalog";
import type { CategoryFilter, Locale } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";

export interface TopNavProps {
  storeName: string;
  logoUrl: string;
  categories: readonly CategoryFilter[];
  activeCategory: CategoryFilter;
  showCategoryFilter: boolean;
  onSelectCategory: (category: CategoryFilter) => void;
  onNavigateHome: () => void;
  onNavigateAdmin: () => void;
}

const LOCALES: readonly { readonly code: Locale; readonly label: string }[] = [
  { code: "ar", label: "AR" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
];

const CATEGORY_LABEL_KEYS: Readonly<Record<CategoryFilter, TranslationKey>> = {
  all: "catalog.filterAll",
  id: "catalog.filterId",
  user: "catalog.filterUser",
  email: "catalog.filterEmail",
};

const SECRET_ADMIN_TAP_COUNT = 5;
const SECRET_ADMIN_TAP_WINDOW_MS = 2500;

export function TopNav({
  storeName,
  logoUrl,
  categories,
  activeCategory,
  showCategoryFilter,
  onSelectCategory,
  onNavigateHome,
  onNavigateAdmin,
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
              width={32}
              height={32}
            />
          </span>
          <span className="sf-brand__name ltr-value">{storeName}</span>
        </button>

        {showCategories ? (
          <nav
            className="sf-topbar__cats"
            aria-label={t("nav.categoryFilter")}
          >
            {categories.map((category) => {
              const isActive = category === activeCategory;
              return (
                <button
                  key={category}
                  type="button"
                  className={
                    isActive
                      ? "sf-cat-tab sf-cat-tab--active"
                      : "sf-cat-tab"
                  }
                  aria-pressed={isActive}
                  onClick={() => {
                    onSelectCategory(category);
                  }}
                >
                  {t(CATEGORY_LABEL_KEYS[category])}
                </button>
              );
            })}
          </nav>
        ) : null}

        <div className="sf-topbar__controls">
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
        <nav
          className="sf-mobile-cats"
          aria-label={t("nav.categoryFilter")}
        >
          {categories.map((category) => {
            const isActive = category === activeCategory;
            return (
              <button
                key={category}
                type="button"
                className={
                  isActive
                    ? "sf-mobile-cats__tab sf-mobile-cats__tab--active"
                    : "sf-mobile-cats__tab"
                }
                aria-pressed={isActive}
                onClick={() => {
                  onSelectCategory(category);
                }}
              >
                {t(CATEGORY_LABEL_KEYS[category])}
              </button>
            );
          })}
        </nav>
      ) : null}
    </header>
  );
}
