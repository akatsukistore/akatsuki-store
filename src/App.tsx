import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { flushSync } from "react-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { StoreDataProvider } from "@/context/StoreDataContext";
import { StorefrontPage } from "@/features/storefront/StorefrontPage";
import { I18nProvider, useI18n } from "@/i18n/I18nContext";

const AdminPage = lazy(() =>
  import("@/features/admin/AdminPage").then((module) => ({
    default: module.AdminPage,
  })),
);

export type StorefrontView =
  | { kind: "home" }
  | { kind: "game"; productId: string }
  | { kind: "checkout"; productId: string; offerIndex: number }
  | { kind: "about" }
  | { kind: "policy" };

export type AppRoute =
  | { kind: "admin" }
  | { kind: "storefront"; view: StorefrontView };

type NavTransitionDirection = "forward" | "back" | "swap";

interface DocumentWithViewTransition extends Document {
  startViewTransition: Document["startViewTransition"];
}

let activeTransitionToken = 0;

function hasViewTransitionApi(
  doc: Document,
): doc is DocumentWithViewTransition {
  return (
    "startViewTransition" in doc &&
    typeof doc.startViewTransition === "function"
  );
}

function getRouteProductId(route: AppRoute): string | null {
  if (
    route.kind !== "storefront" ||
    (route.view.kind !== "game" && route.view.kind !== "checkout")
  ) {
    return null;
  }
  return route.view.productId;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getStorefrontViewDepth(view: StorefrontView): number {
  if (view.kind === "home") {
    return 0;
  }
  if (view.kind === "checkout") {
    return 2;
  }
  return 1;
}

function resolveNavDirection(
  from: AppRoute,
  to: AppRoute,
): NavTransitionDirection {
  if (from.kind !== to.kind) {
    return "swap";
  }
  if (from.kind === "storefront" && to.kind === "storefront") {
    const fromDepth = getStorefrontViewDepth(from.view);
    const toDepth = getStorefrontViewDepth(to.view);
    if (toDepth > fromDepth) {
      return "forward";
    }
    if (toDepth < fromDepth) {
      return "back";
    }
  }
  return "swap";
}

function transitionRouteUpdate(
  update: () => void,
  direction: NavTransitionDirection,
  onFinished?: () => void,
): void {
  const token = ++activeTransitionToken;

  if (
    typeof document === "undefined" ||
    !hasViewTransitionApi(document) ||
    prefersReducedMotion()
  ) {
    update();
    onFinished?.();
    return;
  }

  document.documentElement.dataset.navDir = direction;

  try {
    const transition = document.startViewTransition(() => {
      flushSync(update);
    });
    void transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (activeTransitionToken === token) {
          delete document.documentElement.dataset.navDir;
          onFinished?.();
        }
      });
  } catch {
    if (activeTransitionToken === token) {
      delete document.documentElement.dataset.navDir;
    }
    update();
    onFinished?.();
  }
}

function AdminLoadingShell(): ReactElement {
  const { t } = useI18n();
  return (
    <div className="route-loading" role="status" aria-live="polite" data-surface="dark">
      <div className="route-loading__card" data-surface="light">
        <span className="route-loading__brand ltr-value">{t("brand.name")}</span>
        <p className="route-loading__status">{t("admin.title")}</p>
        <div className="route-loading__bar" aria-hidden="true">
          <div className="route-loading__bar-fill" />
        </div>
      </div>
    </div>
  );
}

