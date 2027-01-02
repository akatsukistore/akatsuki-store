import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
} from "react";
import {
  BellIcon,
  GamepadIcon,
  ReceiptIcon,
  CloseIcon,
  ExternalLinkIcon,
  RefreshIcon,
  SmartphoneIcon,
  WhatsAppIcon,
} from "@/components/Icons";
import { StatusBanner } from "@/components/StatusBanner";
import { useStoreData } from "@/context/StoreDataContext";
import {
  countProductsByDelivery,
  countProductsBySection,
  filterProductsByCategory,
  filterProductsByDelivery,
  getAvailableCategories,
  isProductAvailable,
  sortProducts,
  type ProductSort,
} from "@/domain/catalog";
import { productMatchesSearch } from "@/domain/search";
import type {
  CategoryFilter,
  DeliveryFilter,
  Offer,
  PaymentMethod,
} from "@/domain/types";
import {
  buildWhatsAppGreetingUrl,
  normalizeWhatsAppNumber,
} from "@/domain/whatsapp";
import { useI18n } from "@/i18n/I18nContext";
import { CatalogHomeView } from "./CatalogHomeView";
import {
  addSavedOrder,
  clearSavedOrders,
  readFavoriteIds,
  readRecentIds,
  readSavedOrders,
  recordRecentId,
  removeSavedOrder,
  toggleFavoriteId,
  type SavedOrder,
} from "./customerActivity";
import { OrdersView } from "./OrdersView";
import {
  dismissAnnouncement,
  findNewProductIds,
  getNotificationSupport,
  isAnnouncementDismissed,
  readCatalogSnapshot,
  readNotificationsOptIn,
  resolveAnnouncementText,
  writeCatalogSnapshot,
  writeNotificationsOptIn,
} from "./storefrontFeatures";
import { usePwaInstall } from "./pwaInstall";
import { CheckoutView } from "./CheckoutView";
import { InfoPageView, type InfoPageKind } from "./InfoPageView";
import { GameDropView } from "./GameDropView";
import { TopNav } from "./TopNav";
import { patchCheckoutDraft, readCheckoutDraft } from "./storefrontUtils";
import "./StorefrontPage.css";

export type StorefrontView =
  | { kind: "home" }
  | { kind: "game"; productId: string }
  | { kind: "checkout"; productId: string; offerIndex: number }
  | { kind: "about" }
  | { kind: "policy" };

export interface StorefrontPageProps {
  view: StorefrontView;
  transitioningProductId?: string | null | undefined;
  onNavigateHome: () => void;
  onSelectGame: (productId: string) => void;
  onProceedToCheckout: (productId: string, offerIndex: number) => void;
  onNavigateAdmin: () => void;
  onNavigateInfo?: ((kind: InfoPageKind) => void) | undefined;
}

interface StorefrontFooterProps {
  storeName: string;
  storeWhatsapp: string;
  paymentMethods: readonly PaymentMethod[];
  onNavigateAdmin: () => void;
  showInstallBanner: boolean;
  isIos: boolean;
  onInstallClick: () => void;
  onDismissInstallBanner: () => void;
  onNavigateOrders: () => void;
  onNavigateInfo?: ((kind: InfoPageKind) => void) | undefined;
}

