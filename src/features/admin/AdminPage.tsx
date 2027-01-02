import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  CreditCardIcon,
  LayersIcon,
  RefreshIcon,
  SendIcon,
  SettingsIcon,
  ShieldBanIcon,
} from "@/components/Icons";
import {
  StatusBanner,
  type StatusBannerAction,
  type StatusBannerTone,
} from "@/components/StatusBanner";
import { useStoreData } from "@/context/StoreDataContext";
import { sanitizeAssetUrl } from "@/domain/catalog";
import { parseStoreData } from "@/domain/schema";
import type {
  Locale,
  PaymentMethod,
  Product,
  StoreData,
} from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";
import { AdminOrdersPanel } from "./AdminOrdersPanel";
import { BanListEditor } from "./BanListEditor";
import { PaymentMethodsEditor } from "./PaymentMethodsEditor";
import { ProductCatalogEditor } from "./ProductCatalogEditor";
import { PublishPanel } from "./PublishPanel";
import {
  StoreSettingsPanel,
  type StoreSettingsPatch,
} from "./StoreSettingsPanel";
import {
  areStoreDataEqual,
  cloneStoreData,
  type AdminSectionId,
} from "./adminHelpers";
import "./admin.css";

export interface AdminPageProps {
  onNavigateStorefront: () => void;
}

interface WorkspaceBanner {
  tone: StatusBannerTone;
  message: string;
  action?: StatusBannerAction | undefined;
}

interface NavTabConfig {
  id: AdminSectionId;
  labelKey: TranslationKey;
  count?: number | undefined;
}

const LOCALE_OPTIONS: readonly { readonly code: Locale; readonly label: string }[] = [
  { code: "ar", label: "AR" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
];

const WIDE_TOPBAR_QUERY = "(min-width: 640px)";

function useIsWideTopbar(): boolean {
  const [isWide, setIsWide] = useState<boolean>(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return true;
    }
    return window.matchMedia(WIDE_TOPBAR_QUERY).matches;
  });

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia(WIDE_TOPBAR_QUERY);
    setIsWide(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent): void => {
      setIsWide(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    return undefined;
  }, []);

  return isWide;
}

function renderNavIcon(id: AdminSectionId): ReactElement {
  switch (id) {
    case "catalog":
      return <LayersIcon size={18} />;
    case "payments":
      return <CreditCardIcon size={18} />;
    case "settings":
      return <SettingsIcon size={18} />;
    case "bans":
      return <ShieldBanIcon size={18} />;
    case "publish":
      return <SendIcon size={18} />;
  }
}

