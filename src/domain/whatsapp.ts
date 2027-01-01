import { extractDigits } from "./banCheck";
import { formatUsdAmount } from "./currency";
import type { FulfillmentType, OrderSubmission } from "./types";

const ALGERIA_COUNTRY_CODE = "213";
const LOCAL_ALGERIAN_PHONE_LENGTH = 10;

const FULFILLMENT_LABELS: Readonly<Record<FulfillmentType, string>> = {
  id: "Player ID",
  user: "Username",
  email: "Email",
};

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = extractDigits(raw);
  if (digits.length === 0) {
    return "";
  }

  if (digits.startsWith("00") && digits.length > 2) {
    return digits.slice(2);
  }

  if (digits.length === LOCAL_ALGERIAN_PHONE_LENGTH && digits.startsWith("0")) {
    return `${ALGERIA_COUNTRY_CODE}${digits.slice(1)}`;
  }

  return digits;
}

function payableLine(order: OrderSubmission): string {
  if (order.paymentCurrency === "USD" && order.usdAmount !== undefined) {
    return `Amount to Pay: ${formatUsdAmount(order.usdAmount)} USD`;
  }
  return `Amount to Pay: ${order.offerPrice.trim()}`;
}

export function formatOrderMessage(order: OrderSubmission): string {
  const accountLabel = FULFILLMENT_LABELS[order.fulfillmentType];
  const isEmailCode = order.fulfillmentType === "email";
  const deliveryEmail = (
    order.customerEmail ?? (isEmailCode ? order.accountIdentifier : "")
  ).trim();
  const lines = [
    "akatsuki-Store Order",
    `Product: ${order.productName.trim()}`,
    `Offer: ${order.offerLabel.trim()}`,
    `Price: ${order.offerPrice.trim()}`,
    payableLine(order),
    ...(isEmailCode
      ? [
          "Delivery: Code by email",
          `Email: ${deliveryEmail}`,
        ]
      : [
          `${accountLabel}: ${order.accountIdentifier.trim()}`,
          ...(deliveryEmail.length > 0
            ? [`Email: ${deliveryEmail}`]
            : []),
        ]),
    ...(order.server && order.server.trim().length > 0
      ? [`Server: ${order.server.trim()}`]
      : []),
    `Phone: ${order.customerPhone.trim()}`,
    `Payment Method: ${order.paymentMethodName.trim()}`,
    `Receipt: ${order.receiptFileName.trim()} (attached in chat)`,
  ];

  return lines.join("\n");
}

export function buildWhatsAppOrderUrl(
  storePhone: string,
  order: OrderSubmission,
): string {
  const normalizedPhone = normalizeWhatsAppNumber(storePhone);
  const encodedMessage = encodeURIComponent(formatOrderMessage(order));
  return `https://wa.me/${normalizedPhone}?text=${encodedMessage}`;
}

export function buildWhatsAppGreetingUrl(
  storePhone: string,
  message: string,
): string {
  const normalizedPhone = normalizeWhatsAppNumber(storePhone);
  if (!normalizedPhone) {
    return "";
  }
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
