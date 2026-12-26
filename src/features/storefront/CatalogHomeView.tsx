import type { CSSProperties, ReactElement } from "react";
import {
  MessageIcon,
  ShieldCheckIcon,
  ZapIcon,
} from "@/components/Icons";
import { getLowestPriceLabel, sanitizeAssetUrl } from "@/domain/catalog";
import type { FulfillmentType, Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";
import { isLatinLeading } from "./storefrontUtils";

export interface CatalogHomeViewProps {
  products: readonly Product[];
  backdropUrl?: string | undefined;
  transitioningProductId?: string | null | undefined;
  isSearching?: boolean | undefined;
  onSelectGame: (productId: string) => void;
  onResetFilter?: (() => void) | undefined;
}

type ViewTransitionStyle = CSSProperties & {
  viewTransitionName?: string | undefined;
};

const FULFILLMENT_LABEL_KEYS: Readonly<Record<FulfillmentType, TranslationKey>> = {
  id: "catalog.filterId",
  user: "catalog.filterUser",
  email: "catalog.filterEmail",
};

export function CatalogHomeView({
  products,
  backdropUrl,
  transitioningProductId,
  isSearching = false,
  onSelectGame,
  onResetFilter,
}: CatalogHomeViewProps): ReactElement {
  const { t } = useI18n();
  const safeBackdropUrl = backdropUrl ? sanitizeAssetUrl(backdropUrl) : "";
  const transitionTargetIndex = transitioningProductId
    ? products.findIndex((item) => item.id === transitioningProductId)
    : -1;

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

      <section className="sf-catalog-stage" aria-label={t("catalog.title")}>
        <div className="sf-catalog-stage__inner">
          <div className="sf-catalog-head">
            <h2 className="sf-catalog-head__title">{t("catalog.title")}</h2>
            <span className="sf-catalog-head__count tabular-nums">
              {t("catalog.productsCount", { count: products.length })}
            </span>
          </div>

          {products.length > 0 ? (
            <div className="sf-catalog-grid">
              {products.map((product, index) => {
                const safeCoverUrl = sanitizeAssetUrl(product.imageUrl);
                const lowestPrice = getLowestPriceLabel(product.offers);
                const isNameLatin = isLatinLeading(product.name);
                const isPublisherLatin = isLatinLeading(product.publisher);
                const isTransitionTarget = index === transitionTargetIndex;
                const mediaStyle: ViewTransitionStyle | undefined =
                  isTransitionTarget
                    ? { viewTransitionName: "active-game-cover" }
                    : undefined;

                return (
                  <button
                    key={product.id}
                    type="button"
                    className="sf-poster-card"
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
                          fetchPriority={index < 2 ? "high" : undefined}
                          loading={index < 2 ? "eager" : "lazy"}
                          decoding="async"
                        />
                      ) : (
                        <span
                          className="sf-poster-card__placeholder"
                          aria-hidden="true"
                        />
                      )}
                      <span className="sf-poster-card__badge">
                        {t(FULFILLMENT_LABEL_KEYS[product.fulfillmentType])}
                      </span>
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
                            <span className="ltr-value">
                              {product.publisher}
                            </span>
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
                          {t("catalog.offersCount", {
                            count: product.offers.length,
                          })}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="sf-empty-sheet">
              <p className="sf-empty-sheet__text">
                {isSearching ? t("catalog.noResults") : t("catalog.empty")}
              </p>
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
        </div>
      </section>
    </div>
  );
}
