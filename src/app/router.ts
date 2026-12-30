import { signal } from "@preact/signals";
import { isPeriodKey, type Scope } from "../domain/dates";
import type { ISODate } from "../domain/types";

export type GridScope = "week" | "month";

export type Route =
  | { name: "day"; date: ISODate | null } // null = today
  | { name: "new" } // app shortcut: Today with the add-habit sheet open
  | { name: "grid"; scope: GridScope; key: string | null } // null = the current one
  | { name: "stats"; range: string; picks: string[] }
  | { name: "habit"; id: string; range: string }
  | { name: "compare"; a: string; b: string; picks: string[] }
  | { name: "notes" }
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
 * #/stats?range=30d&show=p.ID,s.ID, #/stats/habit/ID, #/compare/week/week-1, #/report/morning, #/report/eod/2026-12-07, #/notifications, #/new, #/menu, #/settings, #/backup, #/pages, #/parts, #/templates.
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
      return { name: "compare", a: parts[1] || "week", b: parts[2] || "week-1", picks };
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
    case "notes":
    case "notifications":
    case "new":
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
export const compareHash = (a: string, b: string, picks: string[]) =>
  withQuery(`#/compare/${a}/${b}`, null, picks);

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
    if (!entryOf(history.state)) stamp("app");
    route.value = parseRoute(location.hash);
  });
}

export function go(hash: string, replace = false): void {
  if (replace) {
    history.replaceState({ habitEntry: entryOf(history.state) ?? "root" }, "", hash);
    route.value = parseRoute(hash);
  } else {
    location.hash = hash;
    // The event for it comes later; whoever called wants to act on the new screen.
    route.value = parseRoute(hash);
  }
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
