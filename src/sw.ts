/// <reference lib="webworker" />
/**
 * Service worker (ADR-003): precaches every built file so the app opens offline, and
 * never fetches anything from another origin. Built to dist/sw.js by vite.config.ts,
 * which replaces the two placeholders below. Its own file, with everything it needs inside.
 *
 * It also answers the buttons of a reminder, so that Done counts even when the app has been
 * closed since. There is no push: only the open app shows notifications (ADR-006).
 */
import { openStore } from "./db/store";
import { setWeekStart, todayISO } from "./domain/dates";
import { leftOn, type Notice } from "./domain/schedule";
import { DEFAULT_SETTINGS, type Entry, entryKey } from "./domain/types";
import { answer } from "./state/answer";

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

let answered: Promise<void> = Promise.resolve();

self.addEventListener("notificationclick", (event) => {
  const { action, notification } = event;
  const { notice, hash = "#/today" } = (notification.data ?? {}) as {
    notice?: Notice;
    hash?: string;
  };
  notification.close();
  if (notice && (action === "done" || action === "snooze")) {
    // One after the other: each reads what the one before it wrote.
    answered = answered.then(() => answerFrom(action, notice)).catch(() => open(hash));
    event.waitUntil(answered);
  } else event.waitUntil(open(hash));
});

/** Ticks the habit, or keeps the reminder for later, in the database the app reads. */
async function answerFrom(action: "done" | "snooze", notice: Notice) {
  const store = await openStore();
  try {
    const data = await store.load();
    const settings = { ...DEFAULT_SETTINGS, ...data.settings };
    setWeekStart(settings.weekStart);
    const ticks = new Map<string, Entry>(data.entries.map((e) => [entryKey(e.habitId, e.date), e]));
    const getEntry = (id: string, date: string) => ticks.get(entryKey(id, date));
    const ops = answer(action, notice, { ...data, getEntry });
    const joined = await store.apply(ops);
    // Every open tab reads it again.
    const channel = new BroadcastChannel("habit-tracker");
    channel.postMessage("changed");
    channel.close();
    for (const op of ops)
      if (op.type === "put" && op.store === "entries")
        ticks.set(entryKey(op.value.habitId, op.value.date), op.value);
    for (const e of joined) ticks.set(entryKey(e.habitId, e.date), e);
    if (settings.badge) {
      const inUse = new Set(data.pages.filter((p) => !p.archivedAt).map((p) => p.id));
      const habits = data.habits.filter((h) => inUse.has(h.pageId));
      const left = leftOn(habits, todayISO(new Date(), settings.dayStartHour), getEntry);
      await self.navigator.setAppBadge?.(left).catch(() => {});
    }
  } finally {
    store.close();
  }
}

/** Brings the app to the front, or opens it. */
async function open(hash: string) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const client = windows.find((c) => c.visibilityState === "visible") ?? windows[0];
  if (!client) return void (await self.clients.openWindow(scopeUrl(hash)));
  client.postMessage({ hash });
  await client.focus();
}
