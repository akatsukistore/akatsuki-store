import { describe, expect, it } from "vitest";
import {
  isDismissalActive,
  isIosDevice,
  isStandaloneDisplay,
  PWA_DISMISS_COOLDOWN_MS,
} from "../pwaInstall";

describe("isStandaloneDisplay", () => {
  it("is true when either signal reports standalone", () => {
    expect(isStandaloneDisplay(true, false)).toBe(true);
    expect(isStandaloneDisplay(false, true)).toBe(true);
    expect(isStandaloneDisplay(true, true)).toBe(true);
  });

  it("is false in a regular browser tab", () => {
    expect(isStandaloneDisplay(false, false)).toBe(false);
  });
});

describe("isIosDevice", () => {
  it("detects iPhone and iPad user agents", () => {
    expect(
      isIosDevice(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
        "iPhone",
        5,
      ),
    ).toBe(true);
    expect(
      isIosDevice("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)", "iPad", 5),
    ).toBe(true);
  });

  it("detects iPadOS reporting as MacIntel with touch", () => {
    expect(
      isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5),
    ).toBe(true);
  });

  it("does not flag Android or desktop Mac", () => {
    expect(
      isIosDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8)", "Linux armv8l", 5),
    ).toBe(false);
    expect(
      isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0),
    ).toBe(false);
  });
});

describe("isDismissalActive", () => {
  const now = 1_800_000_000_000;

  it("is inactive without a stored dismissal", () => {
    expect(isDismissalActive(null, now)).toBe(false);
    expect(isDismissalActive("not-a-number", now)).toBe(false);
    expect(isDismissalActive("0", now)).toBe(false);
  });

  it("is active within the cooldown and inactive after it", () => {
    expect(isDismissalActive(String(now - 1000), now)).toBe(true);
    expect(
      isDismissalActive(String(now - PWA_DISMISS_COOLDOWN_MS + 1000), now),
    ).toBe(true);
    expect(
      isDismissalActive(String(now - PWA_DISMISS_COOLDOWN_MS - 1000), now),
    ).toBe(false);
  });
});
