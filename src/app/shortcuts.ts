import { periodLabel, periodOf, type Scope, shiftPeriod } from "../domain/dates";
import {
  activePages,
  currentPageId,
  defaultSectionId,
  fatalError,
  pages,
  ready,
  selectedPageId,
  settings,
  today,
} from "../state/app";
import { openSheet } from "../state/sheet";
import { announce } from "../ui/announce";
import { compareHash, go, periodHash, route } from "./router";

/** What `?` shows. */
export const SHORTCUTS: [keys: string[], what: string][] = [
  [["←", "→"], "Day, week or month before or after"],
  [["T"], "Today"],
  [["1", "…", "9"], "Tick that habit of the day"],
  [["P"], "Next page"],
  [["N"], "New habit"],
  [["S"], "New section"],
  [["C"], "Compare this week with last week"],
  [["/"], "Search notes"],
  [["?"], "This list"],
  [["Alt", "↑", "↓"], "Move the habit or section you are on"],
];

/** The day, week or month on screen. */
function onScreen(): { scope: Scope; key: string } | null {
  const r = route.value;
  if (r.name === "day") return { scope: "day", key: r.date ?? today.value };
  if (r.name === "grid") return { scope: r.scope, key: r.key ?? periodOf(r.scope, today.value) };
  return null;
}

function step(by: -1 | 1) {
  const at = onScreen();
  if (!at || pages.value.length === 0) return;
  const key = shiftPeriod(at.scope, at.key, by);
  go(periodHash(at.scope, key, today.value));
  announce(periodLabel(at.scope, key));
}

/** The same row and the same tap as with a finger. */
function tick(n: number) {
  if (onScreen()?.scope !== "day") return;
  const row = document.querySelectorAll<HTMLElement>(".habit-row")[n - 1];
  row?.scrollIntoView({ block: "nearest" });
  row?.focus({ preventScroll: true });
  row?.click();
}

/** Round the chips: every page, then All. */
function nextPage() {
  if (!onScreen() || activePages.value.length < 2) return;
  const ids = [...activePages.value.map((p) => p.id), "all"];
  const id = ids[(ids.indexOf(currentPageId.value ?? "") + 1) % ids.length] ?? "all";
  selectedPageId.value = id;
  announce(activePages.value.find((p) => p.id === id)?.name ?? "All pages");
}

function newSection() {
  const page = activePages.value.find((p) => p.id === currentPageId.value) ?? activePages.value[0];
  if (page) openSheet({ kind: "new-section", pageId: page.id });
}

function searchNotes() {
  const field = document.querySelector<HTMLElement>(".search");
  if (field) field.focus();
  else go("#/notes/search");
}

function run(key: string): boolean {
  const at = onScreen();
  if (key === "arrowleft") step(-1);
  else if (key === "arrowright") step(1);
  else if (key === "t") go("#/today");
  else if (key >= "1" && key <= "9") tick(Number(key));
  else if (key === "p") nextPage();
  else if (key === "n")
    openSheet({
      kind: "new-habit",
      date: at?.scope === "day" ? at.key : today.value,
      sectionId: defaultSectionId("last"),
    });
  else if (key === "s") newSection();
  else if (key === "c") go(compareHash("week", "week-1", []));
  else if (key === "/") searchNotes();
  else if (key === "?") openSheet({ kind: "shortcuts" });
  else return false;
  return true;
}

/** Keys that belong to what has the focus: a field, or a grid or chart the arrows move in. */
function isTaken(e: KeyboardEvent): boolean {
  const arrow = e.key.startsWith("Arrow");
  if (arrow ? e.shiftKey : e.repeat) return true;
  const owners = `input, select, textarea${arrow ? ", .grid-scroll, svg" : ""}`;
  return e.target instanceof Element && !!e.target.closest(owners);
}

/** A Hindi keyboard gives Hindi letters: go by the place of the key instead. */
function keyOf(e: KeyboardEvent): string {
  if (/^[!-~]+$/.test(e.key)) return e.key.toLowerCase();
  if (e.code === "Slash") return e.shiftKey ? "?" : "/";
  if (e.code.startsWith("Digit") && e.shiftKey) return "";
  return e.code.replace(/^(Key|Digit)/, "").toLowerCase();
}

function onKey(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!settings.value.shortcuts || !ready.value || fatalError.value) return;
  // Not only `sheet`: some screens open one of their own.
  if (document.querySelector("dialog[open]") || isTaken(e)) return;
  if (run(keyOf(e))) e.preventDefault();
}

export const listen = () => window.addEventListener("keydown", onKey);
