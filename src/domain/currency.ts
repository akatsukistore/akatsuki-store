import { extractNumericPrice } from "./catalog";
import type { PaymentCurrency, PaymentMethod } from "./types";

/**
 * Owner's pricing rule: a $1-cost offer is priced at 300 DZD, but 300 DZD is
 * worth 1.103 USD to him, so USD payments convert at 300 / 1.103 ≈ 271.99
 * DZD per 1 USD (not price / 300). Editable in /admin store settings.
 */
export const DEFAULT_USD_RATE_DZD = 271.99;

export function getUsdRateDzd(rate: number | undefined): number {
  return rate !== undefined && Number.isFinite(rate) && rate > 0
    ? rate
    : DEFAULT_USD_RATE_DZD;
}

export function getPaymentCurrency(
  method: PaymentMethod | null | undefined,
): PaymentCurrency {
  return method?.currency ?? "DZD";
}

export function convertDzdToUsd(dzdAmount: number, rateDzd: number): number {
  return dzdAmount / getUsdRateDzd(rateDzd);
}

export function formatUsdAmount(usdAmount: number): string {
  return usdAmount.toFixed(3);
}

export function formatRateDzd(rateDzd: number): string {
  return String(Math.round(getUsdRateDzd(rateDzd) * 100) / 100);
}

export interface PayableAmount {
  currency: PaymentCurrency;
  dzdAmount: number | null;
  usdAmount: number | null;
  rateDzd: number;
}

export function getPayableAmount(
  priceLabel: string,
  method: PaymentMethod | null | undefined,
  rateDzd: number | undefined,
): PayableAmount {
  const rate = getUsdRateDzd(rateDzd);
  const dzdAmount = extractNumericPrice(priceLabel);
  return {
    currency: getPaymentCurrency(method),
    dzdAmount,
    usdAmount: dzdAmount === null ? null : convertDzdToUsd(dzdAmount, rate),
    rateDzd: rate,
  };
}
