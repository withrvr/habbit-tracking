import { signal } from "@preact/signals";
import { isPeriodKey, type Scope } from "../domain/dates";
import type { ISODate } from "../domain/types";

export type GridScope = "week" | "month";

/** Which picture to share. */
export type ShareCard =
  | { kind: "summary"; range: string }
  | { kind: "compare"; a: string; b: string; sameDays: boolean }
  | { kind: "streak"; id: string };

export type Route =
  | { name: "day"; date: ISODate | null } // null = today
  | { name: "new"; what: "habit" | "note" } // app-icon shortcut: Today with a form open
  | { name: "grid"; scope: GridScope; key: string | null } // null = the current one
  | { name: "stats"; range: string; picks: string[] }
  | { name: "habit"; id: string; range: string }
  | { name: "compare"; a: string; b: string; picks: string[]; sameDays: boolean }
  | { name: "share"; card: ShareCard; picks: string[] }
  | { name: "print"; scope: GridScope; key: string | null; page: string | null; blank: boolean }
  | { name: "notes"; search: boolean }
  | { name: "menu" }
  | { name: "pages" }
  | { name: "parts" }
  | { name: "settings" }
  | { name: "notifications" }
  | { name: "report"; kind: "morning" | "eod"; date: ISODate | null }
  | { name: "backup" }
  | { name: "templates" };

/**
 * Hash routes (ADR-003): #/today, #/day/2026-12-07, #/week/2026-W49, #/month/2026-12, #/notes,
 * #/stats?range=30d&show=p.ID,s.ID, #/stats/habit/ID, #/compare/week/week-1, #/report/morning, #/report/eod/2026-12-07, #/notifications,
 * #/share/summary/month, #/share/compare/week/week-1?same=1, #/share/streak/ID,
 * #/print/month/2026-12?page=ID&blank=1, #/new, #/new/note, #/notes/search, #/menu, #/settings, #/backup, #/pages, #/parts, #/templates.
 */
export function parseRoute(hash: string): Route {
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
  const parts = path.split("/").map(decode);
  const params = new URLSearchParams(query);
  const range = params.get("range") ?? DEFAULT_RANGE;
  const picks = params.get("show")?.split(",").filter(Boolean) ?? [];
  switch (parts[0]) {
    case "stats":
      return parts[1] === "habit" && parts[2]
        ? { name: "habit", id: parts[2], range }
        : { name: "stats", range, picks };
    case "compare":
      return { name: "compare", ...sides(parts, params), picks };
    case "share":
      return {
        name: "share",
        picks,
        card:
          parts[1] === "compare"
            ? { kind: "compare", ...sides(parts.slice(1), params) }
            : parts[1] === "streak"
              ? { kind: "streak", id: parts[2] ?? "" }
              : { kind: "summary", range: parts[2] || "month" },
      };
    case "print": {
      const scope = parts[1] === "week" ? "week" : "month";
      return {
        name: "print",
        scope,
        key: isShown(scope, parts[2]) ? parts[2] : null,
        page: params.get("page"),
        blank: params.has("blank"),
      };
    }
    case "day":
      return isShown("day", parts[1])
        ? { name: "day", date: parts[1] }
        : { name: "day", date: null };
    case "week":
    case "month": {
      const key = isShown(parts[0], parts[1]) ? parts[1] : null;
      return { name: "grid", scope: parts[0], key };
    }
    case "report":
      return {
        name: "report",
        kind: parts[1] === "eod" ? "eod" : "morning",
        date: isShown("day", parts[2]) ? parts[2] : null,
      };
    case "new":
      return { name: "new", what: parts[1] === "note" ? "note" : "habit" };
    case "notes":
      return { name: "notes", search: parts[1] === "search" };
    case "notifications":
    case "menu":
    case "settings":
    case "backup":
    case "pages":
    case "parts":
    case "templates":
      return { name: parts[0] };
    default:
      return { name: "day", date: null };
  }
}

const sides = (parts: string[], params: URLSearchParams) => ({
  a: parts[1] || "week",
  b: parts[2] || "week-1",
  sameDays: params.has("same"),
});

