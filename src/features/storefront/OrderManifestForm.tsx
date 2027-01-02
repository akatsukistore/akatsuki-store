import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type SyntheticEvent,
} from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  MailIcon,
  PhoneIcon,
  SendIcon,
  TrashIcon,
  UploadIcon,
  UserIdIcon,
} from "@/components/Icons";
import { StatusBanner } from "@/components/StatusBanner";
import {
  isCodeProduct,
  isValidEmail,
  resolvePlayerIdFormat,
  validateOrderSubmission,
  validatePlayerId,
} from "@/domain/catalog";
import {
  formatUsdAmount,
  getPayableAmount,
} from "@/domain/currency";
import type {
  FulfillmentType,
  Offer,
  OrderValidationError,
  OrderValidationErrorCode,
  OrderValidationField,
  PaymentMethod,
  Product,
} from "@/domain/types";
import { submitOrder, type SubmittedOrder } from "@/services/orderApi";
import { useI18n } from "@/i18n/I18nContext";
import { IdNotice } from "./IdNotice";
import type { TranslationKey } from "@/i18n/translations";
import { validateReceiptFile } from "@/services/imageProcessor";
import {
  clearSavedCustomerDetails,
  hasSavedCustomerDetails,
  readSavedCustomerDetails,
  saveCustomerDetails,
  type SavedCustomerDetails,
  type SavedOrder,
} from "./customerActivity";
import {
  clearCheckoutDraft,
  getNextRadioIndex,
  isLatinLeading,
  patchCheckoutDraft,
  readCheckoutDraft,
} from "./storefrontUtils";

export interface OrderManifestFormProps {
  headingId: string;
  product: Product;
  selectedOffer: Offer | null;
  selectedOfferIndex: number;
  paymentMethods: readonly PaymentMethod[];
  usdRateDzd?: number | undefined;
  bannedIdentifiers: readonly string[];
  storeWhatsapp: string;
  onOrderSent?: ((order: Omit<SavedOrder, "id" | "createdAt">) => void) | undefined;
}

interface FulfillmentFieldConfig {
  labelKey: TranslationKey;
  placeholderKey: TranslationKey;
  inputType: "text" | "email";
  inputMode: "numeric" | "text" | "email";
  autoComplete: string;
}

const FULFILLMENT_CONFIG: Readonly<
  Record<FulfillmentType, FulfillmentFieldConfig>
> = {
  id: {
    labelKey: "order.fulfillmentIdLabel",
    placeholderKey: "order.fulfillmentIdPlaceholder",
    inputType: "text",
    inputMode: "numeric",
    autoComplete: "off",
  },
  user: {
    labelKey: "order.fulfillmentUserLabel",
    placeholderKey: "order.fulfillmentUserPlaceholder",
    inputType: "text",
    inputMode: "text",
    autoComplete: "username",
  },
  email: {
    labelKey: "order.fulfillmentEmailLabel",
    placeholderKey: "order.fulfillmentEmailPlaceholder",
    inputType: "email",
    inputMode: "email",
    autoComplete: "email",
  },
};

const VALIDATION_KEY_MAP: Readonly<
  Record<OrderValidationErrorCode, TranslationKey>
> = {
  productRequired: "validation.productRequired",
  offerRequired: "validation.offerRequired",
  accountRequired: "validation.accountRequired",
  emailRequired: "validation.emailRequired",
  invalidEmail: "validation.invalidEmail",
  idInvalidChars: "validation.idInvalidChars",
  idTooShort: "validation.idTooShort",
  idTooLong: "validation.idTooLong",
  phoneRequired: "validation.phoneRequired",
  phoneInvalid: "validation.phoneInvalid",
  paymentMethodRequired: "validation.paymentMethodRequired",
  receiptRequired: "validation.receiptRequired",
  serverRequired: "validation.serverRequired",
  identifierBanned: "validation.identifierBanned",
};

type CopyState = "idle" | "copied" | "failed";

async function copyTextToClipboard(value: string): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.clipboard === "undefined" ||
    typeof navigator.clipboard.writeText !== "function"
  ) {
    return false;
  }

  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function getFieldError(
  errors: readonly OrderValidationError[],
  field: OrderValidationField,
): OrderValidationErrorCode | null {
  const found = errors.find((item) => item.field === field);
  return found ? found.code : null;
}

