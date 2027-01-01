import { useState, type CSSProperties, type ReactElement } from "react";
import {
  ChevronDownIcon,
  ClockIcon,
  GamepadIcon,
  GiftIcon,
  HeartIcon,
  HelpCircleIcon,
  LayersIcon,
  LiveIcon,
  MailIcon,
  MessageIcon,
  SearchIcon,
  PackageCheckIcon,
  ShieldCheckIcon,
  StarIcon,
  UserIdIcon,
  ZapIcon,
} from "@/components/Icons";
import {
  CATALOG_PAGE_SIZE,
  countProductsBySection,
  getBestDiscountPercent,
  getLowestPriceLabel,
  getVisibleCatalogProducts,
  groupProductsBySection,
  isProductAvailable,
  sanitizeAssetUrl,
  type ProductSort,
} from "@/domain/catalog";
import type {
  CategoryFilter,
  DeliveryFilter,
  PaymentMethod,
  Product,
  ProductSection,
} from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";
import { collectHighlightOffers } from "@/domain/quickView";
import { DeliveryBadge } from "./DeliveryBadge";
import { QuickViewSheet } from "./QuickViewSheet";
import { isLatinLeading } from "./storefrontUtils";

export interface CatalogHomeViewProps {
  products: readonly Product[];
  backdropUrl?: string | undefined;
  transitioningProductId?: string | null | undefined;
  isSearching?: boolean | undefined;
  activeCategory?: CategoryFilter | undefined;
  deliveryFilter?: DeliveryFilter | undefined;
  onDeliveryFilterChange?: ((filter: DeliveryFilter) => void) | undefined;
  deliveryCounts?: Readonly<Record<DeliveryFilter, number>> | undefined;
  /** Changes whenever filter/search/sort changes; resets pagination. */
  resetKey?: string | undefined;
  paymentMethods?: readonly PaymentMethod[] | undefined;
  onSelectGame: (productId: string) => void;
  onResetFilter?: (() => void) | undefined;
  allProducts?: readonly Product[] | undefined;
  sort?: ProductSort | undefined;
  onSortChange?: ((sort: ProductSort) => void) | undefined;
  availableOnly?: boolean | undefined;
  onAvailableOnlyChange?: ((value: boolean) => void) | undefined;
  favoriteIds?: readonly string[] | undefined;
  recentIds?: readonly string[] | undefined;
  onToggleFavorite?: ((productId: string) => void) | undefined;
  onQuickOrder?: ((productId: string, offerIndex: number) => void) | undefined;
}

type ViewTransitionStyle = CSSProperties & {
  viewTransitionName?: string | undefined;
};

const DELIVERY_FILTERS: readonly {
  value: DeliveryFilter;
  labelKey: TranslationKey;
  Icon: (props: { size?: number }) => ReactElement;
}[] = [
  { value: "all", labelKey: "catalog.filterAll", Icon: LayersIcon },
  { value: "direct", labelKey: "catalog.deliveryFilterDirect", Icon: ZapIcon },
  { value: "email-code", labelKey: "catalog.deliveryFilterEmail", Icon: MailIcon },
];

/** Icon rail cap so a several-hundred-product catalog stays light. */
const ICON_RAIL_LIMIT = 24;

const SECTION_LABEL_KEYS: Readonly<Record<ProductSection, TranslationKey>> = {
  games: "catalog.sectionGames",
  live: "catalog.sectionLive",
  cards: "catalog.sectionCards",
};

function SectionIcon({ section }: { section: ProductSection }): ReactElement {
  if (section === "live") {
    return <LiveIcon size={18} />;
  }
  if (section === "cards") {
    return <GiftIcon size={18} />;
  }
  return <GamepadIcon size={18} />;
}

interface ProductCardProps {
  product: Product;
  isTransitionTarget: boolean;
  eager: boolean;
  isFavorite: boolean;
  onSelectGame: (productId: string) => void;
  onToggleFavorite?: ((productId: string) => void) | undefined;
  onQuickView?: ((product: Product) => void) | undefined;
}

