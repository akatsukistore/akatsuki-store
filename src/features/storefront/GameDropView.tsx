import { useState, type ReactElement } from "react";
import { ArrowLeftIcon, CheckIcon } from "@/components/Icons";
import { sanitizeAssetUrl } from "@/domain/catalog";
import type { FulfillmentType, Offer, Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";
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
}: GameDropViewProps): ReactElement {
  const { t } = useI18n();
  const [prevProductId, setPrevProductId] = useState<string>(product.id);
  const [hasSwitchedInPlace, setHasSwitchedInPlace] = useState<boolean>(false);

  if (product.id !== prevProductId) {
    setPrevProductId(product.id);
    setHasSwitchedInPlace(true);
  }

  const safeBackdropUrl = backdropUrl ? sanitizeAssetUrl(backdropUrl) : "";
  const safeCoverUrl = sanitizeAssetUrl(product.imageUrl);
  const deliveryLabel = t(FULFILLMENT_LABEL_KEYS[product.fulfillmentType]);
  const isTitleLatin = isLatinLeading(product.name);
  const isPublisherLatin = isLatinLeading(product.publisher);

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
        </div>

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
              <span className="sf-game-meta__publisher">
                {isPublisherLatin ? (
                  <span className="ltr-value">{product.publisher}</span>
                ) : (
                  product.publisher
                )}
              </span>
              <span className="sf-game-meta__sep" aria-hidden="true">
                /
              </span>
              <span>{deliveryLabel}</span>
            </p>
          </div>
        </div>

        {products.length > 1 ? (
          <nav className="sf-game-strip" aria-label={t("nav.gameSelector")}>
            {products.map((item) => {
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

      <section className="sf-sheet sf-sheet--game" data-surface="light">
        <PackDropGrid
          product={product}
          selectedOfferId={selectedOffer?.id ?? null}
          onSelectOffer={onSelectOffer}
        />

        <div className="sf-game-action">
          <button
            type="button"
            className="sf-cta-btn sf-continue-btn"
            disabled={selectedOffer === null}
            onClick={() => {
              onProceedToCheckout(product.id, safeOfferIndex);
            }}
          >
            <span className="sf-cta-btn__lead">
              <span>{t("game.continueToCheckout")}</span>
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