function safeDecodeSegment(segment: string): string | null {
  try {
    const decoded = decodeURIComponent(segment).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

function parseOfferIndex(search: string): number {
  const params = new URLSearchParams(search);
  const raw = params.get("offer")?.trim();
  if (!raw || !/^\d+$/.test(raw)) {
    return 0;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function normalizeOfferIndex(offerIndex: number): number {
  return Number.isSafeInteger(offerIndex) && offerIndex >= 0 ? offerIndex : 0;
}

function resolveRouteFromParts(pathname: string, search: string): AppRoute {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  if (normalizedPath === "/admin" || normalizedPath.endsWith("/admin.html")) {
    return { kind: "admin" };
  }

  const segments = normalizedPath.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 1 && segments[0] === "about") {
    return { kind: "storefront", view: { kind: "about" } };
  }
  if (segments.length === 1 && segments[0] === "policy") {
    return { kind: "storefront", view: { kind: "policy" } };
  }
  if (segments[0] === "game" && segments.length === 3 && segments[2] === "checkout") {
    const productId = safeDecodeSegment(segments[1] ?? "");
    if (productId !== null) {
      return {
        kind: "storefront",
        view: {
          kind: "checkout",
          productId,
          offerIndex: parseOfferIndex(search),
        },
      };
    }
  }

  if (segments[0] === "game" && segments.length === 2) {
    const productId = safeDecodeSegment(segments[1] ?? "");
    if (productId !== null) {
      return {
        kind: "storefront",
        view: {
          kind: "game",
          productId,
        },
      };
    }
  }

  return { kind: "storefront", view: { kind: "home" } };
}

function resolveRouteFromLocation(): AppRoute {
  if (typeof window === "undefined") {
    return { kind: "storefront", view: { kind: "home" } };
  }
  return resolveRouteFromParts(window.location.pathname, window.location.search);
}

function buildRouteUrl(route: AppRoute, currentSearch: string): string {
  const currentParams = new URLSearchParams(currentSearch);
  const nextParams = new URLSearchParams();
  const lang = currentParams.get("lang")?.trim();
  if (lang) {
    nextParams.set("lang", lang);
  }

  let nextPath: string;
  if (route.kind === "admin") {
    nextPath = "/admin";
  } else if (route.view.kind === "game") {
    nextPath = `/game/${encodeURIComponent(route.view.productId)}`;
  } else if (route.view.kind === "checkout") {
    nextPath = `/game/${encodeURIComponent(route.view.productId)}/checkout`;
    nextParams.set("offer", String(normalizeOfferIndex(route.view.offerIndex)));
  } else if (route.view.kind === "about") {
    nextPath = "/about";
  } else if (route.view.kind === "policy") {
    nextPath = "/policy";
  } else {
    nextPath = "/";
  }

  const serializedSearch = nextParams.toString();
  return serializedSearch.length > 0 ? `${nextPath}?${serializedSearch}` : nextPath;
}

function AppRouter(): ReactElement {
  const { t } = useI18n();
  const [route, setRoute] = useState<AppRoute>(resolveRouteFromLocation);
  const [transitioningProductId, setTransitioningProductId] = useState<
    string | null
  >(null);
  const routeRef = useRef<AppRoute>(route);

  const applyRouteTransition = useCallback(
    (nextRoute: AppRoute, pushHistory: boolean): void => {
      const prevRoute = routeRef.current;

      if (pushHistory) {
        const nextUrl = buildRouteUrl(nextRoute, window.location.search);
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (currentUrl !== nextUrl) {
          window.history.pushState(null, "", nextUrl);
        }
      }

      const isInPlaceGameSwitch =
        prevRoute.kind === "storefront" &&
        nextRoute.kind === "storefront" &&
        prevRoute.view.kind === "game" &&
        nextRoute.view.kind === "game";

      if (isInPlaceGameSwitch) {
        routeRef.current = nextRoute;
        setTransitioningProductId(null);
        setRoute(nextRoute);
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }

      const direction = resolveNavDirection(prevRoute, nextRoute);
      const prevProductId = getRouteProductId(prevRoute);
      const nextProductId = getRouteProductId(nextRoute);

      const isLeavingHomeForProduct =
        prevRoute.kind === "storefront" &&
        prevRoute.view.kind === "home" &&
        nextProductId !== null;

      const isReturningHomeFromProduct =
        prevProductId !== null &&
        nextRoute.kind === "storefront" &&
        nextRoute.view.kind === "home";

      const canUseViewTransition =
        typeof document !== "undefined" &&
        hasViewTransitionApi(document) &&
        !prefersReducedMotion();

      if (isLeavingHomeForProduct && canUseViewTransition) {
        flushSync(() => {
          setTransitioningProductId(nextProductId);
        });
      }

      const returnProductId = isReturningHomeFromProduct ? prevProductId : null;

      transitionRouteUpdate(
        () => {
          routeRef.current = nextRoute;
          setTransitioningProductId(returnProductId);
          setRoute(nextRoute);
          window.scrollTo({ top: 0, behavior: "auto" });
        },
        direction,
        () => {
          setTransitioningProductId(null);
        },
      );
    },
    [],
  );

  useEffect(() => {
    const handlePopState = (): void => {
      applyRouteTransition(resolveRouteFromLocation(), false);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [applyRouteTransition]);

  useEffect(() => {
    document.title =
      route.kind === "admin"
        ? `${t("admin.title")} | akatsuki-Store`
        : "akatsuki-Store";
  }, [route.kind, t]);

  const navigate = useCallback(
    (nextRoute: AppRoute): void => {
      applyRouteTransition(nextRoute, true);
    },
    [applyRouteTransition],
  );

  const handleNavigateAdmin = useCallback((): void => {
    navigate({ kind: "admin" });
  }, [navigate]);

  const handleNavigateHome = useCallback((): void => {
    navigate({ kind: "storefront", view: { kind: "home" } });
  }, [navigate]);

  const handleNavigateInfo = useCallback(
    (kind: "about" | "policy"): void => {
      navigate({ kind: "storefront", view: { kind } });
    },
    [navigate],
  );

  const handleSelectGame = useCallback(
    (productId: string): void => {
      navigate({ kind: "storefront", view: { kind: "game", productId } });
    },
    [navigate],
  );

  const handleProceedToCheckout = useCallback(
    (productId: string, offerIndex: number): void => {
      navigate({
        kind: "storefront",
        view: {
          kind: "checkout",
          productId,
          offerIndex: normalizeOfferIndex(offerIndex),
        },
      });
    },
    [navigate],
  );

  if (route.kind === "admin") {
    return (
      <Suspense fallback={<AdminLoadingShell />}>
        <AdminPage onNavigateStorefront={handleNavigateHome} />
      </Suspense>
    );
  }

  return (
    <StorefrontPage
      view={route.view}
      transitioningProductId={transitioningProductId}
      onNavigateHome={handleNavigateHome}
      onSelectGame={handleSelectGame}
      onProceedToCheckout={handleProceedToCheckout}
      onNavigateAdmin={handleNavigateAdmin}
      onNavigateInfo={handleNavigateInfo}
    />
  );
}

export function App(): ReactElement {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <StoreDataProvider>
          <AppRouter />
        </StoreDataProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}