function StorefrontFooter({
  storeName,
  storeWhatsapp,
  paymentMethods,
  onNavigateAdmin,
  showInstallBanner,
  isIos,
  onInstallClick,
  onDismissInstallBanner,
  onNavigateOrders,
  onNavigateInfo,
}: StorefrontFooterProps): ReactElement {
  const { t } = useI18n();
  const showPwaBar = showInstallBanner;

  const normalizedSupportPhone = normalizeWhatsAppNumber(storeWhatsapp);
  const supportUrl = normalizedSupportPhone
    ? `https://wa.me/${normalizedSupportPhone}`
    : null;

  return (
    <footer className="sf-footer-wrap">
      {showPwaBar ? (
        <aside className="sf-pwa-bar" aria-label={t("pwa.installTitle")}>
          <div className="sf-pwa-bar__info">
            <span className="sf-pwa-bar__icon" aria-hidden="true">
              <SmartphoneIcon size={17} />
            </span>
            <p className="sf-pwa-bar__text">
              <strong className="sf-pwa-bar__title">
                {t("pwa.installTitle")}
              </strong>{" "}
              <span className="sf-pwa-bar__body">
                {isIos ? t("pwa.iosHint") : t("pwa.installDescription")}
              </span>
            </p>
          </div>

          <div className="sf-pwa-bar__actions">
            <button
              type="button"
              className="sf-pwa-bar__install"
              onClick={onInstallClick}
            >
              {t("pwa.installApp")}
            </button>
            <button
              type="button"
              className="sf-pwa-bar__dismiss"
              aria-label={t("pwa.dismiss")}
              onClick={onDismissInstallBanner}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </aside>
      ) : null}

      <div className="sf-footer">
        <div className="sf-footer__grid">
          <div className="sf-footer__col">
            <p className="sf-footer__brand ltr-value">{storeName}</p>
            <p className="sf-footer__rights">{t("footer.rights")}</p>
          </div>

          {paymentMethods.length > 0 ? (
            <div className="sf-footer__col">
              <p className="sf-footer__title">{t("footer.paymentsTitle")}</p>
              <ul className="sf-footer__payments">
                {paymentMethods.map((method) => (
                  <li key={method.id} className="sf-footer__pay-chip">
                    <span className="ltr-value">{method.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="sf-footer__col">
            <p className="sf-footer__title">{t("footer.contactTitle")}</p>
            <div className="sf-footer__links">
              {supportUrl ? (
                <a
                  href={supportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sf-footer__link"
                >
                  <span>{t("footer.whatsappDirect")}</span>
                  <ExternalLinkIcon size={14} />
                </a>
              ) : null}
              <button
                type="button"
                className="sf-footer__admin"
                onClick={onNavigateOrders}
              >
                {t("orders.title")}
              </button>
              {onNavigateInfo ? (
                <>
                  <button
                    type="button"
                    className="sf-footer__admin"
                    onClick={() => {
                      onNavigateInfo("about");
                    }}
                  >
                    {t("footer.about")}
                  </button>
                  <button
                    type="button"
                    className="sf-footer__admin"
                    onClick={() => {
                      onNavigateInfo("policy");
                    }}
                  >
                    {t("footer.policy")}
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="sf-footer__admin"
                onClick={onNavigateAdmin}
              >
                {t("footer.adminLink")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function InstallInstructionsModal({
  isIos,
  isBrave,
  onClose,
}: {
  isIos: boolean;
  isBrave: boolean;
  onClose: () => void;
}): ReactElement {
  const { t } = useI18n();
  const [linkCopied, setLinkCopied] = useState<boolean>(false);

  const handleCopyLink = useCallback(async (): Promise<void> => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      return;
    } catch {
      // Clipboard API unavailable: fall back to a temporary textarea.
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- clipboard fallback for older browsers
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setLinkCopied(true);
    } catch {
      setLinkCopied(false);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const steps = isBrave
    ? [t("pwa.braveStep1"), t("pwa.braveStep2"), t("pwa.braveStep3")]
    : isIos
      ? [t("pwa.iosStep1"), t("pwa.iosStep2"), t("pwa.iosStep3")]
      : [t("pwa.androidStep1"), t("pwa.androidStep2"), t("pwa.androidStep3")];

  return (
    <div
      className="sf-install-modal__overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="sf-install-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t("pwa.instructionsTitle")}
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="sf-install-modal__head">
          <span className="sf-pwa-bar__icon" aria-hidden="true">
            <SmartphoneIcon size={17} />
          </span>
          <h2 className="sf-install-modal__title">
            {t("pwa.instructionsTitle")}
          </h2>
          <button
            type="button"
            className="sf-pwa-bar__dismiss"
            aria-label={t("pwa.dismiss")}
            onClick={onClose}
          >
            <CloseIcon size={16} />
          </button>
        </div>
        {isBrave ? (
          <p className="sf-install-modal__notice" role="note">
            {t("pwa.braveNotice")}
          </p>
        ) : null}
        <ol className="sf-install-modal__steps">
          {steps.map((step, index) => (
            <li key={step} className="sf-install-modal__step">
              <span className="sf-install-modal__step-num" aria-hidden="true">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        {isBrave ? (
          <button
            type="button"
            className="sf-install-modal__copy"
            aria-live="polite"
            onClick={() => {
              void handleCopyLink();
            }}
          >
            {linkCopied ? t("pwa.linkCopied") : t("pwa.copyLink")}
          </button>
        ) : null}
        <button
          type="button"
          className="sf-install-modal__done"
          onClick={onClose}
        >
          {t("pwa.gotIt")}
        </button>
      </div>
    </div>
  );
}

function FloatingWhatsAppButton({
  storeWhatsapp,
  raised,
}: {
  storeWhatsapp: string;
  raised: boolean;
}): ReactElement | null {
  const { t } = useI18n();
  const url = buildWhatsAppGreetingUrl(storeWhatsapp, t("support.greeting"));
  if (!url) {
    return null;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={
        raised
          ? "sf-whatsapp-float sf-whatsapp-float--raised"
          : "sf-whatsapp-float"
      }
      aria-label={t("support.whatsappFloat")}
      title={t("support.whatsappFloat")}
    >
      <WhatsAppIcon size={28} />
    </a>
  );
}

interface OfferSelectionState {
  productId: string;
  offerIndex: number;
}

export function StorefrontPage({
  view,
  transitioningProductId,
  onNavigateHome,
  onSelectGame,
  onProceedToCheckout,
  onNavigateAdmin,
  onNavigateInfo,
}: StorefrontPageProps): ReactElement {
  const { locale, t } = useI18n();
  const pwaInstall = usePwaInstall();
  const handleInstallClick = useCallback((): void => {
    void pwaInstall.requestInstall();
  }, [pwaInstall]);
  const {
    storeData,
    isDraft,
    isLoading,
    error,
    reload,
    discardLocalDraft,
  } = useStoreData();

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryFilter>("all");
  const [favoriteIds, setFavoriteIds] = useState<string[]>(readFavoriteIds);
  const [recentIds, setRecentIds] = useState<string[]>(readRecentIds);
  const [savedOrders, setSavedOrders] =
    useState<SavedOrder[]>(readSavedOrders);
  const [showOrders, setShowOrders] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sort, setSort] = useState<ProductSort>("featured");
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [announcementDismissed, setAnnouncementDismissed] =
    useState<boolean>(false);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [notificationsOptIn, setNotificationsOptIn] = useState<boolean>(
    readNotificationsOptIn,
  );
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission | "unsupported">(() =>
      getNotificationSupport() === "supported"
        ? Notification.permission
        : "unsupported",
    );
  const [offerSelection, setOfferSelection] = useState<OfferSelectionState>(
    () => {
      const draft = readCheckoutDraft();
      return {
        productId: draft.productId ?? "",
        offerIndex: draft.offerIndex ?? 0,
      };
    },
  );

  const products = useMemo(() => storeData?.products ?? [], [storeData]);

  const availableCategories = getAvailableCategories();

  const resolvedCategory: CategoryFilter = availableCategories.includes(
    activeCategory,
  )
    ? activeCategory
    : "all";

  // Delivery chip counts reflect the current section/search/availability,
  // computed before the delivery filter itself is applied.
  const preDeliveryProducts = useMemo(() => {
    const byCategory = filterProductsByCategory(products, resolvedCategory);
    const searched = byCategory.filter((product) =>
      productMatchesSearch(product, searchQuery),
    );
    return availableOnly ? searched.filter(isProductAvailable) : searched;
  }, [products, resolvedCategory, searchQuery, availableOnly]);

  const deliveryCounts = useMemo(
    () => countProductsByDelivery(preDeliveryProducts),
    [preDeliveryProducts],
  );
  const sectionCounts = useMemo(
    () => countProductsBySection(products),
    [products],
  );

  const filteredProducts = useMemo(
    () =>
      sortProducts(
        filterProductsByDelivery(preDeliveryProducts, deliveryFilter),
        sort,
      ),
    [preDeliveryProducts, deliveryFilter, sort],
  );

  const viewProduct = useMemo(() => {
    if (view.kind !== "game" && view.kind !== "checkout") {
      return null;
    }
    return products.find((product) => product.id === view.productId) ?? null;
  }, [products, view]);

  const announcementText = resolveAnnouncementText(
    storeData?.announcement,
    locale,
  );
  const showAnnouncement =
    announcementText.length > 0 &&
    !announcementDismissed &&
    !isAnnouncementDismissed(announcementText);

  useEffect(() => {
    if (products.length === 0) {
      return;
    }
    const currentIds = products.map((product) => product.id);
    const previousIds = readCatalogSnapshot();
    const newIds = findNewProductIds(previousIds, currentIds);
    if (
      newIds.length > 0 &&
      notificationsOptIn &&
      getNotificationSupport() === "supported" &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification(t("notifications.newProducts"), {
          body: t("notifications.newProductsBody"),
          icon: "/assets/logo.jpg",
        });
      } catch {
        // Notification construction can fail on some mobile browsers.
      }
    }
    writeCatalogSnapshot(currentIds);
    // Run once per catalog load; t/notificationsOptIn read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  const handleEnableNotifications = useCallback(async (): Promise<void> => {
    if (getNotificationSupport() !== "supported") {
      setNotificationPermission("unsupported");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === "granted") {
        writeNotificationsOptIn(true);
        setNotificationsOptIn(true);
      }
    } catch {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (view.kind === "game" || view.kind === "checkout") {
      setRecentIds((prev) =>
        prev[0] === view.productId
          ? prev
          : recordRecentId(prev, view.productId),
      );
    }
  }, [view]);

  // Keep game-view offer selection synced when arriving from checkout
  useEffect(() => {
    if (view.kind === "checkout" && viewProduct !== null) {
      const safeIndex = viewProduct.offers[view.offerIndex]
        ? view.offerIndex
        : 0;
      setOfferSelection({
        productId: viewProduct.id,
        offerIndex: safeIndex,
      });
    }
  }, [view, viewProduct]);

  const resolvedGameOfferIndex = useMemo(() => {
    if (viewProduct === null || viewProduct.offers.length === 0) {
      return 0;
    }
    if (
      offerSelection.productId === viewProduct.id &&
      viewProduct.offers[offerSelection.offerIndex]
    ) {
      return offerSelection.offerIndex;
    }
    return 0;
  }, [offerSelection, viewProduct]);

  const handleSelectCategory = useCallback((category: CategoryFilter): void => {
    setActiveCategory(category);
  }, []);

  const handleResetFilter = useCallback((): void => {
    setActiveCategory("all");
    setDeliveryFilter("all");
    setSearchQuery("");
    setAvailableOnly(false);
  }, []);

  const handleToggleFavorite = useCallback((productId: string): void => {
    setFavoriteIds((prev) => toggleFavoriteId(prev, productId));
  }, []);

  const handleOrderSent = useCallback(
    (order: Omit<SavedOrder, "id" | "createdAt">): void => {
      setSavedOrders((prev) => addSavedOrder(prev, order));
    },
    [],
  );

  const handleReorder = useCallback(
    (order: SavedOrder): void => {
      const product = products.find((item) => item.id === order.productId);
      setShowOrders(false);
      if (!product) {
        onNavigateHome();
        return;
      }
      const offerIndex = product.offers.findIndex(
        (offer) => offer.id === order.offerId,
      );
      if (!isProductAvailable(product)) {
        onSelectGame(product.id);
      } else if (offerIndex >= 0) {
        setOfferSelection({ productId: product.id, offerIndex });
        patchCheckoutDraft({ productId: product.id, offerIndex });
        onProceedToCheckout(product.id, offerIndex);
      } else {
        onSelectGame(product.id);
      }
    },
    [onNavigateHome, onProceedToCheckout, onSelectGame, products],
  );

  const handleSelectGame = useCallback(
    (productId: string): void => {
      setShowOrders(false);
      setRecentIds((prev) => recordRecentId(prev, productId));
      const nextProduct = products.find((item) => item.id === productId);
      const currentProduct =
        view.kind === "game" || view.kind === "checkout"
          ? products.find((item) => item.id === view.productId)
          : products.find((item) => item.id === offerSelection.productId);

      const isSwitchingGame = offerSelection.productId !== productId;
      const isChangingFulfillment =
        currentProduct !== undefined &&
        nextProduct !== undefined &&
        currentProduct.fulfillmentType !== nextProduct.fulfillmentType;

      if (isSwitchingGame) {
        setOfferSelection({ productId, offerIndex: 0 });
        patchCheckoutDraft({
          productId,
          offerIndex: 0,
          ...(isChangingFulfillment ? { accountIdentifier: "" } : {}),
        });
      }

      onSelectGame(productId);
    },
    [offerSelection.productId, onSelectGame, products, view],
  );

  const handleSelectOffer = useCallback(
    (offer: Offer): void => {
      if (viewProduct === null) {
        return;
      }
      const nextIndex = viewProduct.offers.findIndex(
        (candidate) => candidate.id === offer.id,
      );
      const safeIndex = nextIndex >= 0 ? nextIndex : 0;
      setOfferSelection({ productId: viewProduct.id, offerIndex: safeIndex });
      patchCheckoutDraft({
        productId: viewProduct.id,
        offerIndex: safeIndex,
      });
    },
    [viewProduct],
  );

  const handleProceedToCheckout = useCallback(
    (productId: string, offerIndex: number): void => {
      const product = products.find((item) => item.id === productId);
      if (product && !isProductAvailable(product)) {
        onSelectGame(productId);
        return;
      }
      setOfferSelection({ productId, offerIndex });
      patchCheckoutDraft({ productId, offerIndex });
      onProceedToCheckout(productId, offerIndex);
    },
    [onProceedToCheckout, onSelectGame, products],
  );

  if (isLoading && storeData === null) {
    return (
      <div className="sf-shell">
        <a href="#main-content" className="skip-link">
          {t("nav.skipToContent")}
        </a>
        <TopNav
          storeName={t("brand.name")}
          logoUrl="/assets/logo.jpg"
          categories={[]}
          activeCategory="all"
          showCategoryFilter={false}
          searchQuery=""
          showSearch={false}
          onSearchChange={setSearchQuery}
          onSelectCategory={handleSelectCategory}
          onNavigateHome={onNavigateHome}
          onNavigateAdmin={onNavigateAdmin}
          showInstallButton={!pwaInstall.isInstalled}
          onInstallClick={handleInstallClick}
        />
        <main
          id="main-content"
          className="sf-main sf-main--loading"
          aria-busy="true"
        >
          <section className="sf-home-hero" aria-label={t("catalog.loading")}>
            <div className="sf-home-hero__inner">
              <div className="sf-skeleton sf-skeleton--title" />
              <div className="sf-skeleton sf-skeleton--tagline" />
            </div>
          </section>
          <section
            className="sf-catalog-stage"
            aria-label={t("catalog.loading")}
          >
            <div className="sf-catalog-stage__inner">
              <p className="sf-loading-label" role="status" aria-live="polite">
                {t("catalog.loading")}
              </p>
              <div className="sf-catalog-grid">
                <div className="sf-skeleton sf-skeleton--poster" />
                <div className="sf-skeleton sf-skeleton--poster" />
                <div className="sf-skeleton sf-skeleton--poster" />
                <div className="sf-skeleton sf-skeleton--poster" />
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (error !== null && storeData === null) {
    return (
      <div className="sf-shell">
        <a href="#main-content" className="skip-link">
          {t("nav.skipToContent")}
        </a>
        <TopNav
          storeName={t("brand.name")}
          logoUrl="/assets/logo.jpg"
          categories={[]}
          activeCategory="all"
          showCategoryFilter={false}
          searchQuery=""
          showSearch={false}
          onSearchChange={setSearchQuery}
          onSelectCategory={handleSelectCategory}
          onNavigateHome={onNavigateHome}
          onNavigateAdmin={onNavigateAdmin}
          showInstallButton={!pwaInstall.isInstalled}
          onInstallClick={handleInstallClick}
        />
        <main id="main-content" className="sf-error-stage">
          <div className="sf-error-card">
            <h1 className="sf-error-card__title">{t("catalog.errorTitle")}</h1>
            <StatusBanner tone="error" surface="dark" message={error} />
            <button
              type="button"
              className="sf-error-card__retry"
              onClick={() => {
                void reload();
              }}
            >
              <RefreshIcon size={16} />
              <span>{t("catalog.errorRetry")}</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (storeData === null) {
    return <div className="sf-shell" />;
  }

  const isInfoView = view.kind === "about" || view.kind === "policy";
  const isEffectiveHomeView =
    view.kind === "home" ||
    ((view.kind === "game" || view.kind === "checkout") &&
      viewProduct === null);

  return (
    <div className="sf-shell">
      <a href="#main-content" className="skip-link">
        {t("nav.skipToContent")}
      </a>

      <TopNav
        storeName={storeData.name}
        logoUrl={storeData.logoUrl}
        categories={availableCategories}
        categoryCounts={sectionCounts}
        activeCategory={resolvedCategory}
        showCategoryFilter={isEffectiveHomeView}
        searchQuery={searchQuery}
        showSearch={isEffectiveHomeView}
        onSearchChange={setSearchQuery}
        onSelectCategory={handleSelectCategory}
        onNavigateHome={() => {
          setShowOrders(false);
          onNavigateHome();
        }}
        onNavigateAdmin={onNavigateAdmin}
        showInstallButton={!pwaInstall.isInstalled}
        onInstallClick={handleInstallClick}
        onNavigateOrders={() => {
          setShowOrders(true);
          window.scrollTo({ top: 0, behavior: "auto" });
        }}
        ordersCount={savedOrders.length}
        onNotificationsClick={() => {
          setNotificationsOpen(true);
        }}
        notificationsEnabled={
          notificationsOptIn && notificationPermission === "granted"
        }
        searchSuggestions={products}
        onSelectSuggestion={(productId) => {
          setSearchQuery("");
          handleSelectGame(productId);
        }}
      />

      {showAnnouncement ? (
        <div className="sf-announcement" role="note">
          <p className="sf-announcement__text">{announcementText}</p>
          <button
            type="button"
            className="sf-announcement__dismiss"
            aria-label={t("announcement.dismiss")}
            onClick={() => {
              dismissAnnouncement(announcementText);
              setAnnouncementDismissed(true);
            }}
          >
            <CloseIcon size={15} />
          </button>
        </div>
      ) : null}

      {isDraft ? (
        <div className="sf-draft-strip">
          <StatusBanner
            tone="warning"
            surface="dark"
            message={t("catalog.draftBanner")}
            action={{
              label: t("footer.adminLink"),
              onClick: onNavigateAdmin,
            }}
          />
          <button
            type="button"
            className="sf-draft-strip__reset"
            onClick={() => {
              void discardLocalDraft();
            }}
          >
            {t("catalog.draftReset")}
          </button>
        </div>
      ) : null}

      <main id="main-content" className="sf-main">
        {showOrders ? (
          <OrdersView
            orders={savedOrders}
            products={products}
            onNavigateHome={() => {
              setShowOrders(false);
              onNavigateHome();
            }}
            onReorder={handleReorder}
            onDeleteOrder={(orderId) => {
              setSavedOrders((prev) => removeSavedOrder(prev, orderId));
            }}
            onClearOrders={() => {
              setSavedOrders(clearSavedOrders());
            }}
          />
        ) : isInfoView ? (
          <InfoPageView
            kind={view.kind}
            storeName={storeData.name}
            storeWhatsapp={storeData.whatsapp}
            paymentMethods={storeData.paymentMethods}
            onNavigateHome={onNavigateHome}
            onNavigateInfo={onNavigateInfo}
          />
        ) : isEffectiveHomeView ? (
          <CatalogHomeView
            products={filteredProducts}
            allProducts={products}
            sort={sort}
            onSortChange={setSort}
            availableOnly={availableOnly}
            onAvailableOnlyChange={setAvailableOnly}
            backdropUrl={storeData.backdropUrl}
            transitioningProductId={transitioningProductId}
            isSearching={searchQuery.trim().length > 0}
            activeCategory={resolvedCategory}
            deliveryFilter={deliveryFilter}
            onDeliveryFilterChange={setDeliveryFilter}
            deliveryCounts={deliveryCounts}
            resetKey={`${resolvedCategory}|${deliveryFilter}|${searchQuery}|${availableOnly ? "available" : "all"}|${sort}`}
            paymentMethods={storeData.paymentMethods}
            onSelectGame={handleSelectGame}
            onResetFilter={
              resolvedCategory !== "all" ||
              deliveryFilter !== "all" ||
              searchQuery.trim().length > 0 ||
              availableOnly
                ? handleResetFilter
                : undefined
            }
            favoriteIds={favoriteIds}
            recentIds={recentIds}
            onToggleFavorite={handleToggleFavorite}
            onQuickOrder={handleProceedToCheckout}
          />
        ) : view.kind === "game" && viewProduct !== null ? (
          <GameDropView
            product={viewProduct}
            products={products}
            selectedOfferIndex={resolvedGameOfferIndex}
            backdropUrl={storeData.backdropUrl}
            onNavigateHome={onNavigateHome}
            onSelectGame={handleSelectGame}
            onSelectOffer={handleSelectOffer}
            onProceedToCheckout={handleProceedToCheckout}
            isFavorite={favoriteIds.includes(viewProduct.id)}
            onToggleFavorite={handleToggleFavorite}
          />
        ) : view.kind === "checkout" && viewProduct !== null ? (
          <CheckoutView
            product={viewProduct}
            offerIndex={view.offerIndex}
            paymentMethods={storeData.paymentMethods}
            usdRateDzd={storeData.usdRateDzd}
            bannedIdentifiers={storeData.bannedIdentifiers}
            storeWhatsapp={storeData.whatsapp}
            onChangePack={handleSelectGame}
            onOrderSent={handleOrderSent}
          />
        ) : null}
      </main>

      <FloatingWhatsAppButton
        storeWhatsapp={storeData.whatsapp}
        raised={!isEffectiveHomeView}
      />

      <nav className="sf-bottom-nav" aria-label={t("nav.home")}>
        <button type="button" onClick={() => { setShowOrders(false); onNavigateHome(); }}>
          <GamepadIcon size={20} /><span>{t("nav.home")}</span>
        </button>
        <button type="button" onClick={() => { setShowOrders(true); window.scrollTo({ top: 0 }); }}>
          <ReceiptIcon size={20} /><span>{t("nav.orders")}</span>
        </button>
        <a href={buildWhatsAppGreetingUrl(storeData.whatsapp, t("support.greeting"))} target="_blank" rel="noreferrer">
          <WhatsAppIcon size={20} /><span>{t("nav.support")}</span>
        </a>
      </nav>

      <StorefrontFooter
        storeName={storeData.name}
        storeWhatsapp={storeData.whatsapp}
        paymentMethods={storeData.paymentMethods}
        onNavigateAdmin={onNavigateAdmin}
        showInstallBanner={pwaInstall.showBanner}
        isIos={pwaInstall.isIos}
        onInstallClick={handleInstallClick}
        onDismissInstallBanner={pwaInstall.dismissBanner}
        onNavigateOrders={() => {
          setShowOrders(true);
          window.scrollTo({ top: 0, behavior: "auto" });
        }}
        onNavigateInfo={
          onNavigateInfo
            ? (kind) => {
                setShowOrders(false);
                onNavigateInfo(kind);
              }
            : undefined
        }
      />

      {notificationsOpen ? (
        <div
          className="sf-install-modal__overlay"
          role="presentation"
          onClick={() => {
            setNotificationsOpen(false);
          }}
        >
          <div
            className="sf-install-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("notifications.title")}
            onClick={(event) => {
              event.stopPropagation();
            }}
          >
            <div className="sf-install-modal__head">
              <span className="sf-pwa-bar__icon" aria-hidden="true">
                <BellIcon size={17} />
              </span>
              <h2 className="sf-install-modal__title">
                {t("notifications.title")}
              </h2>
              <button
                type="button"
                className="sf-pwa-bar__dismiss"
                aria-label={t("pwa.dismiss")}
                onClick={() => {
                  setNotificationsOpen(false);
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <p className="sf-install-modal__notice" role="note">
              {notificationPermission === "unsupported"
                ? t("notifications.unsupported")
                : notificationPermission === "denied"
                  ? t("notifications.denied")
                  : t("notifications.body")}
            </p>
            {notificationPermission !== "unsupported" &&
            notificationPermission !== "denied" ? (
              <button
                type="button"
                className="sf-install-modal__done"
                disabled={
                  notificationsOptIn &&
                  notificationPermission === "granted"
                }
                onClick={() => {
                  void handleEnableNotifications();
                }}
              >
                {notificationsOptIn &&
                notificationPermission === "granted"
                  ? t("notifications.enabled")
                  : t("notifications.enable")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {pwaInstall.instructionsOpen ? (
        <InstallInstructionsModal
          isIos={pwaInstall.isIos}
          isBrave={pwaInstall.isBrave}
          onClose={pwaInstall.closeInstructions}
        />
      ) : null}
    </div>
  );
}
