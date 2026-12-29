import { signal } from "@preact/signals";
import { isISODate } from "../domain/dates";
import type { ISODate } from "../domain/types";

export type Route =
  | { name: "day"; date: ISODate | null } // null = today
  | { name: "new" } // app shortcut: Today with the add-habit sheet open
  | { name: "menu" }
  | { name: "pages" }
  | { name: "templates" };

/** Hash routes (ADR-003): #/today, #/day/2026-12-07, #/new, #/menu, #/pages, #/templates. */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/");
  switch (parts[0]) {
    case "day":
      return parts[1] && isISODate(parts[1])
        ? { name: "day", date: parts[1] }
        : { name: "day", date: null };
    case "new":
      return { name: "new" };
    case "menu":
      return { name: "menu" };
    case "pages":
      return { name: "pages" };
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
