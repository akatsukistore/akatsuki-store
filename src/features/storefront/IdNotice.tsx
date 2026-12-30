import type { ReactElement } from "react";
import { useI18n } from "@/i18n/I18nContext";

/**
 * Global notice shown under the offers on every product page (and at
 * checkout): how to find the ID/username, and the no-compensation
 * warning for a wrong ID entered by the customer.
 */
export function IdNotice(): ReactElement {
  const { t } = useI18n();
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
