import { useState, type ReactElement } from "react";
import { ArrowLeftIcon, CheckIcon, HeartIcon, ShareIcon } from "@/components/Icons";
import {
  getProductSection,
  isCodeProduct,
  isProductAvailable,
  sanitizeAssetUrl,
} from "@/domain/catalog";
import type { FulfillmentType, Offer, Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";
import { shareProductLink } from "./customerActivity";
import { DeliveryBadge } from "./DeliveryBadge";
import { IdNotice } from "./IdNotice";
import { PackDropGrid } from "./PackDropGrid";
import { isLatinLeading } from "./storefrontUtils";

export interface GameDropViewProps {
  product: Product;
  products: readonly Product[];
  selectedOfferIndex: number;
  backdropUrl?: string | undefined;
  onNavigateHome: () => void;
  onSelectGame: (productId: string) => void;
  onSelectOffer: (offer: Offer) => void;
  onProceedToCheckout: (productId: string, offerIndex: number) => void;
  isFavorite?: boolean | undefined;
  onToggleFavorite?: ((productId: string) => void) | undefined;
}

const FULFILLMENT_LABEL_KEYS: Readonly<Record<FulfillmentType, TranslationKey>> = {
  id: "catalog.filterId",
  user: "catalog.filterUser",
  email: "catalog.filterEmail",
};

export function GameDropView({
  product,
  products,
  selectedOfferIndex,
  backdropUrl,
  onNavigateHome,
  onSelectGame,
  onSelectOffer,
  onProceedToCheckout,
  isFavorite = false,
  onToggleFavorite,
}: GameDropViewProps): ReactElement {
  const { locale, t } = useI18n();
  const [prevProductId, setPrevProductId] = useState<string>(product.id);
  const [hasSwitchedInPlace, setHasSwitchedInPlace] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (product.id !== prevProductId) {
    setPrevProductId(product.id);
    setHasSwitchedInPlace(true);
  }

  const safeBackdropUrl = backdropUrl ? sanitizeAssetUrl(backdropUrl) : "";
  const safeCoverUrl = sanitizeAssetUrl(product.imageUrl);
  const fulfillmentLabel = t(FULFILLMENT_LABEL_KEYS[product.fulfillmentType]);
  const codeProduct = isCodeProduct(product);
  // Quick-switch strip stays light with a large catalog: same section
  // first, capped, with the current product always included.
  const stripProducts = (() => {
    const section = getProductSection(product);
    const sameSection = products.filter(
      (item) => getProductSection(item) === section,
    );
    const pool = sameSection.length > 1 ? sameSection : products;
    if (pool.length <= 24) {
      return pool;
    }
    const currentIndex = Math.max(
      0,
      pool.findIndex((item) => item.id === product.id),
    );
    const start = Math.min(
      Math.max(0, currentIndex - 11),
      pool.length - 24,
    );
    return pool.slice(start, start + 24);
  })();
  const isTitleLatin = isLatinLeading(product.name);
  const isPublisherLatin = isLatinLeading(product.publisher);

  const available = isProductAvailable(product);
  const safeOfferIndex = product.offers[selectedOfferIndex]
    ? selectedOfferIndex
    : 0;
  const selectedOffer = product.offers[safeOfferIndex] ?? null;

  return (
    <div className="sf-drop-stage">
      <section className="sf-lookbook" aria-label={product.name}>
        {safeBackdropUrl ? (
          <img
            src={safeBackdropUrl}
            alt=""
            aria-hidden="true"
            className="sf-backdrop-img"
            decoding="async"
          />
        ) : null}

        <div className="sf-lookbook__top">
          <button
            type="button"
            className="sf-back-btn"
            onClick={onNavigateHome}
          >
            <ArrowLeftIcon size={16} />
            <span>{t("nav.allGames")}</span>
          </button>
          <div className="sf-lookbook__actions">
            {onToggleFavorite ? (
              <button
                type="button"
                className={
                  isFavorite
                    ? "sf-icon-action sf-icon-action--active"
                    : "sf-icon-action"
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
                <HeartIcon size={18} />
              </button>
            ) : null}
            <button
              type="button"
              className="sf-icon-action sf-icon-action--label"
              onClick={() => {
                const url = `${window.location.origin}/game/${encodeURIComponent(product.id)}`;
                void shareProductLink(
                  product.name,
                  t("game.shareText", { product: product.name }),
                  url,
                ).then((outcome) => {
                  setShareFeedback(
                    outcome === "copied"
                      ? t("game.linkCopied")
                      : outcome === "failed"
                        ? t("game.shareFailed")
                        : null,
                  );
                });
              }}
            >
              <ShareIcon size={17} />
              <span>{t("game.share")}</span>
            </button>
          </div>
        </div>
        {shareFeedback ? (
          <p className="sf-share-feedback" role="status" aria-live="polite">
            {shareFeedback}
          </p>
        ) : null}

        <div className="sf-lookbook__identity">
          <div className="sf-drop-plate__media">
            {safeCoverUrl ? (
              <img
                key={product.id}
                src={safeCoverUrl}
                alt={product.name}
                className={
                  hasSwitchedInPlace
                    ? "sf-drop-plate__img sf-plate-reveal"
                    : "sf-drop-plate__img"
                }
                width={320}
                height={320}
                fetchPriority="high"
              />
            ) : (
              <div
                key={product.id}
                className={
                  hasSwitchedInPlace
                    ? "sf-drop-plate__placeholder sf-plate-reveal"
                    : "sf-drop-plate__placeholder"
                }
                aria-hidden="true"
              />
            )}
          </div>

          <div
            key={product.id}
            className={
              hasSwitchedInPlace
                ? "sf-title-block sf-title-reveal"
                : "sf-title-block"
            }
          >
            <h1 className="sf-game-title">
              {isTitleLatin ? (
                <span className="ltr-value">{product.name}</span>
              ) : (
                product.name
              )}
            </h1>

            <p className="sf-game-meta">
              <span className="sf-game-meta__chip sf-game-meta__publisher">
                {isPublisherLatin ? (
                  <span className="ltr-value">{product.publisher}</span>
                ) : (
                  product.publisher
                )}
              </span>
              <DeliveryBadge
                product={product}
                full
                className="sf-game-meta__chip sf-game-meta__chip--accent"
              />
              {!codeProduct ? (
                <span className="sf-game-meta__chip">{fulfillmentLabel}</span>
              ) : null}
            </p>
          </div>
        </div>

        {stripProducts.length > 1 ? (
          <nav className="sf-game-strip" aria-label={t("nav.gameSelector")}>
            {stripProducts.map((item) => {
              const isSelected = item.id === product.id;
              const safeThumb = sanitizeAssetUrl(item.imageUrl);
              const isTileNameLatin = isLatinLeading(item.name);

              return (
                <button
                  key={item.id}
                  type="button"
                  className={
                    isSelected
                      ? "sf-game-tile sf-game-tile--active"
                      : "sf-game-tile"
                  }
                  aria-pressed={isSelected}
                  onClick={() => {
                    onSelectGame(item.id);
                  }}
                >
                  <span className="sf-game-tile__thumb-wrap">
                    {safeThumb ? (
                      <img
                        src={safeThumb}
                        alt=""
                        className="sf-game-tile__thumb"
                        width={160}
                        height={90}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span
                        className="sf-game-tile__placeholder"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="sf-game-tile__foot">
                    <span className="sf-game-tile__name">
                      {isTileNameLatin ? (
                        <span className="ltr-value sf-game-tile__latin">
                          {item.name}
                        </span>
                      ) : (
                        item.name
                      )}
                    </span>
                    {isSelected ? (
                      <span
                        className="sf-game-tile__check"
                        aria-label={t("catalog.selectedProduct")}
                      >
                        <CheckIcon size={13} />
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </nav>
        ) : null}
      </section>

      <section className="sf-sheet sf-sheet--game">
        {!available ? (
          <div className="sf-unavailable-note" role="note">
            <strong className="sf-unavailable-note__title">
              {t("game.unavailableTitle")}
            </strong>
            <p className="sf-unavailable-note__body">
              {t("game.unavailableBody")}
            </p>
          </div>
        ) : null}
        {product.description?.[locale] || product.howTo?.[locale] ? (
          <div className="sf-product-info">
            {product.description?.[locale] ? (
              <section aria-labelledby="sf-product-description">
                <h2 id="sf-product-description" className="sf-product-info__title">
                  {t("game.description")}
                </h2>
                <p className="sf-product-info__body">{product.description[locale]}</p>
              </section>
            ) : null}
            {product.howTo?.[locale] ? (
              <section aria-labelledby="sf-product-howto">
                <h2 id="sf-product-howto" className="sf-product-info__title">
                  {t("game.howTo")}
                </h2>
                <p className="sf-product-info__body sf-product-info__body--steps">{product.howTo[locale]}</p>
              </section>
            ) : null}
          </div>
        ) : null}
        <PackDropGrid
          product={product}
          selectedOfferId={selectedOffer?.id ?? null}
          onSelectOffer={onSelectOffer}
        />

        <IdNotice fulfillmentType={product.fulfillmentType} />

        <div className="sf-game-action">
          <button
            type="button"
            className="sf-cta-btn sf-continue-btn"
            disabled={selectedOffer === null || !available}
            onClick={() => {
              onProceedToCheckout(product.id, safeOfferIndex);
            }}
          >
            <span className="sf-cta-btn__lead">
              <span>
                {available
                  ? t("game.continueToCheckout")
                  : t("catalog.unavailableBadge")}
              </span>
              {selectedOffer ? (
                <span className="sf-cta-btn__pack">
                  {isLatinLeading(selectedOffer.label) ? (
                    <span className="ltr-value">{selectedOffer.label}</span>
                  ) : (
                    selectedOffer.label
                  )}
                </span>
              ) : null}
            </span>
            {selectedOffer ? (
              <span
                key={selectedOffer.id}
                className="sf-cta-btn__total sf-cta-btn__total--tick ltr-value tabular-nums"
              >
                {selectedOffer.price}
              </span>
            ) : null}
          </button>
        </div>
      </section>
    </div>
  );
}
