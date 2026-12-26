/* akatsuki-Store service worker.
   Strategy:
   - Navigations + /store-data.json: network-first (fresh prices/content
     online, cached copy only as an offline fallback).
   - Static assets (JS/CSS/images/fonts/icons): stale-while-revalidate.
   - /admin and non-GET requests are never cached. */
const VERSION = "v1";
const SHELL_CACHE = `akatsuki-shell-${VERSION}`;
const RUNTIME_CACHE = `akatsuki-runtime-${VERSION}`;
const KNOWN_CACHES = [SHELL_CACHE, RUNTIME_CACHE];
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Cache individually so one missing file cannot fail the install.
      await Promise.allSettled(
        APP_SHELL.map((url) => cache.add(new Request(url, { cache: "reload" }))),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !KNOWN_CACHES.includes(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

function isCacheable(response) {
  return response && (response.ok || response.type === "opaque");
}

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      await cache.put(fallbackUrl || request, response.clone());
    }
    return response;
  } catch (error) {
    const cached =
      (await cache.match(request, { ignoreSearch: true })) ||
      (fallbackUrl ? await cache.match(fallbackUrl) : undefined) ||
      (await caches.match(request, { ignoreSearch: true }));
    if (cached) {
      return cached;
    }
    throw error;
  }
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (isCacheable(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  if (cached) {
    event.waitUntil(network.catch(() => undefined));
    return cached;
  }
  return network;
}

const STATIC_DESTINATIONS = new Set(["style", "script", "image", "font"]);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  const sameOrigin = url.origin === self.location.origin;

  // Never cache the admin console.
  if (sameOrigin && url.pathname.startsWith("/admin")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL_CACHE, "/index.html"));
    return;
  }

  if (sameOrigin && url.pathname === "/store-data.json") {
    event.respondWith(networkFirst(request, RUNTIME_CACHE));
    return;
  }

  if (
    STATIC_DESTINATIONS.has(request.destination) ||
    (sameOrigin &&
      (url.pathname.startsWith("/assets/") ||
        url.pathname === "/manifest.json" ||
        url.pathname.startsWith("/icon-")))
  ) {
    event.respondWith(staleWhileRevalidate(request, event));
    return;
  }

  if (sameOrigin) {
    event.respondWith(networkFirst(request, RUNTIME_CACHE));
  }
});
