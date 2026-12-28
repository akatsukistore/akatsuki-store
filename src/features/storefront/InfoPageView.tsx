import type { ReactElement } from "react";
import { ArrowLeftIcon, WhatsAppIcon } from "@/components/Icons";
import type { PaymentMethod } from "@/domain/types";
import { buildWhatsAppGreetingUrl } from "@/domain/whatsapp";
import { useI18n } from "@/i18n/I18nContext";
import type { TranslationKey } from "@/i18n/translations";

export type InfoPageKind = "about" | "policy";

export interface InfoPageViewProps {
  kind: InfoPageKind;
  storeName: string;
  storeWhatsapp: string;
  paymentMethods: readonly PaymentMethod[];
  onNavigateHome: () => void;
  onNavigateInfo?: ((kind: InfoPageKind) => void) | undefined;
}

interface InfoSection {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
}

const ABOUT_SECTIONS: readonly InfoSection[] = [
  { titleKey: "info.aboutServicesTitle", bodyKey: "info.aboutServicesBody" },
  { titleKey: "info.aboutPaymentsTitle", bodyKey: "info.aboutPaymentsBody" },
  { titleKey: "info.aboutContactTitle", bodyKey: "info.aboutContactBody" },
  {
    titleKey: "info.aboutNoPasswordTitle",
    bodyKey: "info.aboutNoPasswordBody",
  },
];

const POLICY_SECTIONS: readonly InfoSection[] = [
  { titleKey: "info.policyCheckTitle", bodyKey: "info.policyCheckBody" },
  { titleKey: "info.policyWrongIdTitle", bodyKey: "info.policyWrongIdBody" },
  { titleKey: "info.policyContactTitle", bodyKey: "info.policyContactBody" },
];

export function InfoPageView({
  kind,
  storeName,
  storeWhatsapp,
  paymentMethods,
  onNavigateHome,
  onNavigateInfo,
}: InfoPageViewProps): ReactElement {
  const { t } = useI18n();
  const isAbout = kind === "about";
  const sections = isAbout ? ABOUT_SECTIONS : POLICY_SECTIONS;
  const whatsappUrl = buildWhatsAppGreetingUrl(
    storeWhatsapp,
    t("support.greeting"),
  );
  const paymentNames = paymentMethods.map((method) => method.name).join(", ");

  return (
    <div className="sf-info">
      <div className="sf-info__inner">
        <button type="button" className="sf-back-btn" onClick={onNavigateHome}>
          <ArrowLeftIcon size={16} />
          <span>{t("orders.backHome")}</span>
        </button>

        <h1 className="sf-info__title">
          {t(isAbout ? "info.aboutTitle" : "info.policyTitle")}
        </h1>
        <p className="sf-info__intro">
          {t(isAbout ? "info.aboutIntro" : "info.policyIntro")}
        </p>

        {sections
          .filter(
            (section) =>
              section.bodyKey !== "info.aboutPaymentsBody" ||
              paymentMethods.length > 0,
          )
          .map((section) => (
            <section key={section.titleKey} className="sf-info__card">
              <h2 className="sf-info__card-title">{t(section.titleKey)}</h2>
              <p className="sf-info__card-body">
                {section.bodyKey === "info.aboutPaymentsBody"
                  ? t(section.bodyKey, { methods: paymentNames })
                  : t(section.bodyKey)}
              </p>
              {section.bodyKey === "info.aboutPaymentsBody" ? (
                <ul className="sf-info__payments">
                  {paymentMethods.map((method) => (
                    <li key={method.id} className="sf-footer__pay-chip">
                      <span className="ltr-value">{method.name}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}

        <div className="sf-info__actions">
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sf-info__whatsapp"
              aria-label={`${t("footer.whatsappDirect")} - ${storeName}`}
            >
              <WhatsAppIcon size={18} />
              <span>{t("footer.whatsappDirect")}</span>
            </a>
          ) : null}
          {onNavigateInfo ? (
            <button
              type="button"
              className="sf-info__other"
              onClick={() => {
                onNavigateInfo(isAbout ? "policy" : "about");
              }}
            >
              {t(isAbout ? "footer.policy" : "footer.about")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
