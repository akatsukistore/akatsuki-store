import type { ReactElement } from "react";
import { ArrowLeftIcon } from "@/components/Icons";
import { isProductAvailable, sanitizeAssetUrl } from "@/domain/catalog";
import type { PaymentMethod, Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { SavedOrder } from "./customerActivity";
import { OrderManifestForm } from "./OrderManifestForm";
import { isLatinLeading } from "./storefrontUtils";

export interface CheckoutViewProps {
  product: Product;
  offerIndex: number;
  paymentMethods: readonly PaymentMethod[];
  usdRateDzd?: number | undefined;
  bannedIdentifiers: readonly string[];
  storeWhatsapp: string;
  onChangePack: (productId: string) => void;
  onOrderSent?: ((order: Omit<SavedOrder, "id" | "createdAt">) => void) | undefined;
}

export function CheckoutView({
  product,
  offerIndex,
  paymentMethods,
  usdRateDzd,
  bannedIdentifiers,
  storeWhatsapp,
  onChangePack,
  onOrderSent,
}: CheckoutViewProps): ReactElement {
  const { t } = useI18n();
  const safeOfferIndex = product.offers[offerIndex] ? offerIndex : 0;
  const selectedOffer = product.offers[safeOfferIndex] ?? null;
  const safeCoverUrl = sanitizeAssetUrl(product.imageUrl);
  const isProductLatin = isLatinLeading(product.name);

  return (
    <div className="sf-checkout-view">
      <ol className="sf-stepper" aria-label="steps">
        <li className="is-done"><span>1</span>{t("order.fulfillmentIdLabel")}</li>
        <li className="is-done"><span>2</span>{t("order.paymentTitle")}</li>
        <li><span>3</span>{t("order.submitInApp")}</li>
      </ol>
      <div className="sf-checkout-bar">
        <div className="sf-checkout-bar__inner">
          <button
            type="button"
            className="sf-back-btn"
            onClick={() => {
              onChangePack(product.id);
            }}
          >
            <ArrowLeftIcon size={16} />
            <span>{t("nav.changePack")}</span>
          </button>

          <div className="sf-checkout-context">
            <div className="sf-checkout-context__item">
              <span className="sf-checkout-context__thumb-wrap">
                {safeCoverUrl ? (
                  <img
                    src={safeCoverUrl}
                    alt={product.name}
                    className="sf-checkout-context__thumb"
                    width={44}
                    height={44}
                  />
                ) : (
                  <span
                    className="sf-checkout-context__thumb-fallback"
                    aria-hidden="true"
                  />
                )}
              </span>
              <div className="sf-checkout-context__text">
                <span className="sf-checkout-context__game">
                  {isProductLatin ? (
                    <span className="ltr-value">{product.name}</span>
                  ) : (
                    product.name
                  )}
                </span>
                <span className="sf-checkout-context__pack">
                  {selectedOffer ? (
                    isLatinLeading(selectedOffer.label) ? (
                      <span className="ltr-value">{selectedOffer.label}</span>
                    ) : (
                      selectedOffer.label
                    )
                  ) : (
                    t("order.summaryMissing")
                  )}
                </span>
              </div>
            </div>

            {selectedOffer ? (
              <strong className="sf-checkout-context__price ltr-value tabular-nums">
                {selectedOffer.price}
              </strong>
            ) : null}
          </div>
        </div>
      </div>

      <section
        className="sf-checkout-sheet"
        aria-labelledby="sf-checkout-heading"
      >
        <div className="sf-checkout-col">
          <h1 id="sf-checkout-heading" className="sf-checkout-heading">
            {t("checkout.title")}
          </h1>

          {isProductAvailable(product) ? (
          <OrderManifestForm
            headingId="sf-checkout-heading"
            product={product}
            selectedOffer={selectedOffer}
            selectedOfferIndex={safeOfferIndex}
            paymentMethods={paymentMethods}
            usdRateDzd={usdRateDzd}
            bannedIdentifiers={bannedIdentifiers}
            storeWhatsapp={storeWhatsapp}
            onOrderSent={onOrderSent}
          />
          ) : (
            <div className="sf-unavailable-note" role="note">
              <strong className="sf-unavailable-note__title">
                {t("game.unavailableTitle")}
              </strong>
              <p className="sf-unavailable-note__body">
                {t("game.unavailableBody")}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
