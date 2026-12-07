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

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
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

export const dayHash = (date: ISODate, today: ISODate) =>
  date === today ? "#/today" : `#/day/${date}`;
