import type { CSSProperties, ReactElement } from "react";
import { getLowestPriceLabel, sanitizeAssetUrl } from "@/domain/catalog";
import type { Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import { isLatinLeading } from "./storefrontUtils";

export interface CatalogHomeViewProps {
  products: readonly Product[];
  backdropUrl?: string | undefined;
  transitioningProductId?: string | null | undefined;
  onSelectGame: (productId: string) => void;
  onResetFilter?: (() => void) | undefined;
}

type ViewTransitionStyle = CSSProperties & {
  viewTransitionName?: string | undefined;
};

export function CatalogHomeView({
  products,
  backdropUrl,
  transitioningProductId,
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
        </div>
      </section>

      <section
        className="sf-catalog-stage"
        data-surface="light"
        aria-label={t("catalog.title")}
      >
        <div className="sf-catalog-stage__inner">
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
                    <span
                      className="sf-poster-card__media"
                      style={mediaStyle}
                    >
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
              <p className="sf-empty-sheet__text">{t("catalog.empty")}</p>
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
