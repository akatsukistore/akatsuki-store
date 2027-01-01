import {
  useEffect,
  useState,
  type ReactElement,
} from "react";
import {
  CheckIcon,
  CloseIcon,
  MailIcon,
  ShieldCheckIcon,
  ZapIcon,
} from "@/components/Icons";
import {
  extractNumericPrice,
  getOfferDiscountPercent,
  isCodeProduct,
  isProductAvailable,
  sanitizeAssetUrl,
} from "@/domain/catalog";
import {
  getBestValueOfferIndex,
  getOfferPricePer100Units,
} from "@/domain/quickView";
import type { Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import { DeliveryBadge } from "./DeliveryBadge";

export interface QuickViewSheetProps {
  product: Product;
  initialOfferIndex?: number | undefined;
  onClose: () => void;
  onOrder: (productId: string, offerIndex: number) => void;
  onOpenFullPage: (productId: string) => void;
}

/**
 * Bottom-sheet quick view opened by tapping an app icon, an offer card or
 * the quick-view button on a product card (Codashop/UniPin style), with a
 * BuffBuff-style sticky total + order bar and Eneba-style pack comparison
 * (price per 100 units, best value). Final prices only.
 */
export function QuickViewSheet({
  product,
  initialOfferIndex = 0,
  onClose,
  onOrder,
  onOpenFullPage,
}: QuickViewSheetProps): ReactElement {
  const { t } = useI18n();
  const safeInitial =
    initialOfferIndex >= 0 && initialOfferIndex < product.offers.length
      ? initialOfferIndex
      : 0;
  const [selectedIndex, setSelectedIndex] = useState<number>(safeInitial);
  const available = isProductAvailable(product);
  const bestValueIndex = getBestValueOfferIndex(product.offers);
  const selectedOffer = product.offers[selectedIndex];
  const coverUrl = sanitizeAssetUrl(product.imageUrl);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const savingsLabel = ((): string | null => {
    if (!selectedOffer?.compareAtPrice) return null;
    const price = extractNumericPrice(selectedOffer.price);
    const compareAt = extractNumericPrice(selectedOffer.compareAtPrice);
    if (price === null || compareAt === null || compareAt <= price) {
      return null;
    }
    return `${(compareAt - price).toLocaleString("en-US")} DA`;
  })();

  return (
    <div
      className="sf-quickview__overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="sf-quickview"
        role="dialog"
        aria-modal="true"
        aria-label={t("quickView.open", { product: product.name })}
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <span className="sf-quickview__handle" aria-hidden="true" />
        <div className="sf-quickview__head">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt=""
              aria-hidden="true"
              className="sf-quickview__icon"
              width={56}
              height={56}
              loading="lazy"
              decoding="async"
            />
          ) : null}
          <div className="sf-quickview__titles">
            <p className="sf-quickview__eyebrow">{t("quickView.title")}</p>
            <h2 className="sf-quickview__name">
              <span className="ltr-value">{product.name}</span>
            </h2>
            <p className="sf-quickview__publisher">
              <span className="ltr-value">{product.publisher}</span>
            </p>
            <DeliveryBadge product={product} />
          </div>
          <button
            type="button"
            className="sf-quickview__close"
            aria-label={t("quickView.close")}
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {!available ? (
          <p className="sf-quickview__unavailable" role="note">
            {t("quickView.unavailable")}
          </p>
        ) : null}

        <p className="sf-quickview__choose">{t("quickView.choosePack")}</p>
        <div className="sf-quickview__packs" role="radiogroup" aria-label={t("quickView.choosePack")}>
          {product.offers.map((offer, index) => {
            const isSelected = index === selectedIndex;
            const discount = getOfferDiscountPercent(offer);
            const per100 = getOfferPricePer100Units(offer);
            return (
              <button
                key={offer.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={
                  isSelected
                    ? "sf-quickview__pack sf-quickview__pack--selected"
                    : "sf-quickview__pack"
                }
                onClick={() => {
                  setSelectedIndex(index);
                }}
              >
                <span className="sf-quickview__pack-top">
                  <span className="sf-quickview__pack-label ltr-value">
                    {offer.label}
                  </span>
                  {isSelected ? (
                    <span className="sf-quickview__pack-check" aria-hidden="true">
                      <CheckIcon size={13} />
                    </span>
                  ) : null}
                </span>
                <span className="sf-quickview__pack-price tabular-nums">
                  {offer.price}
                  {offer.compareAtPrice && discount !== null ? (
                    <s className="sf-quickview__pack-compare">
                      {offer.compareAtPrice}
                    </s>
                  ) : null}
                </span>
                <span className="sf-quickview__pack-meta">
                  {discount !== null ? (
                    <span className="sf-quickview__pack-discount tabular-nums">
                      {t("catalog.discountBadge", { percent: discount })}
                    </span>
                  ) : null}
                  {index === bestValueIndex ? (
                    <span className="sf-quickview__pack-best">
                      {t("quickView.bestValue")}
                    </span>
                  ) : null}
                  {per100 !== null ? (
                    <span className="sf-quickview__pack-per100 tabular-nums">
                      {t("quickView.per100", {
                        price: Math.round(per100).toLocaleString("en-US"),
                      })}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {isCodeProduct(product) ? (
          <p className="sf-quickview__notice sf-quickview__notice--code">
            <MailIcon size={15} />
            <span>{t("game.codeDeliveryNote")}</span>
          </p>
        ) : (
          <p className="sf-quickview__notice">
            <ShieldCheckIcon size={15} />
            <span>{t("quickView.checkId")}</span>
          </p>
        )}

        <div className="sf-quickview__bar">
          <div className="sf-quickview__total">
            <span className="sf-quickview__total-label">
              {t("quickView.total")}
            </span>
            <span className="sf-quickview__total-price tabular-nums">
              {selectedOffer?.price ?? ""}
            </span>
            {savingsLabel ? (
              <span className="sf-quickview__savings tabular-nums">
                {t("quickView.savings", { amount: savingsLabel })}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            className="sf-quickview__order"
            disabled={!available || !selectedOffer}
            onClick={() => {
              onOrder(product.id, selectedIndex);
            }}
          >
            <ZapIcon size={16} />
            <span>
              {available
                ? t("quickView.orderNow")
                : t("catalog.unavailableBadge")}
            </span>
          </button>
        </div>
        <button
          type="button"
          className="sf-quickview__full"
          onClick={() => {
            onOpenFullPage(product.id);
          }}
        >
          {t("quickView.fullPage")}
        </button>
      </div>
    </div>
  );
}
