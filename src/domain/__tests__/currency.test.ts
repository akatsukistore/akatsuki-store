import { describe, expect, it } from "vitest";
import {
  DEFAULT_USD_RATE_DZD,
  convertDzdToUsd,
  formatUsdAmount,
  getPayableAmount,
} from "../currency";
import type { PaymentMethod } from "../types";

const binance: PaymentMethod = {
  id: "binance",
  name: "Binance ID",
  accountLabel: "Binance Pay ID",
  value: "541429837",
  currency: "USD",
};

const baridimob: PaymentMethod = {
  id: "baridimob",
  name: "BaridiMob",
  accountLabel: "BaridiMob RIP",
  value: "00799999002298148844",
};

describe("currency conversion", () => {
  it("converts DZD prices to USD at the owner rate (300 DA = 1.103 $)", () => {
    expect(formatUsdAmount(convertDzdToUsd(300, DEFAULT_USD_RATE_DZD))).toBe(
      "1.103",
    );
    expect(formatUsdAmount(convertDzdToUsd(290, DEFAULT_USD_RATE_DZD))).toBe(
      "1.066",
    );
    expect(formatUsdAmount(convertDzdToUsd(1450, DEFAULT_USD_RATE_DZD))).toBe(
      "5.331",
    );
  });

  it("parses grouped price labels and applies USD payment currency", () => {
    const payable = getPayableAmount("1,450 DA", binance, 271.99);
    expect(payable.currency).toBe("USD");
    expect(payable.dzdAmount).toBe(1450);
    expect(formatUsdAmount(payable.usdAmount ?? 0)).toBe("5.331");
  });

  it("defaults legacy payment methods to DZD and bad rates to the default", () => {
    const payable = getPayableAmount("290 DA", baridimob, 0);
    expect(payable.currency).toBe("DZD");
    expect(payable.rateDzd).toBe(DEFAULT_USD_RATE_DZD);
    expect(formatUsdAmount(payable.usdAmount ?? 0)).toBe("1.066");
  });
});
