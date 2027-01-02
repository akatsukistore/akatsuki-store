import { useEffect, useState, type ReactElement } from "react";
import { fetchOrderStatus } from "@/services/orderApi";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  ReceiptIcon,
  RefreshIcon,
  TrashIcon,
} from "@/components/Icons";
import { sanitizeAssetUrl } from "@/domain/catalog";
import type { Product } from "@/domain/types";
import { useI18n } from "@/i18n/I18nContext";
import type { SavedOrder } from "./customerActivity";
import { isLatinLeading } from "./storefrontUtils";

export interface OrdersViewProps {
  orders: readonly SavedOrder[];
  products: readonly Product[];
  onNavigateHome: () => void;
  onReorder: (order: SavedOrder) => void;
  onDeleteOrder: (orderId: string) => void;
  onClearOrders: () => void;
}

export function OrdersView({
  orders,
  products,
  onNavigateHome,
  onReorder,
  onDeleteOrder,
  onClearOrders,
}: OrdersViewProps): ReactElement {
  const { locale, t } = useI18n();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    const coded = orders.filter((o) => o.orderCode && !o.preview);
    void Promise.all(coded.map(async (o) => {
      const live = await fetchOrderStatus(o.orderCode as string);
      if (!cancelled && live) setLiveStatus((prev) => ({ ...prev, [o.id]: live.status }));
    }));
    return () => { cancelled = true; };
  }, [orders]);

  const formatDate = (iso: string): string =>
    new Intl.DateTimeFormat(
      locale === "ar" ? "ar-DZ" : locale === "fr" ? "fr-DZ" : "en-GB",
      { dateStyle: "medium", timeStyle: "short" },
    ).format(new Date(iso));

  const orderEmail = (order: SavedOrder): string | null => {
    if (order.customerEmail && order.customerEmail.trim().length > 0) {
      return order.customerEmail.trim();
    }
    // Orders saved before customerEmail existed: the account identifier
    // of an email-fulfillment product is the delivery email.
    const product = products.find((item) => item.id === order.productId);
    if (order.fulfillmentType === "email" || product?.fulfillmentType === "email") {
      return order.accountIdentifier;
    }
    return null;
  };

  const handleCopy = async (order: SavedOrder): Promise<void> => {
    const email = orderEmail(order);
    const details = [
      `${order.productName} — ${order.offerLabel}`,
      `${t("orders.amount")}: ${order.amountLabel}`,
      `${t("orders.payment")}: ${order.paymentMethodName}`,
      email
        ? `${t("orders.email")}: ${email}`
        : `${t("orders.account")}: ${order.accountIdentifier}`,
      ...(order.server
        ? [`${t("orders.server")}: ${order.server}`]
        : []),
      formatDate(order.createdAt),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(details);
      setCopiedId(order.id);
      window.setTimeout(() => {
        setCopiedId(null);
      }, 2400);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="sf-orders">
      <div className="sf-orders__inner">
        <button
          type="button"
          className="sf-back-btn"
          onClick={onNavigateHome}
        >
          <ArrowLeftIcon size={16} />
          <span>{t("orders.backHome")}</span>
        </button>

        <div className="sf-catalog-head">
          <h1 className="sf-catalog-head__title sf-catalog-head__title--icon">
            <span className="sf-catalog-head__icon" aria-hidden="true">
              <ReceiptIcon size={18} />
            </span>
            <span>{t("orders.title")}</span>
          </h1>
          {orders.length > 0 ? (
            <button
              type="button"
              className="sf-orders__clear"
              onClick={onClearOrders}
            >
              {t("orders.clearAll")}
            </button>
          ) : null}
        </div>
        <p className="sf-orders__subtitle">{t("orders.subtitle")}</p>

        {orders.length === 0 ? (
          <div className="sf-empty-sheet">
            <p className="sf-empty-sheet__text">{t("orders.empty")}</p>
            <button
              type="button"
              className="sf-empty-sheet__btn"
              onClick={onNavigateHome}
            >
              {t("orders.backHome")}
            </button>
          </div>
        ) : (
          <ul className="sf-orders__list">
            {orders.map((order) => {
              const product = products.find(
                (item) => item.id === order.productId,
              );
              const coverUrl = product
                ? sanitizeAssetUrl(product.imageUrl)
                : "";
              return (
                <li key={order.id} className="sf-order-card">
                  <div className="sf-order-card__main">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt=""
                        className="sf-order-card__thumb"
                        width={52}
                        height={52}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span
                        className="sf-order-card__thumb sf-order-card__thumb--fallback"
                        aria-hidden="true"
                      />
                    )}
                    <div className="sf-order-card__text">
                      <p className="sf-order-card__title">
                        {isLatinLeading(order.productName) ? (
                          <span className="ltr-value">{order.productName}</span>
                        ) : (
                          order.productName
                        )}
                        {" — "}
                        {isLatinLeading(order.offerLabel) ? (
                          <span className="ltr-value">{order.offerLabel}</span>
                        ) : (
                          order.offerLabel
                        )}
                      </p>
                      <p className="sf-order-card__meta tabular-nums">
                        {t("orders.sentOn", {
                          date: formatDate(order.createdAt),
                        })}
                      </p>
                      <p className="sf-order-card__meta">
                        {t("orders.payment")}:{" "}
                        <span className="ltr-value">
                          {order.paymentMethodName}
                        </span>
                        {" · "}
                        {orderEmail(order)
                          ? t("orders.email")
                          : t("orders.account")}
                        :{" "}
                        <span className="ltr-value tabular-nums">
                          {orderEmail(order) ?? order.accountIdentifier}
                        </span>
                        {order.server ? (
                          <>
                            {" · "}
                            {t("orders.server")}:{" "}
                            <span className="ltr-value">{order.server}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <strong className="sf-order-card__amount ltr-value tabular-nums">
                      {order.amountLabel}
                    </strong>
                  </div>
                  {order.orderCode ? (
                    <div className="sf-order-status" aria-label={t("orders.code")}>
                      <span className="sf-order-status__code ltr-value">{order.orderCode}</span>
                      {order.preview ? <span className="sf-order-status__preview">{t("orders.preview")}</span> : null}
                      <ol className="sf-order-steps">
                        {(["received", "in_progress", "completed"] as const).map((step) => {
                          const current = liveStatus[order.id] ?? order.status ?? "received";
                          const orderIdx = ["received", "in_progress", "completed"].indexOf(current);
                          const stepIdx = ["received", "in_progress", "completed"].indexOf(step);
                          return (
                            <li key={step} className={stepIdx <= orderIdx ? "is-done" : ""}>
                              <span className="sf-order-steps__dot" />
                              <span>{t(`orders.status.${step}`)}</span>
                            </li>
                          );
                        })}
                      </ol>
                      <span className="sf-order-status__eta">
                        {t("orders.eta", { minutes: String(order.etaMinutes ?? 5) })}
                      </span>
                    </div>
                  ) : null}
                  <div className="sf-order-card__actions">
                    <button
                      type="button"
                      className="sf-order-card__reorder"
                      onClick={() => {
                        onReorder(order);
                      }}
                    >
                      <RefreshIcon size={15} />
                      <span>{t("orders.reorder")}</span>
                    </button>
                    <button
                      type="button"
                      className="sf-order-card__btn"
                      onClick={() => {
                        void handleCopy(order);
                      }}
                    >
                      {copiedId === order.id ? (
                        <CheckIcon size={15} />
                      ) : (
                        <CopyIcon size={15} />
                      )}
                      <span>
                        {copiedId === order.id
                          ? t("orders.copied")
                          : t("orders.copyDetails")}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="sf-order-card__btn sf-order-card__btn--danger"
                      aria-label={`${t("orders.delete")} ${order.productName}`}
                      onClick={() => {
                        onDeleteOrder(order.id);
                      }}
                    >
                      <TrashIcon size={15} />
                      <span>{t("orders.delete")}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