export function OrderManifestForm({
  headingId,
  product,
  selectedOffer,
  selectedOfferIndex,
  paymentMethods,
  usdRateDzd,
  bannedIdentifiers,
  onOrderSent,
}: OrderManifestFormProps): ReactElement {
  const { dir, t } = useI18n();
  const baseId = useId();
  const accountInputId = `${baseId}-account`;
  const accountErrorId = `${baseId}-account-error`;
  const serverInputId = `${baseId}-server`;
  const serverErrorId = `${baseId}-server-error`;
  const phoneInputId = `${baseId}-phone`;
  const phoneErrorId = `${baseId}-phone-error`;
  const receiptInputId = `${baseId}-receipt`;
  const receiptErrorId = `${baseId}-receipt-error`;

  const [initialDraft] = useState(() => readCheckoutDraft());
  const [savedDetails, setSavedDetails] = useState<SavedCustomerDetails>(
    readSavedCustomerDetails,
  );

  const [accountIdentifier, setAccountIdentifier] = useState<string>(() => {
    const draftIdentifier = initialDraft.accountIdentifier ?? "";
    if (draftIdentifier.trim().length > 0) {
      return draftIdentifier;
    }
    return savedDetails.playerIds[product.id] ?? "";
  });
  const [server, setServer] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>(
    () => initialDraft.customerPhone ?? "",
  );
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(() => {
    const draftPaymentId = initialDraft.paymentMethodId;
    if (
      draftPaymentId &&
      paymentMethods.some((method) => method.id === draftPaymentId)
    ) {
      return draftPaymentId;
    }
    const savedPaymentId = savedDetails.paymentMethodId;
    if (
      savedPaymentId &&
      paymentMethods.some((method) => method.id === savedPaymentId)
    ) {
      return savedPaymentId;
    }
    return paymentMethods[0]?.id ?? "";
  });
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(
    null,
  );
  const [receiptUploadError, setReceiptUploadError] =
    useState<TranslationKey | null>(null);
  const [isDraggingReceipt, setIsDraggingReceipt] = useState<boolean>(false);
  const [validationErrors, setValidationErrors] = useState<
    OrderValidationError[]
  >([]);
  const [accountTouched, setAccountTouched] = useState<boolean>(false);
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrder | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitFailed, setSubmitFailed] = useState<boolean>(false);

  const previousProductRef = useRef<{
    id: string;
    fulfillmentType: FulfillmentType;
  }>({ id: product.id, fulfillmentType: product.fulfillmentType });
  const accountInputRef = useRef<HTMLInputElement | null>(null);
  const serverInputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(
    null,
  );
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const receiptButtonRef = useRef<HTMLButtonElement | null>(null);
  const paymentRadioRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const previous = previousProductRef.current;
    if (
      previous.id === product.id &&
      previous.fulfillmentType === product.fulfillmentType
    ) {
      return;
    }
    previousProductRef.current = {
      id: product.id,
      fulfillmentType: product.fulfillmentType,
    };
    const nextIdentifier =
      previous.id !== product.id
        ? (savedDetails.playerIds[product.id] ?? "")
        : "";
    setAccountIdentifier(nextIdentifier);
    setServer("");
    patchCheckoutDraft({
      productId: product.id,
      offerIndex: selectedOfferIndex,
      accountIdentifier: nextIdentifier,
    });
    setValidationErrors((prev) =>
      prev.filter(
        (err) => err.field !== "accountIdentifier" && err.field !== "server",
      ),
    );
  }, [product.fulfillmentType, product.id, savedDetails, selectedOfferIndex]);

  useEffect(() => {
    if (paymentMethods.length === 0) {
      setSelectedPaymentId("");
      return;
    }
    const stillExists = paymentMethods.some(
      (method) => method.id === selectedPaymentId,
    );
    if (!stillExists) {
      setSelectedPaymentId(paymentMethods[0]?.id ?? "");
    }
  }, [paymentMethods, selectedPaymentId]);

  useEffect(() => {
    if (receiptFile === null) {
      setReceiptPreviewUrl(null);
      return;
    }

    if (
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      setReceiptPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(receiptFile);
    setReceiptPreviewUrl(objectUrl);

    return () => {
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [receiptFile]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const activePaymentIndex = paymentMethods.findIndex(
    (method) => method.id === selectedPaymentId,
  );
  const resolvedPaymentIndex = activePaymentIndex >= 0 ? activePaymentIndex : 0;
  const activePaymentMethod = paymentMethods[resolvedPaymentIndex] ?? null;
  const payable = selectedOffer
    ? getPayableAmount(selectedOffer.price, activePaymentMethod, usdRateDzd)
    : null;
  const isUsdPayable =
    payable !== null && payable.currency === "USD" && payable.usdAmount !== null;
  const payableLabel = selectedOffer
    ? isUsdPayable
      ? `${formatUsdAmount(payable.usdAmount as number)} $`
      : selectedOffer.price
    : null;

  const fulfillmentConfig = FULFILLMENT_CONFIG[product.fulfillmentType];

  const clearFieldError = useCallback((field: OrderValidationField): void => {
    setValidationErrors((prev) =>
      prev.filter(
        (error) =>
          error.field !== field &&
          error.field !== "banned" &&
          // The account and email errors share one input in this form.
          !(
            (field === "accountIdentifier" || field === "customerEmail") &&
            (error.field === "accountIdentifier" ||
              error.field === "customerEmail")
          ),
      ),
    );
    setSubmittedOrder(null);
  }, []);

  const selectPaymentMethod = useCallback(
    (methodId: string): void => {
      setSelectedPaymentId(methodId);
      setCopyState("idle");
      clearFieldError("paymentMethod");
      patchCheckoutDraft({
        productId: product.id,
        offerIndex: selectedOfferIndex,
        accountIdentifier,
        customerPhone,
        paymentMethodId: methodId,
      });
    },
    [
      accountIdentifier,
      clearFieldError,
      customerPhone,
      product.id,
      selectedOfferIndex,
    ],
  );

  const handlePaymentRadioKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
      const nextIndex = getNextRadioIndex(
        event.key,
        index,
        paymentMethods.length,
        dir === "rtl",
      );
      if (nextIndex === null) {
        return;
      }

      const nextMethod = paymentMethods[nextIndex];
      if (!nextMethod) {
        return;
      }

      event.preventDefault();
      selectPaymentMethod(nextMethod.id);
      paymentRadioRefs.current[nextIndex]?.focus();
    },
    [dir, paymentMethods, selectPaymentMethod],
  );

  const handleCopyAccount = useCallback(async (): Promise<void> => {
    if (activePaymentMethod === null) {
      return;
    }

    const copied = await copyTextToClipboard(activePaymentMethod.value);
    setCopyState(copied ? "copied" : "failed");

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }

    copyTimerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      copyTimerRef.current = null;
    }, 2400);
  }, [activePaymentMethod]);

  const applyReceiptFile = useCallback(
    (file: File | null): void => {
      setSubmittedOrder(null);
      if (file === null) {
        return;
      }

      const validation = validateReceiptFile(file);
      if (!validation.valid) {
        setReceiptFile(null);
        setReceiptUploadError(
          validation.reason === "invalidType"
            ? "validation.receiptInvalidType"
            : "validation.receiptTooLarge",
        );
        return;
      }

      setReceiptUploadError(null);
      setReceiptFile(file);
      clearFieldError("receipt");
    },
    [clearFieldError],
  );

  const handleReceiptInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      const file = event.target.files?.[0] ?? null;
      applyReceiptFile(file);
      event.target.value = "";
    },
    [applyReceiptFile],
  );

  const handleReceiptDrop = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault();
      setIsDraggingReceipt(false);
      const file = event.dataTransfer.files[0] ?? null;
      applyReceiptFile(file);
    },
    [applyReceiptFile],
  );

  const handleReceiptBoxClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      if (receiptFile !== null) {
        return;
      }
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("button") !== null
      ) {
        return;
      }
      receiptInputRef.current?.click();
    },
    [receiptFile],
  );

  const handleRemoveReceipt = useCallback((): void => {
    setReceiptFile(null);
    setReceiptUploadError(null);
    setSubmittedOrder(null);
    if (receiptInputRef.current) {
      receiptInputRef.current.value = "";
    }
  }, []);

  const hasServerOptions = (product.serverOptions?.length ?? 0) > 0;
  const hasTypedServer = !hasServerOptions && product.serverInput === "typed";
  const serverLabel = hasServerOptions
    ? (product.serverOptions?.find((option) => option.value === server)
        ?.label ?? server.trim())
    : server.trim();

  const handleSubmit = useCallback(
    (event: SyntheticEvent<HTMLFormElement>): void => {
      event.preventDefault();
      setSubmittedOrder(null);

      const errors = validateOrderSubmission({
        product,
        offer: selectedOffer,
        accountIdentifier,
        customerEmail: isCodeProduct(product)
          ? accountIdentifier
          : undefined,
        server,
        customerPhone,
        paymentMethod: activePaymentMethod,
        receiptFileName: receiptFile?.name ?? "",
        bannedIdentifiers,
      });

      if (errors.length > 0) {
        setValidationErrors(errors);

        const firstError = errors[0];
        if (
          firstError?.field === "accountIdentifier" ||
          firstError?.field === "customerEmail"
        ) {
          accountInputRef.current?.focus();
        } else if (firstError?.field === "server") {
          serverInputRef.current?.focus();
        } else if (firstError?.field === "customerPhone") {
          phoneInputRef.current?.focus();
        } else if (firstError?.field === "receipt") {
          receiptButtonRef.current?.focus();
        }
        return;
      }

      if (
        selectedOffer === null ||
        activePaymentMethod === null ||
        receiptFile === null
      ) {
        return;
      }

      setValidationErrors([]);

      setIsSubmitting(true);
      setSubmitFailed(false);
      void (async (): Promise<void> => {
        try {
          let receiptDataUrl: string | undefined;
          if (receiptFile.size <= 1_800_000) {
            receiptDataUrl = await Promise.race([
              new Promise<string | undefined>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => { resolve(typeof reader.result === "string" ? reader.result : undefined); };
              reader.onerror = () => { resolve(undefined); };
                reader.readAsDataURL(receiptFile);
              }),
              new Promise<undefined>((resolve) => { window.setTimeout(() => { resolve(undefined); }, 800); }),
            ]);
          }
          const submitted = await submitOrder({
            productId: product.id,
            offerId: selectedOffer.id,
            accountIdentifier: accountIdentifier.trim(),
            customerEmail: isCodeProduct(product) ? accountIdentifier.trim() : undefined,
            server: server.trim() ? serverLabel : undefined,
            customerPhone: customerPhone.trim(),
            paymentMethod: activePaymentMethod.name,
            receiptFileName: receiptFile.name,
            receiptDataUrl,
          });
          setSavedDetails(saveCustomerDetails({
            productId: product.id,
            playerId: accountIdentifier.trim(),
            paymentMethodId: activePaymentMethod.id,
          }));
          onOrderSent?.({
            productId: product.id,
            productName: product.name,
            offerId: selectedOffer.id,
            offerLabel: selectedOffer.label,
            amountLabel: payableLabel ?? selectedOffer.price,
            paymentMethodName: activePaymentMethod.name,
            accountIdentifier: accountIdentifier.trim(),
            customerEmail: isCodeProduct(product) ? accountIdentifier.trim() : undefined,
            fulfillmentType: product.fulfillmentType,
            server: server.trim() ? serverLabel : undefined,
            orderCode: submitted.orderCode,
            status: submitted.status,
            etaMinutes: submitted.etaMinutes,
            preview: submitted.preview,
          });
          clearCheckoutDraft();
          setSubmittedOrder(submitted);
        } catch {
          setSubmitFailed(true);
        } finally {
          setIsSubmitting(false);
        }
      })();
    },
    [
      product,
      selectedOffer,
      accountIdentifier,
      server,
      serverLabel,
      customerPhone,
      activePaymentMethod,
      receiptFile,
      bannedIdentifiers,
      payableLabel,
      onOrderSent,
    ],
  );

  const handleClearSavedDetails = useCallback((): void => {
    setSavedDetails(clearSavedCustomerDetails());
    setAccountIdentifier("");
    const firstPaymentId = paymentMethods[0]?.id ?? "";
    setSelectedPaymentId(firstPaymentId);
    patchCheckoutDraft({
      productId: product.id,
      offerIndex: selectedOfferIndex,
      accountIdentifier: "",
      customerPhone,
      paymentMethodId: firstPaymentId,
    });
  }, [customerPhone, paymentMethods, product.id, selectedOfferIndex]);

  const accountError = validationErrors.find(
    (item) =>
      item.field === "accountIdentifier" || item.field === "customerEmail",
  );
  const liveEmailInvalid =
    isCodeProduct(product) &&
    accountTouched &&
    accountIdentifier.trim().length > 0 &&
    !isValidEmail(accountIdentifier);
  const liveIdResult =
    product.fulfillmentType === "id" &&
    accountTouched &&
    accountIdentifier.trim().length > 0
      ? validatePlayerId(
          accountIdentifier,
          resolvePlayerIdFormat(product),
        )
      : null;
  const accountErrorCode =
    accountError?.code ??
    (liveEmailInvalid
      ? "invalidEmail"
      : liveIdResult && !liveIdResult.valid
        ? liveIdResult.code
        : null);
  const accountErrorParams = accountError?.params ?? liveIdResult?.params;
  const phoneErrorCode = getFieldError(validationErrors, "customerPhone");
  const receiptErrorCode = getFieldError(validationErrors, "receipt");
  const paymentErrorCode = getFieldError(validationErrors, "paymentMethod");
  const offerErrorCode = getFieldError(validationErrors, "offer");
  const bannedErrorCode = getFieldError(validationErrors, "banned");
  const serverErrorCode = getFieldError(validationErrors, "server");

  const resolvedReceiptError =
    receiptUploadError ??
    (receiptErrorCode ? VALIDATION_KEY_MAP[receiptErrorCode] : null);

  return (
    <form
      className="sf-manifest"
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby={headingId}
    >
      {bannedErrorCode ? (
        <StatusBanner
          tone="error"
          surface="dark"
          message={t(VALIDATION_KEY_MAP[bannedErrorCode])}
        />
      ) : null}

      {offerErrorCode ? (
        <StatusBanner
          tone="error"
          surface="dark"
          message={t(VALIDATION_KEY_MAP[offerErrorCode])}
        />
      ) : null}

      {paymentErrorCode ? (
        <StatusBanner
          tone="error"
          surface="dark"
          message={t(VALIDATION_KEY_MAP[paymentErrorCode])}
        />
      ) : null}

      <div className="sf-step-head">
        <span className="sf-step-circle" aria-hidden="true">
          2
        </span>
        <h2 className="sf-step-head__title">{t("checkout.stepDetails")}</h2>
      </div>

      <div className="sf-field-grid">
        <div className="sf-field">
          <label htmlFor={accountInputId} className="sf-field__label">
            <span className="sf-field__label-main">
              {product.fulfillmentType === "email" ? (
                <MailIcon size={15} className="sf-field__label-icon" />
              ) : (
                <UserIdIcon size={15} className="sf-field__label-icon" />
              )}
              <span>{t(fulfillmentConfig.labelKey)}</span>
            </span>
            <span className="sf-field__req">{t("order.requiredField")}</span>
          </label>
          <input
            ref={accountInputRef}
            id={accountInputId}
            name="accountIdentifier"
            type={fulfillmentConfig.inputType}
            inputMode={fulfillmentConfig.inputMode}
            autoComplete={fulfillmentConfig.autoComplete}
            required
            aria-required="true"
            dir={accountIdentifier.length > 0 ? "ltr" : undefined}
            value={accountIdentifier}
            placeholder={t(fulfillmentConfig.placeholderKey)}
            onBlur={() => {
              setAccountTouched(true);
              setAccountIdentifier((prev) => prev.trim());
            }}
            aria-invalid={accountErrorCode !== null}
            aria-describedby={accountErrorCode ? accountErrorId : undefined}
            className={
              accountErrorCode
                ? "sf-input sf-input--error tabular-nums"
                : "sf-input tabular-nums"
            }
            onChange={(event) => {
              const nextValue = event.target.value;
              setAccountIdentifier(nextValue);
              clearFieldError("accountIdentifier");
              patchCheckoutDraft({
                productId: product.id,
                offerIndex: selectedOfferIndex,
                accountIdentifier: nextValue,
                customerPhone,
                paymentMethodId: activePaymentMethod?.id ?? "",
              });
            }}
          />
          {accountErrorCode ? (
            <p id={accountErrorId} className="sf-field__error" role="alert">
              {t(VALIDATION_KEY_MAP[accountErrorCode], accountErrorParams)}
            </p>
          ) : null}
          <IdNotice fulfillmentType={product.fulfillmentType} />
        </div>

        {hasServerOptions || hasTypedServer ? (
          <div className="sf-field">
            <label htmlFor={serverInputId} className="sf-field__label">
              <span className="sf-field__label-main">
                <UserIdIcon size={15} className="sf-field__label-icon" />
                <span>
                  {t(
                    hasServerOptions
                      ? "order.serverLabel"
                      : "order.serverTypedLabel",
                  )}
                </span>
              </span>
              <span className="sf-field__req">{t("order.requiredField")}</span>
            </label>
            {hasServerOptions ? (
              <span className="sf-select-wrap">
                <select
                  ref={(element) => {
                    serverInputRef.current = element;
                  }}
                  id={serverInputId}
                  name="server"
                  required
                  aria-required="true"
                  value={server}
                  aria-invalid={serverErrorCode !== null}
                  aria-describedby={serverErrorCode ? serverErrorId : undefined}
                  className={
                    serverErrorCode
                      ? "sf-input sf-select sf-input--error"
                      : "sf-input sf-select"
                  }
                  onChange={(event) => {
                    setServer(event.target.value);
                    clearFieldError("server");
                  }}
                >
                  <option value="">{t("order.serverPlaceholder")}</option>
                  {product.serverOptions?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </span>
            ) : (
              <>
                <input
                  ref={(element) => {
                    serverInputRef.current = element;
                  }}
                  id={serverInputId}
                  name="server"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  aria-required="true"
                  dir={server.length > 0 ? "ltr" : undefined}
                  value={server}
                  placeholder={t("order.serverTypedPlaceholder")}
                  aria-invalid={serverErrorCode !== null}
                  aria-describedby={
                    serverErrorCode ? serverErrorId : `${serverInputId}-hint`
                  }
                  className={
                    serverErrorCode
                      ? "sf-input sf-input--error tabular-nums"
                      : "sf-input tabular-nums"
                  }
                  onBlur={() => {
                    setServer((prev) => prev.trim());
                  }}
                  onChange={(event) => {
                    setServer(event.target.value);
                    clearFieldError("server");
                  }}
                />
                <p id={`${serverInputId}-hint`} className="sf-field__hint">
                  {t("order.serverTypedHint")}
                </p>
              </>
            )}
            {serverErrorCode ? (
              <p id={serverErrorId} className="sf-field__error" role="alert">
                {t(VALIDATION_KEY_MAP[serverErrorCode])}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="sf-field">
          <label htmlFor={phoneInputId} className="sf-field__label">
            <span className="sf-field__label-main">
              <PhoneIcon size={15} className="sf-field__label-icon" />
              <span>{t("order.phoneLabel")}</span>
            </span>
            <span className="sf-field__req">{t("order.requiredField")}</span>
          </label>
          <input
            ref={phoneInputRef}
            id={phoneInputId}
            name="customerPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            aria-required="true"
            dir={customerPhone.length > 0 ? "ltr" : undefined}
            value={customerPhone}
            placeholder={t("order.phonePlaceholder")}
            aria-invalid={phoneErrorCode !== null}
            aria-describedby={phoneErrorCode ? phoneErrorId : undefined}
            className={
              phoneErrorCode
                ? "sf-input sf-input--error tabular-nums"
                : "sf-input tabular-nums"
            }
            onChange={(event) => {
              const nextPhone = event.target.value;
              setCustomerPhone(nextPhone);
              clearFieldError("customerPhone");
              patchCheckoutDraft({
                productId: product.id,
                offerIndex: selectedOfferIndex,
                accountIdentifier,
                customerPhone: nextPhone,
                paymentMethodId: activePaymentMethod?.id ?? "",
              });
            }}
          />
          {phoneErrorCode ? (
            <p id={phoneErrorId} className="sf-field__error" role="alert">
              {t(VALIDATION_KEY_MAP[phoneErrorCode])}
            </p>
          ) : null}
        </div>
      </div>

      {hasSavedCustomerDetails(savedDetails) ? (
        <div className="sf-saved-details">
          <p className="sf-saved-details__hint">
            {t("order.savedDetailsHint")}
          </p>
          <button
            type="button"
            className="sf-saved-details__clear"
            onClick={handleClearSavedDetails}
          >
            <TrashIcon size={15} />
            <span>{t("order.clearSavedDetails")}</span>
          </button>
        </div>
      ) : null}

      <div className="sf-step-head">
        <span className="sf-step-circle" aria-hidden="true">
          3
        </span>
        <h2 className="sf-step-head__title">{t("checkout.stepPayment")}</h2>
      </div>

      <div className="sf-pay-group">
        <span className="sf-sub-label">{t("order.paymentTitle")}</span>

        {paymentMethods.length > 0 ? (
          <>
            <div
              className="sf-pay-chips"
              role="radiogroup"
              aria-label={t("order.paymentTitle")}
            >
              {paymentMethods.map((method, index) => {
                const isActive = activePaymentMethod?.id === method.id;
                return (
                  <button
                    key={method.id}
                    ref={(element) => {
                      paymentRadioRefs.current[index] = element;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    tabIndex={index === resolvedPaymentIndex ? 0 : -1}
                    className={
                      isActive
                        ? "sf-pay-chip sf-pay-chip--active"
                        : "sf-pay-chip"
                    }
                    onClick={() => {
                      selectPaymentMethod(method.id);
                    }}
                    onKeyDown={(event) => {
                      handlePaymentRadioKeyDown(event, index);
                    }}
                  >
                    {isActive ? <CheckIcon size={14} /> : null}
                    <span className="ltr-value">{method.name}</span>
                    <span className="sf-pay-chip__currency" aria-hidden="true">
                      {method.currency === "USD" ? "$" : "DA"}
                    </span>
                  </button>
                );
              })}
            </div>

            {activePaymentMethod ? (
              <div className="sf-rip-bar">
                <div key={activePaymentMethod.id} className="sf-rip-bar__info">
                  <span className="sf-rip-bar__label">
                    {isLatinLeading(activePaymentMethod.accountLabel) ? (
                      <span className="ltr-value">
                        {activePaymentMethod.accountLabel}
                      </span>
                    ) : (
                      activePaymentMethod.accountLabel
                    )}
                  </span>
                  <code className="sf-rip-bar__value tabular-nums">
                    <span className="ltr-value">
                      {activePaymentMethod.value}
                    </span>
                  </code>
                </div>

                <button
                  type="button"
                  className={
                    copyState === "copied"
                      ? "sf-copy-btn sf-copy-btn--copied"
                      : "sf-copy-btn"
                  }
                  onClick={() => {
                    void handleCopyAccount();
                  }}
                >
                  {copyState === "copied" ? (
                    <CheckIcon size={15} />
                  ) : (
                    <CopyIcon size={15} />
                  )}
                  <span>
                    {copyState === "copied"
                      ? t("order.copied")
                      : t("order.copyAccount")}
                  </span>
                </button>
              </div>
            ) : null}

            {selectedOffer && payable ? (
              <div className="sf-pay-amount" aria-live="polite">
                <span className="sf-pay-amount__label">
                  {t("order.amountToPay")}
                </span>
                <strong className="sf-pay-amount__value ltr-value tabular-nums">
                  {payableLabel}
                </strong>
              </div>
            ) : null}

            <div className="sr-only" aria-live="polite">
              {copyState === "copied" ? t("order.copied") : ""}
              {copyState === "failed" ? t("order.copyFailed") : ""}
            </div>

            {copyState === "failed" ? (
              <p className="sf-field__error" role="alert">
                {t("order.copyFailed")}
              </p>
            ) : null}
          </>
        ) : (
          <StatusBanner
            tone="warning"
            surface="dark"
            message={t("admin.payments.empty")}
          />
        )}
      </div>

      <div className="sf-receipt">
        <span className="sf-sub-label">
          <span>{t("order.receiptTitle")}</span>
          <span className="sf-field__req">{t("order.requiredField")}</span>
        </span>

        <input
          ref={receiptInputRef}
          id={receiptInputId}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          aria-label={t("order.receiptUploadCta")}
          aria-describedby={resolvedReceiptError ? receiptErrorId : undefined}
          onChange={handleReceiptInputChange}
        />

        <div
          className={[
            "sf-receipt__box",
            receiptFile === null ? "sf-receipt__box--clickable" : "",
            isDraggingReceipt ? "sf-receipt__box--dragging" : "",
            resolvedReceiptError ? "sf-receipt__box--error" : "",
            receiptFile ? "sf-receipt__box--attached" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={handleReceiptBoxClick}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDraggingReceipt(true);
          }}
          onDragLeave={() => {
            setIsDraggingReceipt(false);
          }}
          onDrop={handleReceiptDrop}
        >
          {receiptFile ? (
            <div
              key={`${receiptFile.name}-${receiptFile.size}-${receiptFile.lastModified}`}
              className="sf-receipt__attached"
            >
              <div className="sf-receipt__preview-row">
                {receiptPreviewUrl ? (
                  <img
                    src={receiptPreviewUrl}
                    alt={receiptFile.name}
                    className="sf-receipt__thumb"
                    width={56}
                    height={56}
                  />
                ) : (
                  <span className="sf-receipt__icon-box" aria-hidden="true">
                    <CheckIcon size={18} />
                  </span>
                )}
                <div className="sf-receipt__file-meta">
                  <p className="sf-receipt__file-name">
                    {t("order.receiptAttached", { fileName: receiptFile.name })}
                  </p>
                  <p className="sf-receipt__hint">{t("order.readyStateInApp")}</p>
                </div>
              </div>

              <div className="sf-receipt__actions">
                <button
                  ref={receiptButtonRef}
                  type="button"
                  className="sf-receipt__btn"
                  onClick={() => {
                    receiptInputRef.current?.click();
                  }}
                >
                  {t("order.receiptChangeCta")}
                </button>
                <button
                  type="button"
                  className="sf-receipt__btn sf-receipt__btn--remove"
                  onClick={handleRemoveReceipt}
                >
                  <TrashIcon size={15} />
                  <span>{t("order.receiptRemoveCta")}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="sf-receipt__empty">
              <div className="sf-receipt__prompt">
                <span className="sf-receipt__icon-box" aria-hidden="true">
                  <UploadIcon size={18} />
                </span>
                <p className="sf-receipt__title">
                  {t("order.receiptPromptTitle")}
                </p>
              </div>

              <button
                ref={receiptButtonRef}
                type="button"
                className="sf-receipt__btn"
                onClick={() => {
                  receiptInputRef.current?.click();
                }}
              >
                {t("order.receiptChooseBtn")}
              </button>
            </div>
          )}
        </div>

        {resolvedReceiptError ? (
          <p id={receiptErrorId} className="sf-field__error" role="alert">
            {t(resolvedReceiptError)}
          </p>
        ) : null}

        <p className="sf-receipt__rule">
          <AlertTriangleIcon size={15} className="sf-receipt__rule-icon" />
          <span>{t("checkout.receiptShortRule")}</span>
        </p>
      </div>

      {submittedOrder ? (
        <StatusBanner
          tone="success"
          surface="dark"
          message={t(submittedOrder.preview ? "order.previewReceived" : "order.received", {
            code: submittedOrder.orderCode,
            minutes: String(submittedOrder.etaMinutes),
          })}
        />
      ) : null}
      {submitFailed ? (
        <StatusBanner tone="error" surface="dark" message={t("order.submitFailed")} />
      ) : null}

      <div className="sf-submit-bar">
        <button type="submit" className="sf-cta-btn sf-submit-btn" disabled={isSubmitting}>
        <span className="sf-cta-btn__lead">
          <SendIcon size={18} />
          <span>{t(isSubmitting ? "order.submitting" : "order.submitInApp")}</span>
        </span>
          {selectedOffer ? (
            <span className="sf-cta-btn__total ltr-value tabular-nums">
              {payableLabel ?? selectedOffer.price}
            </span>
          ) : null}
        </button>
      </div>
    </form>
  );
}
