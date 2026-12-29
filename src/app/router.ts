import { signal } from "@preact/signals";
import { isISODate, isPeriodKey, type Scope } from "../domain/dates";
import type { ISODate } from "../domain/types";

export type GridScope = "week" | "month";

export type Route =
  | { name: "day"; date: ISODate | null } // null = today
  | { name: "new" } // app shortcut: Today with the add-habit sheet open
  | { name: "grid"; scope: GridScope; key: string | null } // null = the current one
  | { name: "notes" }
  | { name: "menu" }
  | { name: "pages" }
  | { name: "parts" }
  | { name: "templates" };

/**
 * Hash routes (ADR-003): #/today, #/day/2026-12-07, #/week/2026-W49, #/month/2026-12, #/notes,
 * #/new, #/menu, #/pages, #/parts, #/templates.
 */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/");
  switch (parts[0]) {
    case "day":
      return parts[1] && isISODate(parts[1])
        ? { name: "day", date: parts[1] }
        : { name: "day", date: null };
    case "week":
    case "month": {
      const key = parts[1] && isPeriodKey(parts[0], parts[1]) ? parts[1] : null;
      return { name: "grid", scope: parts[0], key };
    }
    case "notes":
      return { name: "notes" };
    case "new":
      return { name: "new" };
    case "menu":
      return { name: "menu" };
    case "pages":
      return { name: "pages" };
    case "parts":
      return { name: "parts" };
    case "templates":
      return { name: "templates" };
    default:
      return { name: "day", date: null };
  }
}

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