function ProductCard({
  product,
  isTransitionTarget,
  eager,
  isFavorite,
  onSelectGame,
  onToggleFavorite,
  onQuickView,
}: ProductCardProps): ReactElement {
  const { t } = useI18n();
  const safeCoverUrl = sanitizeAssetUrl(product.imageUrl);
  const lowestPrice = getLowestPriceLabel(product.offers);
  const discountPercent = getBestDiscountPercent(product.offers);
  const available = isProductAvailable(product);
  const isNameLatin = isLatinLeading(product.name);
  const isPublisherLatin = isLatinLeading(product.publisher);
  const mediaStyle: ViewTransitionStyle | undefined = isTransitionTarget
    ? { viewTransitionName: "active-game-cover" }
    : undefined;

  return (
    <div
      className={
        available
          ? "sf-poster-card"
          : "sf-poster-card sf-poster-card--unavailable"
      }
    >
      <button
        type="button"
        className="sf-poster-card__main"
        onClick={() => {
          onSelectGame(product.id);
        }}
      >
      <span className="sf-poster-card__media" style={mediaStyle}>
        {safeCoverUrl ? (
          <img
            src={safeCoverUrl}
            alt={product.name}
            className="sf-poster-card__img"
            width={400}
            height={400}
            fetchPriority={eager ? "high" : undefined}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
          />
        ) : (
          <span className="sf-poster-card__placeholder" aria-hidden="true" />
        )}
        <DeliveryBadge product={product} className="sf-poster-card__badge" />
        {product.featured && available ? (
          <span className="sf-poster-card__featured-badge">
            <StarIcon size={12} />
            <span>{t("catalog.featuredBadge")}</span>
          </span>
        ) : null}
        {!available ? (
          <span className="sf-poster-card__unavailable-badge">
            {t("catalog.unavailableBadge")}
          </span>
        ) : null}
        {available && discountPercent !== null ? (
          <span className="sf-poster-card__discount-badge tabular-nums">
            {t("catalog.discountBadge", { percent: discountPercent })}
          </span>
        ) : null}
      </span>

      <span className="sf-poster-card__body">
        <span className="sf-poster-card__head">
          <span className="sf-poster-card__title">
            {isNameLatin ? (
              <span className="ltr-value">{product.name}</span>
            ) : (
              product.name
            )}
          </span>
          <span className="sf-poster-card__publisher">
            {isPublisherLatin ? (
              <span className="ltr-value">{product.publisher}</span>
            ) : (
              product.publisher
            )}
          </span>
        </span>

        <span className="sf-poster-card__meta">
          {lowestPrice ? (
            <span className="sf-poster-card__price tabular-nums">
              {t("catalog.startingFrom", { price: lowestPrice })}
            </span>
          ) : null}
          <span className="sf-poster-card__offers tabular-nums">
            {t("catalog.offersCount", { count: product.offers.length })}
          </span>
        </span>
      </span>
      </button>
      {onQuickView ? (
        <button
          type="button"
          className="sf-quickview-btn"
          aria-label={t("quickView.open", { product: product.name })}
          onClick={() => {
            onQuickView(product);
          }}
        >
          <ZapIcon size={15} />
          <span>{t("quickView.title")}</span>
        </button>
      ) : null}
      {onToggleFavorite ? (
        <button
          type="button"
          className={
            isFavorite
              ? "sf-favorite-btn sf-favorite-btn--active"
              : "sf-favorite-btn"
          }
          aria-pressed={isFavorite}
          aria-label={t(
            isFavorite
              ? "catalog.removeFavorite"
              : "catalog.addFavorite",
            { product: product.name },
          )}
          onClick={() => {
            onToggleFavorite(product.id);
          }}
        >
          <HeartIcon size={17} />
        </button>
      ) : null}
    </div>
  );
}

const HOW_STEPS: readonly {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  Icon: (props: { size?: number }) => ReactElement;
}[] = [
  { titleKey: "home.howStep1Title", bodyKey: "home.howStep1Body", Icon: GamepadIcon },
  { titleKey: "home.howStep2Title", bodyKey: "home.howStep2Body", Icon: LayersIcon },
  { titleKey: "home.howStep3Title", bodyKey: "home.howStep3Body", Icon: UserIdIcon },
  { titleKey: "home.howStep4Title", bodyKey: "home.howStep4Body", Icon: PackageCheckIcon },
];