export function AdminPage({
  onNavigateStorefront,
}: AdminPageProps): ReactElement {
  const { locale, dir, setLocale, t } = useI18n();
  const {
    storeData,
    isDraft,
    isLoading,
    error,
    reload,
    applyLocalDraft,
    discardLocalDraft,
  } = useStoreData();

  const isWideTopbar = useIsWideTopbar();
  const [activeSection, setActiveSection] = useState<AdminSectionId>("catalog");
  const [editedDraft, setEditedDraft] = useState<StoreData | null>(null);
  const [banner, setBanner] = useState<WorkspaceBanner | null>(null);
  const [confirmingLeave, setConfirmingLeave] = useState<boolean>(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState<boolean>(false);
  const [isDiscarding, setIsDiscarding] = useState<boolean>(false);

  const tabRefs = useRef<Partial<Record<AdminSectionId, HTMLButtonElement | null>>>(
    {},
  );

  const draft: StoreData | null = editedDraft ?? storeData;

  const hasUnsavedChanges = useMemo<boolean>(() => {
    if (editedDraft === null || storeData === null) {
      return false;
    }
    return !areStoreDataEqual(editedDraft, storeData);
  }, [editedDraft, storeData]);

  const safeLogoUrl = sanitizeAssetUrl(
    draft?.logoUrl ?? storeData?.logoUrl ?? "/assets/logo.jpg",
  );

  const updateDraft = useCallback(
    (updater: (current: StoreData) => StoreData): void => {
      setBanner(null);
      setEditedDraft((prev) => {
        const base = prev ?? (storeData ? cloneStoreData(storeData) : null);
        return base ? updater(base) : null;
      });
    },
    [storeData],
  );

  const handleProductsChange = useCallback(
    (nextProducts: Product[]): void => {
      updateDraft((current) => ({ ...current, products: nextProducts }));
    },
    [updateDraft],
  );

  const handlePaymentsChange = useCallback(
    (nextMethods: PaymentMethod[]): void => {
      updateDraft((current) => ({ ...current, paymentMethods: nextMethods }));
    },
    [updateDraft],
  );

  const handleSettingsChange = useCallback(
    (patch: StoreSettingsPatch): void => {
      updateDraft((current) => ({ ...current, ...patch }));
    },
    [updateDraft],
  );

  const handleBansChange = useCallback(
    (nextBans: string[]): void => {
      updateDraft((current) => ({ ...current, bannedIdentifiers: nextBans }));
    },
    [updateDraft],
  );

  const handleImportData = useCallback((nextData: StoreData): void => {
    setBanner(null);
    setEditedDraft(cloneStoreData(nextData));
  }, []);

  const handleNavigateStorefrontRequest = useCallback((): void => {
    if (hasUnsavedChanges) {
      setConfirmingDiscard(false);
      setConfirmingLeave(true);
      return;
    }
    onNavigateStorefront();
  }, [hasUnsavedChanges, onNavigateStorefront]);

  const handleSaveDraft = useCallback((): void => {
    if (draft === null || !hasUnsavedChanges) {
      return;
    }

    const validated = parseStoreData(draft);
    if (!validated.success) {
      setBanner({
        tone: "error",
        message: validated.error,
      });
      return;
    }

    try {
      applyLocalDraft(validated.data);
      setEditedDraft(null);
      setConfirmingLeave(false);
      setBanner({
        tone: "success",
        message: t("admin.draftSaved"),
        action: {
          label: t("admin.backToStore"),
          onClick: onNavigateStorefront,
        },
      });
    } catch (caught: unknown) {
      const message =
        caught instanceof Error
          ? caught.message
          : t("admin.catalog.validationError");
      setBanner({
        tone: "error",
        message,
      });
    }
  }, [applyLocalDraft, draft, hasUnsavedChanges, onNavigateStorefront, t]);

  const handleDiscardDraft = useCallback(async (): Promise<void> => {
    setBanner(null);
    try {
      await discardLocalDraft();
      setEditedDraft(null);
      setConfirmingLeave(false);
      setConfirmingDiscard(false);
    } catch (caught: unknown) {
      const message =
        caught instanceof Error ? caught.message : t("catalog.errorTitle");
      setBanner({
        tone: "error",
        message,
      });
    }
  }, [discardLocalDraft, t]);

  const handleHeaderConfirmDiscard = useCallback(async (): Promise<void> => {
    setIsDiscarding(true);
    try {
      await handleDiscardDraft();
    } finally {
      setIsDiscarding(false);
    }
  }, [handleDiscardDraft]);

  const navTabs: readonly NavTabConfig[] = useMemo(() => {
    if (draft === null) {
      return [
        { id: "catalog", labelKey: "admin.tabCatalog" },
        { id: "payments", labelKey: "admin.tabPayments" },
        { id: "settings", labelKey: "admin.tabSettings" },
        { id: "bans", labelKey: "admin.tabBans" },
        { id: "publish", labelKey: "admin.tabPublish" },
      ];
    }

    return [
      {
        id: "catalog",
        labelKey: "admin.tabCatalog",
        count: draft.products.length,
      },
      {
        id: "payments",
        labelKey: "admin.tabPayments",
        count: draft.paymentMethods.length,
      },
      {
        id: "settings",
        labelKey: "admin.tabSettings",
      },
      {
        id: "bans",
        labelKey: "admin.tabBans",
        count: draft.bannedIdentifiers.length,
      },
      {
        id: "publish",
        labelKey: "admin.tabPublish",
      },
    ];
  }, [draft]);

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number): void => {
      const count = navTabs.length;
      if (count === 0) {
        return;
      }

      const isRtl = dir === "rtl";
      let nextIndex: number | null = null;

      switch (event.key) {
        case "ArrowRight":
          nextIndex = isRtl
            ? (currentIndex - 1 + count) % count
            : (currentIndex + 1) % count;
          break;
        case "ArrowLeft":
          nextIndex = isRtl
            ? (currentIndex + 1) % count
            : (currentIndex - 1 + count) % count;
          break;
        case "ArrowDown":
          nextIndex = (currentIndex + 1) % count;
          break;
        case "ArrowUp":
          nextIndex = (currentIndex - 1 + count) % count;
          break;
        case "Home":
          nextIndex = 0;
          break;
        case "End":
          nextIndex = count - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      const targetTab = navTabs[nextIndex];
      if (targetTab) {
        setActiveSection(targetTab.id);
        tabRefs.current[targetTab.id]?.focus();
      }
    },
    [dir, navTabs],
  );

  const statusTone = hasUnsavedChanges
    ? "unsaved"
    : isDraft
      ? "draft"
      : "live";

  const topbarStatusPillClass = `admin-status-pill admin-status-pill--${statusTone} admin-topbar__status`;
  const headerStatusPillClass = `admin-status-pill admin-status-pill--light-${statusTone} admin-header__status`;

  const statusPillText = hasUnsavedChanges
    ? t("admin.unsavedChanges")
    : isDraft
      ? t("admin.draftBadge")
      : t("admin.liveBadge");

  return (
    <div className="admin-shell">
      <a href="#admin-main" className="skip-link">
        {t("nav.skipToContent")}
      </a>

      <header className="admin-topbar">
        <div className="admin-topbar__inner">
          <div className="admin-topbar__brand-group">
            <div className="admin-brand">
              <span className="admin-brand__mark" aria-hidden="true">
                {safeLogoUrl ? (
                  <img
                    src={safeLogoUrl}
                    alt=""
                    width={32}
                    height={32}
                    className="admin-brand__logo"
                  />
                ) : (
                  <span className="admin-brand__monogram">AK</span>
                )}
              </span>
              <span className="admin-brand__wordmark ltr-value">
                {t("brand.name")}
              </span>
            </div>

            {isWideTopbar ? (
              <span
                className={topbarStatusPillClass}
                role="status"
                aria-live="polite"
              >
                {statusPillText}
              </span>
            ) : null}
          </div>

          <div className="admin-topbar__controls">
            <div
              className="admin-locale-group"
              role="group"
              aria-label={t("nav.language")}
            >
              {LOCALE_OPTIONS.map((option) => {
                const isActive = locale === option.code;
                return (
                  <button
                    key={option.code}
                    type="button"
                    lang={option.code}
                    className={
                      isActive
                        ? "admin-locale-btn admin-locale-btn--active"
                        : "admin-locale-btn"
                    }
                    aria-pressed={isActive}
                    onClick={() => {
                      setLocale(option.code);
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="admin-topbar__back"
              aria-label={t("admin.backToStore")}
              onClick={handleNavigateStorefrontRequest}
            >
              <ArrowLeftIcon size={16} />
              <span className="admin-topbar__back-label">
                {t("admin.backToStore")}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="admin-workspace" data-surface="light">
        <div className="admin-header">
          <div className="admin-header__copy">
            {!isWideTopbar ? (
              <span
                className={headerStatusPillClass}
                role="status"
                aria-live="polite"
              >
                {statusPillText}
              </span>
            ) : null}
            <h1 className="admin-header__title">{t("admin.title")}</h1>
            <p className="admin-header__subtitle">{t("admin.subtitle")}</p>
          </div>

          {draft !== null ? (
            <div className="admin-header__actions">
              <button
                type="button"
                className={
                  hasUnsavedChanges
                    ? "admin-btn admin-btn--primary"
                    : "admin-btn admin-btn--secondary"
                }
                disabled={!hasUnsavedChanges}
                onClick={handleSaveDraft}
              >
                <CheckIcon size={16} />
                <span>{t("admin.saveDraft")}</span>
              </button>

              {isDraft ? (
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  disabled={isDiscarding}
                  onClick={() => {
                    setConfirmingLeave(false);
                    setConfirmingDiscard((current) => !current);
                  }}
                >
                  <RefreshIcon size={16} />
                  <span>{t("admin.discardDraft")}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {confirmingLeave && hasUnsavedChanges ? (
          <div className="admin-confirm-bar" role="alert">
            <p className="admin-confirm-bar__text">
              {t("admin.unsavedLeaveConfirm")}
            </p>
            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                onClick={() => {
                  setConfirmingLeave(false);
                  onNavigateStorefront();
                }}
              >
                {t("admin.leaveAnyway")}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => {
                  setConfirmingLeave(false);
                }}
              >
                {t("admin.stayEditing")}
              </button>
            </div>
          </div>
        ) : null}

        {confirmingDiscard && isDraft ? (
          <div className="admin-confirm-bar" role="alert">
            <p className="admin-confirm-bar__text">
              {t("admin.discardConfirm")}
            </p>
            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                disabled={isDiscarding}
                onClick={() => {
                  void handleHeaderConfirmDiscard();
                }}
              >
                {t("admin.discardDraft")}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={isDiscarding}
                onClick={() => {
                  setConfirmingDiscard(false);
                }}
              >
                {t("admin.catalog.cancel")}
              </button>
            </div>
          </div>
        ) : null}

        {banner ? (
          <StatusBanner
            tone={banner.tone}
            surface="light"
            message={banner.message}
            action={banner.action}
          />
        ) : null}

        {isLoading && draft === null ? (
          <main id="admin-main" className="admin-panel">
            <p className="admin-empty__text">{t("catalog.loading")}</p>
          </main>
        ) : error !== null && draft === null ? (
          <main id="admin-main">
            <StatusBanner
              tone="error"
              surface="light"
              message={`${t("catalog.errorTitle")}: ${error}`}
              action={{
                label: t("catalog.errorRetry"),
                onClick: () => {
                  void reload(false);
                },
              }}
            />
          </main>
        ) : draft !== null ? (
          <main id="admin-main" className="admin-layout">
            <nav className="admin-nav" aria-label={t("admin.title")}>
              <div className="admin-nav__list" role="tablist">
                {navTabs.map((tab, tabIndex) => {
                  const isSelected = activeSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(node) => {
                        tabRefs.current[tab.id] = node;
                      }}
                      id={`admin-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      aria-controls={`admin-panel-${tab.id}`}
                      className={
                        isSelected
                          ? "admin-nav__tab admin-nav__tab--active"
                          : "admin-nav__tab"
                      }
                      onClick={() => {
                        setActiveSection(tab.id);
                      }}
                      onKeyDown={(event) => {
                        handleTabKeyDown(event, tabIndex);
                      }}
                    >
                      <span className="admin-nav__tab-lead">
                        {renderNavIcon(tab.id)}
                        <span>{t(tab.labelKey)}</span>
                      </span>
                      {tab.count !== undefined ? (
                        <span className="admin-nav__count tabular-nums">
                          {tab.count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </nav>

            <section
              id={`admin-panel-${activeSection}`}
              role="tabpanel"
              aria-labelledby={`admin-tab-${activeSection}`}
            >
              {activeSection === "catalog" ? (
                <><AdminOrdersPanel /><ProductCatalogEditor
                  products={draft.products}
                  onChange={handleProductsChange}
                /></>
              ) : activeSection === "payments" ? (
                <PaymentMethodsEditor
                  paymentMethods={draft.paymentMethods}
                  onChange={handlePaymentsChange}
                />
              ) : activeSection === "settings" ? (
                <StoreSettingsPanel
                  name={draft.name}
                  whatsapp={draft.whatsapp}
                  logoUrl={draft.logoUrl}
                  backdropUrl={draft.backdropUrl}
                  usdRateDzd={draft.usdRateDzd}
                  announcement={draft.announcement}
                  onChange={handleSettingsChange}
                  backupData={draft}
                  onImportData={handleImportData}
                />
              ) : activeSection === "bans" ? (
                <BanListEditor
                  bannedIdentifiers={draft.bannedIdentifiers}
                  onChange={handleBansChange}
                />
              ) : (
                <PublishPanel
                  draft={draft}
                  isDraft={isDraft}
                  hasUnsavedChanges={hasUnsavedChanges}
                  onSaveDraft={handleSaveDraft}
                  onDiscardDraft={handleDiscardDraft}
                  onImportData={handleImportData}
                  onNavigateStorefront={handleNavigateStorefrontRequest}
                />
              )}
            </section>
          </main>
        ) : null}
      </div>
    </div>
  );
}
