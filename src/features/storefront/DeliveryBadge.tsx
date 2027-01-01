import type { ReactElement } from "react";
import { MailIcon, ZapIcon } from "@/components/Icons";
import { getDeliveryType } from "@/domain/catalog";
import type { Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";

const BADGE_LABEL_KEYS: Readonly<
  Record<"direct" | "email-code", TranslationKey>
> = {
  direct: "catalog.deliveryDirectBadge",
  "email-code": "catalog.deliveryEmailBadge",
};

const FULL_LABEL_KEYS: Readonly<
  Record<"direct" | "email-code", TranslationKey>
> = {
  direct: "catalog.deliveryDirect",
  "email-code": "catalog.deliveryEmailCode",
};

/**
 * Per-product delivery badge: direct top-up (bolt) or code by email
 * (envelope), derived from fulfillmentType. `full` uses the long label
 * for product pages; the short label fits catalog cards and chips.
 */
export function DeliveryBadge({
  product,
  full = false,
  className,
}: {
  product: Pick<Product, "fulfillmentType">;
  full?: boolean | undefined;
  className?: string | undefined;
}): ReactElement {
  const { t } = useI18n();
  const deliveryType = getDeliveryType(product);
  const label = t(
    full ? FULL_LABEL_KEYS[deliveryType] : BADGE_LABEL_KEYS[deliveryType],
  );
  return (
    <span
      className={
        className
          ? `sf-delivery-badge sf-delivery-badge--${deliveryType} ${className}`
          : `sf-delivery-badge sf-delivery-badge--${deliveryType}`
      }
    >
      {deliveryType === "email-code" ? (
        <MailIcon size={12} />
      ) : (
        <ZapIcon size={12} />
      )}
      <span>{label}</span>
    </span>
  );
}