function HowToTopUp(): ReactElement {
  const { t } = useI18n();
  return (
    <section className="sf-home-block" aria-labelledby="sf-how-heading">
      <div className="sf-catalog-head">
        <h2 id="sf-how-heading" className="sf-catalog-head__title">
          {t("home.howTitle")}
        </h2>
      </div>
      <ol className="sf-how-grid">
        {HOW_STEPS.map((step, index) => (
          <li key={step.titleKey} className="sf-how-card">
            <span className="sf-how-card__top">
              <span className="sf-step-circle" aria-hidden="true">
                {index + 1}
              </span>
              <span className="sf-how-card__icon" aria-hidden="true">
                <step.Icon size={22} />
              </span>
            </span>
            <h3 className="sf-how-card__title">{t(step.titleKey)}</h3>
            <p className="sf-how-card__body">{t(step.bodyKey)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FAQ_ITEMS: readonly { qKey: TranslationKey; aKey: TranslationKey }[] = [
  { qKey: "faq.q1", aKey: "faq.a1" },
  { qKey: "faq.q2", aKey: "faq.a2" },
  { qKey: "faq.q3", aKey: "faq.a3" },
  { qKey: "faq.q4", aKey: "faq.a4" },
  { qKey: "faq.q5", aKey: "faq.a5" },
];

function FaqSection({
  paymentMethods,
}: {
  paymentMethods: readonly PaymentMethod[];
}): ReactElement {
  const { t } = useI18n();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const methodsLabel = paymentMethods.map((method) => method.name).join(", ");

  return (
    <section className="sf-home-block" aria-labelledby="sf-faq-heading">
      <div className="sf-catalog-head">
        <h2 id="sf-faq-heading" className="sf-catalog-head__title">
          {t("faq.title")}
        </h2>
        <span className="sf-catalog-head__count" aria-hidden="true">
          <HelpCircleIcon size={16} />
        </span>
      </div>
      <div className="sf-faq-list">
        {FAQ_ITEMS.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `sf-faq-panel-${index}`;
          const buttonId = `sf-faq-button-${index}`;
          return (
            <div
              key={item.qKey}
              className={isOpen ? "sf-faq-item sf-faq-item--open" : "sf-faq-item"}
            >
              <h3 className="sf-faq-item__heading">
                <button
                  type="button"
                  id={buttonId}
                  className="sf-faq-item__btn"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => {
                    setOpenIndex(isOpen ? null : index);
                  }}
                >
                  <span>{t(item.qKey)}</span>
                  <ChevronDownIcon size={18} className="sf-faq-item__chevron" />
                </button>
              </h3>
              {isOpen ? (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="sf-faq-item__panel"
                >
                  <p>{t(item.aKey, { methods: methodsLabel })}</p>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CatalogHomeView({
  products,
  allProducts,
  sort = "featured",
  onSortChange,
  availableOnly = false,
  onAvailableOnlyChange,
  backdropUrl,
  transitioningProductId,
  isSearching = false,
  activeCategory = "all",
  deliveryFilter = "all",
  onDeliveryFilterChange,
  deliveryCounts,
  resetKey = "",
  paymentMethods = [],
  onSelectGame,
  onResetFilter,
  favoriteIds = [],
  recentIds = [],
  onToggleFavorite,
  onQuickOrder,
}: CatalogHomeViewProps): ReactElement {
  const { t } = useI18n();
  const [quickView, setQuickView] = useState<{
    product: Product;
    offerIndex: number;
  } | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(CATALOG_PAGE_SIZE);
  const [prevResetKey, setPrevResetKey] = useState<string>(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setVisibleCount(CATALOG_PAGE_SIZE);
  }
  const safeBackdropUrl = backdropUrl ? sanitizeAssetUrl(backdropUrl) : "";
  const showExtras =
    activeCategory === "all" && !isSearching && deliveryFilter === "all";
  const featuredProducts = showExtras
    ? products
        .filter((product) => product.featured && isProductAvailable(product))
        .slice(0, 12)
    : [];
  const rowSource = allProducts ?? products;
  const favoriteProducts = showExtras
    ? favoriteIds
        .map((id) => rowSource.find((product) => product.id === id))
        .filter((product): product is Product => product !== undefined)
    : [];
  const recentProducts = showExtras
    ? recentIds
        .map((id) => rowSource.find((product) => product.id === id))
        .filter((product): product is Product => product !== undefined)
    : [];
  const visibleProducts = getVisibleCatalogProducts(products, visibleCount);
  const sectionGroups = groupProductsBySection(visibleProducts);
  const sectionTotals = countProductsBySection(products);
  const remainingCount = products.length - visibleProducts.length;
  const iconRailProducts = [
    ...rowSource.filter((product) => product.featured),
    ...rowSource.filter((product) => !product.featured),
  ].slice(0, ICON_RAIL_LIMIT);
  const highlightOffers = showExtras ? collectHighlightOffers(rowSource) : [];

  const renderCard = (
    product: Product,
    tagTransition = false,
    eager = false,
  ): ReactElement => (
    <ProductCard
      key={product.id}
      product={product}
      isTransitionTarget={tagTransition && product.id === transitioningProductId}
      eager={eager}
      isFavorite={favoriteIds.includes(product.id)}
      onSelectGame={onSelectGame}
      onToggleFavorite={onToggleFavorite}
      onQuickView={
        onQuickOrder
          ? (product) => {
              setQuickView({ product, offerIndex: 0 });
            }
          : undefined
      }
    />
  );

  return (
    <div className="sf-home">
      <section className="sf-home-hero" aria-labelledby="sf-home-heading">
        <div className="sf-home-hero__banner">
          {safeBackdropUrl ? (
            <img
              src={safeBackdropUrl}
              alt=""
              aria-hidden="true"
              className="sf-backdrop-img"
              decoding="async"
            />
          ) : null}

          <div className="sf-home-hero__inner">
            <h1 id="sf-home-heading" className="sf-home-hero__title">
              {t("home.browseTitle")}
            </h1>
            <p className="sf-home-hero__tagline">{t("home.tagline")}</p>
            <ul className="sf-hero-chips">
              <li className="sf-hero-chip">
                <ZapIcon size={15} />
                <span>{t("home.trustFast")}</span>
              </li>
              <li className="sf-hero-chip">
                <ShieldCheckIcon size={15} />
                <span>{t("home.trustSafe")}</span>
              </li>
              <li className="sf-hero-chip">
                <MessageIcon size={15} />
                <span>{t("home.trustSupport")}</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {showExtras && onQuickOrder && rowSource.length > 0 ? (
        <section className="sf-icon-rail-block" aria-labelledby="sf-icon-rail-heading">
          <h2 id="sf-icon-rail-heading" className="sf-icon-rail__title">
            {t("home.iconRailTitle")}
          </h2>
          <div className="sf-icon-rail">
            {iconRailProducts.map((product) => {
              const iconUrl = sanitizeAssetUrl(product.imageUrl);
              const available = isProductAvailable(product);
              return (
                <button
                  key={product.id}
                  type="button"
                  className={
                    available
                      ? "sf-icon-tile"
                      : "sf-icon-tile sf-icon-tile--unavailable"
                  }
                  aria-label={
                    available
                      ? t("quickView.open", { product: product.name })
                      : `${t("quickView.open", { product: product.name })} — ${t("catalog.unavailableBadge")}`
                  }
                  onClick={() => {
                    setQuickView({ product, offerIndex: 0 });
                  }}
                >
                  <span className="sf-icon-tile__img-wrap">
                    {iconUrl ? (
                      <img src={iconUrl} alt="" aria-hidden="true" className="sf-icon-tile__img" width={64} height={64} loading="lazy" decoding="async" />
                    ) : (
                      <span className="sf-icon-tile__placeholder" aria-hidden="true" />
                    )}
                    {product.featured && available ? (
                      <span className="sf-icon-tile__star" aria-hidden="true"><StarIcon size={11} /></span>
                    ) : null}
                  </span>
                  <span className="sf-icon-tile__name ltr-value">{product.name}</span>
                  {!available ? (
                    <span className="sf-icon-tile__unavailable">
                      {t("catalog.unavailableBadge")}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {showExtras && onQuickOrder && highlightOffers.length > 0 ? (
        <section className="sf-offers-block" aria-labelledby="sf-offers-heading">
          <div className="sf-catalog-head">
            <h2 id="sf-offers-heading" className="sf-catalog-head__title sf-catalog-head__title--icon">
              <span className="sf-catalog-head__icon" aria-hidden="true"><ZapIcon size={18} /></span>
              <span>{t("home.offersTitle")}</span>
            </h2>
          </div>
          <p className="sf-offers-hint">{t("home.offersHint")}</p>
          <div className="sf-offers-row">
            {highlightOffers.map(({ product, offer, offerIndex, discountPercent }) => {
              const iconUrl = sanitizeAssetUrl(product.imageUrl);
              return (
                <button
                  key={`${product.id}-${offer.id}`}
                  type="button"
                  className="sf-offer-card"
                  aria-label={t("quickView.open", { product: product.name })}
                  onClick={() => {
                    setQuickView({ product, offerIndex });
                  }}
                >
                  {iconUrl ? (
                    <img src={iconUrl} alt="" aria-hidden="true" className="sf-offer-card__img" width={48} height={48} loading="lazy" decoding="async" />
                  ) : null}
                  <span className="sf-offer-card__body">
                    <span className="sf-offer-card__product ltr-value">{product.name}</span>
                    <span className="sf-offer-card__label ltr-value">{offer.label}</span>
                    <span className="sf-offer-card__price tabular-nums">
                      {offer.price}
                      {offer.compareAtPrice && discountPercent !== null ? (
                        <s className="sf-offer-card__compare">{offer.compareAtPrice}</s>
                      ) : null}
                    </span>
                  </span>
                  {discountPercent !== null ? (
                    <span className="sf-offer-card__discount tabular-nums">
                      {t("catalog.discountBadge", { percent: discountPercent })}
                    </span>
                  ) : product.featured ? (
                    <span className="sf-offer-card__featured">
                      <StarIcon size={11} />
                      <span>{t("catalog.featuredBadge")}</span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="sf-catalog-stage" aria-label={t("catalog.title")}>
        <div className="sf-catalog-stage__inner">
          {onDeliveryFilterChange ? (
            <div
              className="sf-delivery-filters"
              role="group"
              aria-label={t("catalog.deliveryFilterLabel")}
            >
              {DELIVERY_FILTERS.map(({ value, labelKey, Icon }) => {
                const isActive = deliveryFilter === value;
                return (
                  <button
                    key={value}
                    type="button"
                    className={
                      isActive
                        ? "sf-delivery-chip sf-delivery-chip--active"
                        : "sf-delivery-chip"
                    }
                    aria-pressed={isActive}
                    onClick={() => {
                      onDeliveryFilterChange(value);
                    }}
                  >
                    <Icon size={15} />
                    <span>{t(labelKey)}</span>
                    {deliveryCounts ? (
                      <span className="sf-delivery-chip__count tabular-nums">
                        {deliveryCounts[value]}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          {onSortChange || onAvailableOnlyChange ? (
            <div className="sf-catalog-controls">
              {onSortChange ? (
                <label className="sf-sort-control">
                  <span className="sf-sort-control__label">
                    {t("catalog.sortLabel")}
                  </span>
                  <span className="sf-sort-control__wrap">
                    <select
                      className="sf-sort-control__select"
                      value={sort}
                      aria-label={t("catalog.sortLabel")}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (
                          value === "featured" ||
                          value === "priceAsc" ||
                          value === "priceDesc"
                        ) {
                          onSortChange(value);
                        }
                      }}
                    >
                      <option value="featured">
                        {t("catalog.sortFeatured")}
                      </option>
                      <option value="priceAsc">
                        {t("catalog.sortPriceAsc")}
                      </option>
                      <option value="priceDesc">
                        {t("catalog.sortPriceDesc")}
                      </option>
                    </select>
                    <ChevronDownIcon
                      size={15}
                      className="sf-sort-control__icon"
                    />
                  </span>
                </label>
              ) : null}
              {onAvailableOnlyChange ? (
                <button
                  type="button"
                  className={
                    availableOnly
                      ? "sf-available-toggle sf-available-toggle--active"
                      : "sf-available-toggle"
                  }
                  aria-pressed={availableOnly}
                  onClick={() => {
                    onAvailableOnlyChange(!availableOnly);
                  }}
                >
                  <span
                    className="sf-available-toggle__dot"
                    aria-hidden="true"
                  />
                  <span>{t("catalog.availableOnly")}</span>
                </button>
              ) : null}
            </div>
          ) : null}
          {favoriteProducts.length > 0 ? (
            <section
              className="sf-home-block"
              aria-labelledby="sf-favorites-heading"
            >
              <div className="sf-catalog-head">
                <h2
                  id="sf-favorites-heading"
                  className="sf-catalog-head__title sf-catalog-head__title--icon"
                >
                  <span className="sf-catalog-head__icon" aria-hidden="true">
                    <HeartIcon size={18} />
                  </span>
                  <span>{t("catalog.favoritesTitle")}</span>
                </h2>
                <span className="sf-catalog-head__count tabular-nums">
                  {t("catalog.productsCount", {
                    count: favoriteProducts.length,
                  })}
                </span>
              </div>
              <div className="sf-featured-row">
                {favoriteProducts.map((product) => renderCard(product))}
              </div>
            </section>
          ) : null}

          {recentProducts.length > 0 ? (
            <section
              className="sf-home-block"
              aria-labelledby="sf-recent-heading"
            >
              <div className="sf-catalog-head">
                <h2
                  id="sf-recent-heading"
                  className="sf-catalog-head__title sf-catalog-head__title--icon"
                >
                  <span className="sf-catalog-head__icon" aria-hidden="true">
                    <ClockIcon size={18} />
                  </span>
                  <span>{t("catalog.recentTitle")}</span>
                </h2>
                <span className="sf-catalog-head__count tabular-nums">
                  {t("catalog.productsCount", {
                    count: recentProducts.length,
                  })}
                </span>
              </div>
              <div className="sf-featured-row">
                {recentProducts.map((product) => renderCard(product))}
              </div>
            </section>
          ) : null}

          {featuredProducts.length > 0 ? (
            <section
              className="sf-home-block"
              aria-labelledby="sf-featured-heading"
            >
              <div className="sf-catalog-head">
                <h2 id="sf-featured-heading" className="sf-catalog-head__title">
                  {t("catalog.featuredTitle")}
                </h2>
                <span className="sf-catalog-head__count tabular-nums">
                  {t("catalog.productsCount", {
                    count: featuredProducts.length,
                  })}
                </span>
              </div>
              <div className="sf-featured-row">
                {featuredProducts.map((product) => renderCard(product))}
              </div>
            </section>
          ) : null}

          {products.length > 0 ? (
            sectionGroups.map((group, groupIndex) => (
              <section
                key={group.section}
                className="sf-home-block"
                aria-labelledby={`sf-section-${group.section}-heading`}
              >
                <div className="sf-catalog-head">
                  <h2
                    id={`sf-section-${group.section}-heading`}
                    className="sf-catalog-head__title sf-catalog-head__title--icon"
                  >
                    <span className="sf-catalog-head__icon" aria-hidden="true">
                      <SectionIcon section={group.section} />
                    </span>
                    <span>{t(SECTION_LABEL_KEYS[group.section])}</span>
                  </h2>
                  <span className="sf-catalog-head__count tabular-nums">
                    {t("catalog.productsCount", {
                      count: sectionTotals[group.section],
                    })}
                  </span>
                </div>
                <div className="sf-catalog-grid">
                  {group.products.map((product, index) =>
                    renderCard(product, true, groupIndex === 0 && index < 2),
                  )}
                </div>
              </section>
            ))
          ) : (
            <div className="sf-empty-sheet">
              <span className="sf-empty-sheet__icon" aria-hidden="true">
                <SearchIcon size={26} />
              </span>
              <p className="sf-empty-sheet__text">
                {isSearching ? t("catalog.noResults") : t("catalog.empty")}
              </p>
              <p className="sf-empty-sheet__hint">{t("catalog.emptyHint")}</p>
              {onResetFilter ? (
                <button
                  type="button"
                  className="sf-empty-sheet__btn"
                  onClick={onResetFilter}
                >
                  {t("catalog.filterAll")}
                </button>
              ) : null}
            </div>
          )}

          {remainingCount > 0 ? (
            <div className="sf-show-more">
              <p className="sf-show-more__count tabular-nums" aria-live="polite">
                {t("catalog.showingCount", {
                  shown: visibleProducts.length,
                  total: products.length,
                })}
              </p>
              <button
                type="button"
                className="sf-show-more__btn"
                onClick={() => {
                  setVisibleCount(
                    (prev) => prev + CATALOG_PAGE_SIZE,
                  );
                }}
              >
                {t("catalog.showMore", { count: remainingCount })}
              </button>
            </div>
          ) : null}

          {showExtras ? <HowToTopUp /> : null}
          {showExtras ? <FaqSection paymentMethods={paymentMethods} /> : null}
        </div>
      </section>

      {quickView && onQuickOrder ? (
        <QuickViewSheet
          product={quickView.product}
          initialOfferIndex={quickView.offerIndex}
          onClose={() => {
            setQuickView(null);
          }}
          onOrder={(productId, offerIndex) => {
            setQuickView(null);
            onQuickOrder(productId, offerIndex);
          }}
          onOpenFullPage={(productId) => {
            setQuickView(null);
            onSelectGame(productId);
          }}
        />
      ) : null}
    </div>
  );
}