/** A day, week or month to show. Not from the ends of the calendar, where days run out. */
const isShown = (scope: Scope, key: string | undefined): key is string =>
  key !== undefined && isPeriodKey(scope, key) && key > "1900" && key < "3000";

/** A hand-typed address may hold a lone "%". */
function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export const DEFAULT_RANGE = "30d";

const withQuery = (path: string, range: string | null, picks: string[]) => {
  const params = [
    ...(range && range !== DEFAULT_RANGE ? [`range=${encodeURIComponent(range)}`] : []),
    ...(picks.length > 0 ? [`show=${picks.map(encodeURIComponent).join(",")}`] : []),
  ];
  return params.length > 0 ? `${path}?${params.join("&")}` : path;
};

export const statsHash = (range: string, picks: string[]) => withQuery("#/stats", range, picks);
export const habitHash = (id: string, range = DEFAULT_RANGE) =>
  withQuery(`#/stats/habit/${encodeURIComponent(id)}`, range, []);
export function compareHash(a: string, b: string, picks: string[], sameDays = false) {
  const hash = withQuery(`#/compare/${a}/${b}`, null, picks);
  return sameDays ? `${hash}${hash.includes("?") ? "&" : "?"}same=1` : hash;
}
export const summaryHash = (range: string, picks: string[] = []) =>
  withQuery(`#/share/summary/${range}`, null, picks);
export const streakHash = (id: string) => `#/share/streak/${encodeURIComponent(id)}`;

/** `page` is a page's id or "all"; null takes the page that is open. */
export const printHash = (p: {
  scope: GridScope;
  periodKey: string | null;
  page: string | null;
  blank?: boolean;
}) => {
  const params = [
    ...(p.page ? [`page=${encodeURIComponent(p.page)}`] : []),
    ...(p.blank ? ["blank=1"] : []),
  ];
  return `#/print/${p.scope}${p.periodKey ? `/${p.periodKey}` : ""}${params.length > 0 ? `?${params.join("&")}` : ""}`;
};

export const route = signal<Route>(
  parseRoute(typeof location === "undefined" ? "" : location.hash),
);

type Entry = "root" | "app";

function entryOf(state: unknown): Entry | null {
  if (!state || typeof state !== "object" || !("habitEntry" in state)) return null;
  const value = state.habitEntry;
  return value === "root" || value === "app" ? value : null;
}

function stamp(entry: Entry): void {
  history.replaceState({ habitEntry: entry }, "", location.href);
}

if (typeof window !== "undefined") {
  if (!entryOf(history.state)) stamp("root");
  window.addEventListener("hashchange", () => {
    const isNew = !entryOf(history.state);
    if (isNew) stamp("app");
    show(isNew);
  });
}

let shown = typeof location === "undefined" ? "" : location.hash;

/** Once for each address: the event for one that `go` has shown must not close what opened since. */
function show(isNew: boolean): void {
  if (location.hash === shown) return;
  shown = location.hash;
  const next = parseRoute(shown);
  // Another screen starts at its top. When going back, the browser knows the place.
  if (isNew && next.name !== route.value.name) window.scrollTo(0, 0);
  route.value = next;
}

export function go(hash: string, replace = false): void {
  if (replace) history.replaceState({ habitEntry: entryOf(history.state) ?? "root" }, "", hash);
  else location.hash = hash;
  // The event for it comes later; whoever called wants to act on the new screen.
  show(true);
}

/**
 * Leave the current screen. An entry opened inside the app goes back in history.
 * The first entry of this visit replaces itself with `fallback`.
 */
export function back(fallback: string): void {
  if (entryOf(history.state) === "app") history.back();
  else go(fallback, true);
}

export const dayHash = (date: ISODate, today: ISODate) =>
  date === today ? "#/today" : `#/day/${date}`;

/** The screen for a day, week or month. */
export const periodHash = (scope: Scope, key: string, today: ISODate) =>
  scope === "day" ? dayHash(key, today) : `#/${scope}/${key}`;
