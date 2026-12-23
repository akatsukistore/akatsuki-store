import { describe, expect, it } from "vitest";
import {
  extractDigits,
  isOrderBanned,
  normalizeIdentifier,
} from "../banCheck";

describe("banCheck", () => {
  it("extracts digits from formatted strings", () => {
    expect(extractDigits("+213 658-61.38.28")).toBe("213658613828");
    expect(extractDigits("ID: 5123 456 789")).toBe("5123456789");
    expect(extractDigits("no-digits")).toBe("");
  });

  it("normalizes identifiers by trimming and lowercasing", () => {
    expect(normalizeIdentifier("  ShadowPlayer@Mail.COM  ")).toBe(
      "shadowplayer@mail.com",
    );
  });

  it("matches banned account identifiers case-insensitively", () => {
    expect(
      isOrderBanned("  GhostUser ", "0550112233", ["ghostuser", "999999"]),
    ).toBe(true);
  });

  it("matches exact numeric player IDs even with spacing", () => {
    expect(isOrderBanned("512 345 678", "0550112233", ["512345678"])).toBe(
      true,
    );
  });

  it("matches Algerian phone numbers via last 9 digits across local and +213 formats", () => {
    expect(isOrderBanned("123456", "+213 658 61 38 28", ["0658613828"])).toBe(
      true,
    );
    expect(isOrderBanned("123456", "0658613828", ["+213658613828"])).toBe(true);
  });

  it("does not trigger last-9-digit matching for numbers shorter than 9 digits", () => {
    expect(isOrderBanned("123456", "06586138", ["6586138"])).toBe(false);
  });

  it("ignores blank entries and allows non-banned orders", () => {
    expect(
      isOrderBanned("512345678", "0550112233", ["", "   ", "987654321"]),
    ).toBe(false);
  });
});
