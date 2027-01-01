import { describe, expect, it } from "vitest";
import type { OrderSubmission } from "../types";
import {
  buildWhatsAppOrderUrl,
  formatOrderMessage,
  normalizeWhatsAppNumber,
} from "../whatsapp";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;
const DASH_PUNCTUATION_PATTERN = /[\u2013\u2014]/;

const baseOrder: OrderSubmission = {
  productName: "Free Fire",
  offerLabel: "110 Diamonds",
  offerPrice: "290 DA",
  fulfillmentType: "id",
  accountIdentifier: "5123456789",
  customerPhone: "0550123456",
  paymentMethodName: "BaridiMob",
  receiptFileName: "receipt-baridimob.jpg",
};

describe("whatsapp", () => {
  it("normalizes local 10-digit Algerian numbers starting with 0 to 213", () => {
    expect(normalizeWhatsAppNumber("0658613828")).toBe("213658613828");
    expect(normalizeWhatsAppNumber("06 58 61 38 28")).toBe("213658613828");
  });

  it("preserves international numbers and strips 00 prefix", () => {
    expect(normalizeWhatsAppNumber("+213 658 613 828")).toBe("213658613828");
    expect(normalizeWhatsAppNumber("00213658613828")).toBe("213658613828");
  });

  it("formats structured multi-line order messages without emojis or em dashes", () => {
    const idMessage = formatOrderMessage(baseOrder);
    expect(idMessage).toContain("Product: Free Fire");
    expect(idMessage).toContain("Offer: 110 Diamonds");
    expect(idMessage).toContain("Price: 290 DA");
    expect(idMessage).toContain("Amount to Pay: 290 DA");
    expect(idMessage).toContain("Player ID: 5123456789");
    expect(idMessage).toContain("Phone: 0550123456");
    expect(idMessage).toContain("Payment Method: BaridiMob");
    expect(idMessage).toContain("Receipt: receipt-baridimob.jpg");
    expect(EMOJI_PATTERN.test(idMessage)).toBe(false);
    expect(DASH_PUNCTUATION_PATTERN.test(idMessage)).toBe(false);

    const userMessage = formatOrderMessage({
      ...baseOrder,
      fulfillmentType: "user",
      accountIdentifier: "akatsuki_player",
    });
    expect(userMessage).toContain("Username: akatsuki_player");

    const emailMessage = formatOrderMessage({
      ...baseOrder,
      fulfillmentType: "email",
      accountIdentifier: "gamer@example.com",
    });
    expect(emailMessage).toContain("Delivery: Code by email");
    expect(emailMessage).toContain("Email: gamer@example.com");
    expect(emailMessage).not.toContain("Player ID:");
  });

  it("prefers the explicit customer email for code orders", () => {
    const message = formatOrderMessage({
      ...baseOrder,
      fulfillmentType: "email",
      accountIdentifier: "gamer@example.com",
      customerEmail: "buyer@example.dz",
    });
    expect(message).toContain("Email: buyer@example.dz");
    expect(message).not.toContain("gamer@example.com");

    const directWithEmail = formatOrderMessage({
      ...baseOrder,
      customerEmail: "buyer@example.dz",
    });
    expect(directWithEmail).toContain("Player ID: 5123456789");
    expect(directWithEmail).toContain("Email: buyer@example.dz");
    expect(formatOrderMessage(baseOrder)).not.toContain("Email:");
  });

  it("includes the USD payable amount, DZD equivalent and rate for crypto payments", () => {
    const message = formatOrderMessage({
      ...baseOrder,
      paymentMethodName: "Binance ID",
      paymentCurrency: "USD",
      usdAmount: 290 / 271.99,
      usdRateDzd: 271.99,
    });
    expect(message).toContain(
      "Amount to Pay: 1.066 USD",
    );
    expect(message).toContain("Payment Method: Binance ID");
  });

  it("builds a properly encoded wa.me URL", () => {
    const url = buildWhatsAppOrderUrl("0658613828", baseOrder);
    expect(url.startsWith("https://wa.me/213658613828?text=")).toBe(true);
    const decoded = decodeURIComponent(url.split("?text=")[1] ?? "");
    expect(decoded).toBe(formatOrderMessage(baseOrder));
  });

  it("includes the server line only when a server was chosen", () => {
    expect(formatOrderMessage({ ...baseOrder, server: "Europe" })).toContain(
      "Server: Europe",
    );
    expect(formatOrderMessage(baseOrder)).not.toContain("Server:");
  });
});
