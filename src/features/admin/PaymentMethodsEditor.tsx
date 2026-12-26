import { useState, type ReactElement } from "react";
import { CreditCardIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import type { PaymentCurrency, PaymentMethod } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import { createEmptyPaymentMethod } from "./adminHelpers";

export interface PaymentMethodsEditorProps {
  paymentMethods: readonly PaymentMethod[];
  onChange: (nextMethods: PaymentMethod[]) => void;
}

export function PaymentMethodsEditor({
  paymentMethods,
  onChange,
}: PaymentMethodsEditorProps): ReactElement {
  const { t } = useI18n();
  const [confirmDeleteIndex, setConfirmDeleteIndex] = useState<number | null>(
    null,
  );

  const handleAddMethod = (): void => {
    const next = [...paymentMethods, createEmptyPaymentMethod(paymentMethods)];
    onChange(next);
    setConfirmDeleteIndex(null);
  };

  const handleFieldChange = (
    index: number,
    field: keyof Pick<PaymentMethod, "name" | "accountLabel" | "value">,
    value: string,
  ): void => {
    const next = paymentMethods.map((method, idx) =>
      idx === index ? { ...method, [field]: value } : method,
    );
    onChange(next);
  };

  const handleCurrencyChange = (
    index: number,
    currency: PaymentCurrency,
  ): void => {
    const next = paymentMethods.map((method, idx) =>
      idx === index ? { ...method, currency } : method,
    );
    onChange(next);
  };

  const handleConfirmDeleteMethod = (index: number): void => {
    const next = paymentMethods.filter((_, idx) => idx !== index);
    onChange(next);
    setConfirmDeleteIndex(null);
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel__head">
        <div className="admin-panel__head-copy">
          <h2 className="admin-panel__title">{t("admin.payments.title")}</h2>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn--primary"
          onClick={handleAddMethod}
        >
          <PlusIcon size={16} />
          <span>{t("admin.payments.addMethod")}</span>
        </button>
      </div>

      {paymentMethods.length === 0 ? (
        <div className="admin-empty">
          <CreditCardIcon size={28} />
          <p className="admin-empty__text">{t("admin.payments.empty")}</p>
        </div>
      ) : (
        <div className="admin-payments-list">
          {paymentMethods.map((method, index) => {
            const isConfirmingDelete = confirmDeleteIndex === index;

            return (
              <div key={method.id} className="admin-payment-row">
                <div className="admin-payment-row__fields">
                  <div className="admin-field">
                    <label
                      htmlFor={`payment-name-${index}`}
                      className="admin-field__label"
                    >
                      {t("admin.payments.methodName")}
                    </label>
                    <input
                      id={`payment-name-${index}`}
                      type="text"
                      className="admin-input"
                      value={method.name}
                      onChange={(event) => {
                        handleFieldChange(index, "name", event.target.value);
                      }}
                    />
                  </div>

                  <div className="admin-field">
                    <label
                      htmlFor={`payment-label-${index}`}
                      className="admin-field__label"
                    >
                      {t("admin.payments.accountLabel")}
                    </label>
                    <input
                      id={`payment-label-${index}`}
                      type="text"
                      className="admin-input"
                      value={method.accountLabel}
                      onChange={(event) => {
                        handleFieldChange(
                          index,
                          "accountLabel",
                          event.target.value,
                        );
                      }}
                    />
                  </div>

                  <div className="admin-field">
                    <label
                      htmlFor={`payment-value-${index}`}
                      className="admin-field__label"
                    >
                      {t("admin.payments.accountValue")}
                    </label>
                    <input
                      id={`payment-value-${index}`}
                      type="text"
                      className="admin-input admin-input--mono ltr-value tabular-nums"
                      value={method.value}
                      onChange={(event) => {
                        handleFieldChange(index, "value", event.target.value);
                      }}
                    />
                  </div>

                  <div className="admin-field">
                    <label
                      htmlFor={`payment-currency-${index}`}
                      className="admin-field__label"
                    >
                      {t("admin.payments.currency")}
                    </label>
                    <select
                      id={`payment-currency-${index}`}
                      className="admin-input"
                      value={method.currency ?? "DZD"}
                      onChange={(event) => {
                        handleCurrencyChange(
                          index,
                          event.target.value as PaymentCurrency,
                        );
                      }}
                    >
                      <option value="DZD">
                        {t("admin.payments.currencyDzd")}
                      </option>
                      <option value="USD">
                        {t("admin.payments.currencyUsd")}
                      </option>
                    </select>
                  </div>
                </div>

                <div className="admin-payment-row__footer">
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger"
                    onClick={() => {
                      setConfirmDeleteIndex(isConfirmingDelete ? null : index);
                    }}
                  >
                    <TrashIcon size={16} />
                    <span>{t("admin.payments.deleteMethod")}</span>
                  </button>
                </div>

                {isConfirmingDelete ? (
                  <div className="admin-confirm-bar" role="alert">
                    <p className="admin-confirm-bar__text">
                      {t("admin.confirmDeletePayment")}
                    </p>
                    <div className="admin-inline-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--primary"
                        onClick={() => {
                          handleConfirmDeleteMethod(index);
                        }}
                      >
                        {t("admin.payments.deleteMethod")}
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        onClick={() => {
                          setConfirmDeleteIndex(null);
                        }}
                      >
                        {t("admin.catalog.cancel")}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
