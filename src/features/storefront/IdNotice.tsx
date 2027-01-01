import type { ReactElement } from "react";
import { MailIcon } from "@/components/Icons";
import { isCodeProduct } from "@/domain/catalog";
import type { FulfillmentType } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";

/**
 * Delivery notice shown under the offers on every product page (and at
 * checkout). Direct top-ups get the find-your-ID guide plus the
 * no-compensation warning for a wrong ID; code-by-email products get
 * the code-delivery note plus the matching wrong-email warning, and
 * never mention a player ID.
 */
export function IdNotice({
  fulfillmentType = "id",
}: {
  fulfillmentType?: FulfillmentType | undefined;
}): ReactElement {
  const { t } = useI18n();

  if (isCodeProduct({ fulfillmentType })) {
    return (
      <div className="sf-id-notice sf-code-notice">
        <section aria-labelledby="sf-code-delivery">
          <h2 id="sf-code-delivery" className="sf-id-notice__title">
            <MailIcon size={16} className="sf-code-notice__icon" />
            <span>{t("game.codeDeliveryTitle")}</span>
          </h2>
          <p className="sf-id-notice__body sf-code-notice__body">
            {t("game.codeDeliveryNote")}
          </p>
        </section>
        <section
          className="sf-id-notice__warning"
          aria-labelledby="sf-wrong-email"
          role="note"
        >
          <h2 id="sf-wrong-email" className="sf-id-notice__title">
            {t("game.wrongEmailTitle")}
          </h2>
          <p className="sf-id-notice__body">{t("game.wrongEmailBody")}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="sf-id-notice">
      <section aria-labelledby="sf-find-id">
        <h2 id="sf-find-id" className="sf-id-notice__title">
          {t("game.findIdTitle")}
        </h2>
        <p className="sf-id-notice__body">{t("game.findIdBody")}</p>
      </section>
      <section
        className="sf-id-notice__warning"
        aria-labelledby="sf-wrong-id"
        role="note"
      >
        <h2 id="sf-wrong-id" className="sf-id-notice__title">
          {t("game.wrongIdTitle")}
        </h2>
        <p className="sf-id-notice__body">{t("game.wrongIdBody")}</p>
      </section>
    </div>
  );
}
