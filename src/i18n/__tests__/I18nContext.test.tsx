import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  useI18n,
} from "../I18nContext";

function LocaleProbe() {
  const { locale, dir, setLocale, t } = useI18n();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="dir">{dir}</span>
      <span data-testid="sample">{t("nav.allGames")}</span>
      <button
        type="button"
        onClick={() => {
          setLocale("en");
        }}
      >
        Switch EN
      </button>
      <button
        type="button"
        onClick={() => {
          setLocale("fr");
        }}
      >
        Switch FR
      </button>
    </div>
  );
}

describe("I18nProvider", () => {
  afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, "", "/");
    document.documentElement.lang = "ar";
    document.documentElement.dir = "rtl";
  });

  it("defaults to ar (rtl), updates document dir/lang, and persists changes", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <LocaleProbe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("locale")).toHaveTextContent("ar");
    expect(screen.getByTestId("dir")).toHaveTextContent("rtl");
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");

    await user.click(screen.getByRole("button", { name: "Switch EN" }));

    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("dir")).toHaveTextContent("ltr");
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });

  it("respects ?lang=fr URL query parameter over stored locale", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    window.history.replaceState({}, "", "/?lang=fr");

    render(
      <I18nProvider>
        <LocaleProbe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("locale")).toHaveTextContent("fr");
    expect(screen.getByTestId("dir")).toHaveTextContent("ltr");
    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");
  });
});
