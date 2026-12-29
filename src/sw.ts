/// <reference lib="webworker" />
/**
 * Service worker (ADR-003): precaches every built file so the app opens offline, and
 * never fetches anything from another origin. Built to dist/sw.js by vite.config.ts,
 * which replaces the two placeholders below.
 */
declare const self: ServiceWorkerGlobalScope;
declare const __PRECACHE__: string[];
declare const __CACHE_VERSION__: string;

const CACHE = `habit-tracker-${__CACHE_VERSION__}`;
const FILES: string[] = __PRECACHE__;
const scopeUrl = (path: string) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => {
  // "reload" skips the HTTP cache. GitHub Pages lets browsers reuse files for 10 minutes, so
  // a new version could otherwise store the old index.html, whose script no longer exists.
  const requests = FILES.map((path) => new Request(scopeUrl(path), { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("habit-tracker-") && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") void self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Pages: the app shell. The hash router does the rest.
      if (req.mode === "navigate") {
        return (await cache.match(scopeUrl("./"))) ?? fetch(req);
      }
      return (await cache.match(req)) ?? fetch(req);
    })(),
  );
});

// A module, so `self` above can be typed as the service worker scope.
export {};
