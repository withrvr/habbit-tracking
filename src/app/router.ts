import { signal } from "@preact/signals";
import { isISODate } from "../domain/dates";
import type { ISODate } from "../domain/types";

export type Route =
  | { name: "day"; date: ISODate | null } // null = today
  | { name: "new" } // app shortcut: Today with the add-habit sheet open
  | { name: "menu" }
  | { name: "templates" };

/** Hash routes (ADR-003): #/today, #/day/2026-12-07, #/new, #/menu, #/templates. */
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
    case "templates":
      return { name: "templates" };
    default:
      return { name: "day", date: null };
  }
}

export const route = signal<Route>(
  parseRoute(typeof location === "undefined" ? "" : location.hash),
);

/** True after this document has changed hash, so Back can return to the previous screen. */
let movedInsideApp = false;

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    movedInsideApp = true;
    route.value = parseRoute(location.hash);
  });
}

export function go(hash: string, replace = false): void {
  if (replace) {
    history.replaceState(null, "", hash);
    route.value = parseRoute(hash);
  } else {
    location.hash = hash;
  }
}

/**
 * Leave the current screen. A visit that already moved inside the app goes back
 * in history. A screen opened as the first page replaces itself with `fallback`.
 */
export function back(fallback: string): void {
  if (movedInsideApp) history.back();
  else go(fallback, true);
}

export const dayHash = (date: ISODate, today: ISODate) =>
  date === today ? "#/today" : `#/day/${date}`;
