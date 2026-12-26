import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
} from "react";
import {
  CloseIcon,
  ExternalLinkIcon,
  RefreshIcon,
  SmartphoneIcon,
  WhatsAppIcon,
} from "@/components/Icons";
import { StatusBanner } from "@/components/StatusBanner";
import { useStoreData } from "@/context/StoreDataContext";
import {
  filterProductsByCategory,
  getAvailableCategories,
} from "@/domain/catalog";
import type { CategoryFilter, Offer, PaymentMethod } from "@/domain/types";
import {
  buildWhatsAppGreetingUrl,
  normalizeWhatsAppNumber,
} from "@/domain/whatsapp";
import { useI18n } from "@/i18n/I18nContext";
import { CatalogHomeView } from "./CatalogHomeView";
import { CheckoutView } from "./CheckoutView";
import { GameDropView } from "./GameDropView";
import { TopNav } from "./TopNav";
import { patchCheckoutDraft, readCheckoutDraft } from "./storefrontUtils";
import "./StorefrontPage.css";

export type StorefrontView =
  | { kind: "home" }
  | { kind: "game"; productId: string }
  | { kind: "checkout"; productId: string; offerIndex: number };

export interface StorefrontPageProps {
  view: StorefrontView;
  transitioningProductId?: string | null | undefined;
  onNavigateHome: () => void;
  onSelectGame: (productId: string) => void;
  onProceedToCheckout: (productId: string, offerIndex: number) => void;
  onNavigateAdmin: () => void;
}

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  prompt: () => Promise<void>;
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

function detectIosNonStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const userAgent = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(userAgent);
  if (!isIos) {
    return false;
  }

  const navStandalone =
    "standalone" in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const displayStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;

  return !navStandalone && !displayStandalone;
}

interface StorefrontFooterProps {
  storeName: string;
  storeWhatsapp: string;
  paymentMethods: readonly PaymentMethod[];
  onNavigateAdmin: () => void;
}

function StorefrontFooter({
  storeName,
  storeWhatsapp,
  paymentMethods,
  onNavigateAdmin,
}: StorefrontFooterProps): ReactElement {
  const { t } = useI18n();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosHintVisible, setIsIosHintVisible] = useState<boolean>(
    detectIosNonStandalone,
  );
  const [isPwaDismissed, setIsPwaDismissed] = useState<boolean>(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event): void => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = (): void => {
      setDeferredPrompt(null);
      setIsIosHintVisible(false);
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

  const handleInstallClick = useCallback(async (): Promise<void> => {
    if (deferredPrompt === null) {
      return;
    }

    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const showPwaBar =
    !isPwaDismissed && (deferredPrompt !== null || isIosHintVisible);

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
                {deferredPrompt !== null
                  ? t("pwa.installDescription")
                  : t("pwa.iosHint")}
              </span>
            </p>
          </div>

          <div className="sf-pwa-bar__actions">
            {deferredPrompt !== null ? (
              <button
                type="button"
                className="sf-pwa-bar__install"
                onClick={() => {
                  void handleInstallClick();
                }}
              >
                {t("pwa.installButton")}
              </button>
            ) : null}
            <button
              type="button"
              className="sf-pwa-bar__dismiss"
              aria-label={t("pwa.dismiss")}
              onClick={() => {
                setIsPwaDismissed(true);
              }}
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
}: StorefrontPageProps): ReactElement {
  const { t } = useI18n();
  const {
    storeData,
    isDraft,
    isLoading,
    error,
    reload,
    discardLocalDraft,
  } = useStoreData();

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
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

  const filteredProducts = useMemo(() => {
    const byCategory = filterProductsByCategory(products, resolvedCategory);
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return byCategory;
    }
    return byCategory.filter(
      (product) =>
        product.name.toLowerCase().includes(query) ||
        product.publisher.toLowerCase().includes(query),
    );
  }, [products, resolvedCategory, searchQuery]);

  const viewProduct = useMemo(() => {
    if (view.kind === "home") {
      return null;
    }
    return products.find((product) => product.id === view.productId) ?? null;
  }, [products, view]);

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
    setSearchQuery("");
  }, []);

  const handleSelectGame = useCallback(
    (productId: string): void => {
      const nextProduct = products.find((item) => item.id === productId);
      const currentProduct =
        view.kind !== "home"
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
      setOfferSelection({ productId, offerIndex });
      patchCheckoutDraft({ productId, offerIndex });
      onProceedToCheckout(productId, offerIndex);
    },
    [onProceedToCheckout],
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

  const isEffectiveHomeView = view.kind === "home" || viewProduct === null;

  return (
    <div className="sf-shell">
      <a href="#main-content" className="skip-link">
        {t("nav.skipToContent")}
      </a>

      <TopNav
        storeName={storeData.name}
        logoUrl={storeData.logoUrl}
        categories={availableCategories}
        activeCategory={resolvedCategory}
        showCategoryFilter={isEffectiveHomeView}
        searchQuery={searchQuery}
        showSearch={isEffectiveHomeView}
        onSearchChange={setSearchQuery}
        onSelectCategory={handleSelectCategory}
        onNavigateHome={onNavigateHome}
        onNavigateAdmin={onNavigateAdmin}
      />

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
        {isEffectiveHomeView ? (
          <CatalogHomeView
            products={filteredProducts}
            backdropUrl={storeData.backdropUrl}
            transitioningProductId={transitioningProductId}
            isSearching={searchQuery.trim().length > 0}
            activeCategory={resolvedCategory}
            paymentMethods={storeData.paymentMethods}
            onSelectGame={handleSelectGame}
            onResetFilter={
              resolvedCategory !== "all" || searchQuery.trim().length > 0
                ? handleResetFilter
                : undefined
            }
          />
        ) : view.kind === "game" ? (
          <GameDropView
            product={viewProduct}
            products={products}
            selectedOfferIndex={resolvedGameOfferIndex}
            backdropUrl={storeData.backdropUrl}
            onNavigateHome={onNavigateHome}
            onSelectGame={handleSelectGame}
            onSelectOffer={handleSelectOffer}
            onProceedToCheckout={handleProceedToCheckout}
          />
        ) : (
          <CheckoutView
            product={viewProduct}
            offerIndex={view.offerIndex}
            paymentMethods={storeData.paymentMethods}
            usdRateDzd={storeData.usdRateDzd}
            bannedIdentifiers={storeData.bannedIdentifiers}
            storeWhatsapp={storeData.whatsapp}
            onChangePack={handleSelectGame}
          />
        )}
      </main>

      <FloatingWhatsAppButton
        storeWhatsapp={storeData.whatsapp}
        raised={!isEffectiveHomeView}
      />

      <StorefrontFooter
        storeName={storeData.name}
        storeWhatsapp={storeData.whatsapp}
        paymentMethods={storeData.paymentMethods}
        onNavigateAdmin={onNavigateAdmin}
      />
    </div>
  );
}
