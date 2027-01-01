import { useRef, type KeyboardEvent, type ReactElement } from "react";
import { CheckIcon, MailIcon } from "@/components/Icons";
import { getOfferDiscountPercent, isCodeProduct } from "@/domain/catalog";
import type { Offer, Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import { getNextRadioIndex, isLatinLeading } from "./storefrontUtils";

export interface PackDropGridProps {
  product: Product;
  selectedOfferId: string | null;
  onSelectOffer: (offer: Offer) => void;
}

interface PriceParts {
  amount: string;
  unit: string;
}

function splitPriceParts(price: string): PriceParts {
  const trimmed = price.trim();
  const match = /^(.+?)\s+([A-Za-z\u0600-\u06FF$€]+)$/.exec(trimmed);
  if (match?.[1] && match[2]) {
    return { amount: match[1], unit: match[2] };
  }
  return { amount: trimmed, unit: "" };
}

export function PackDropGrid({
  product,
  selectedOfferId,
  onSelectOffer,
}: PackDropGridProps): ReactElement {
  const { dir, t } = useI18n();
  const radioRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedIndex = product.offers.findIndex(
    (offer) => offer.id === selectedOfferId,
  );
  const activeTabIndex = selectedIndex >= 0 ? selectedIndex : 0;

  const handleRadioKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    const nextIndex = getNextRadioIndex(
      event.key,
      index,
      product.offers.length,
      dir === "rtl",
    );
    if (nextIndex === null) {
      return;
    }

    const nextOffer = product.offers[nextIndex];
    if (!nextOffer) {
      return;
    }

    event.preventDefault();
    onSelectOffer(nextOffer);
    radioRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      className="sf-packs"
      aria-labelledby="sf-packs-heading"
    >
      <div className="sf-section-head">
        <span className="sf-step-circle" aria-hidden="true">
          1
        </span>
        <h2 id="sf-packs-heading" className="sf-section-head__title">
          {t("game.stepSelectPack")}
          <span className="sf-section-head__subtitle">
            {t("catalog.packsHeading", { product: product.name })}
          </span>
        </h2>
        <span className="sf-section-head__meta tabular-nums">
          {t("catalog.offersCount", { count: product.offers.length })}
        </span>
      </div>

      {isCodeProduct(product) ? (
        <p className="sf-pack-code-note" role="note">
          <MailIcon size={16} />
          <span>{t("game.codeDeliveryNote")}</span>
        </p>
      ) : null}

      <div
        className="sf-pack-grid"
        role="radiogroup"
        aria-label={t("order.selectOfferPrompt", { product: product.name })}
      >
        {product.offers.map((offer, index) => {
          const isSelected = offer.id === selectedOfferId;
          const { amount, unit } = splitPriceParts(offer.price);
          const isOfferLabelLatin = isLatinLeading(offer.label);
          const discountPercent = getOfferDiscountPercent(offer);

          return (
            <button
              key={offer.id}
              ref={(element) => {
                radioRefs.current[index] = element;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={index === activeTabIndex ? 0 : -1}
              className={
                isSelected
                  ? "sf-pack-card sf-pack-card--selected"
                  : "sf-pack-card"
              }
              onClick={() => {
                onSelectOffer(offer);
              }}
              onKeyDown={(event) => {
                handleRadioKeyDown(event, index);
              }}
            >
              <span className="sf-pack-card__label">
                {isOfferLabelLatin ? (
                  <span className="ltr-value">{offer.label}</span>
                ) : (
                  offer.label
                )}
              </span>

              {discountPercent !== null && offer.compareAtPrice ? (
                <span className="sf-pack-card__discount">
                  <span className="sf-pack-card__compare-at ltr-value tabular-nums">
                    {offer.compareAtPrice}
                  </span>
                  <span className="sf-pack-card__discount-badge tabular-nums">
                    {t("catalog.discountBadge", { percent: discountPercent })}
                  </span>
                </span>
              ) : null}

              <span className="sf-pack-card__foot">
                <span className="sf-pack-card__price ltr-value tabular-nums">
                  <span>{amount}</span>
                  {unit ? (
                    <span className="sf-pack-card__unit">{unit}</span>
                  ) : null}
                </span>


                {isSelected ? (
                  <span className="sf-pack-card__badge">
                    <CheckIcon size={12} />
                    <span>{t("catalog.selectedProduct")}</span>
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
