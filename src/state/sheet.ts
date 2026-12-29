import { effect, signal } from "@preact/signals";
import { route } from "../app/router";
import type { ISODate } from "../domain/types";
import { habits, pages, sections } from "./app";

/** The bottom sheet that is open, if any. Any screen can open one. */
export type SheetState =
  | { kind: "add"; date: ISODate }
  | { kind: "new-habit"; date: ISODate; sectionId: string | null }
  | { kind: "edit-habit"; id: string; focus?: "days" }
  | { kind: "habit"; id: string; date?: ISODate }
  | { kind: "new-section"; pageId: string; afterId?: string; atHabitId?: string }
  | { kind: "edit-section"; id: string }
  | { kind: "section"; id: string; date?: ISODate }
  | { kind: "new-page" }
  | { kind: "edit-page"; id: string }
  | { kind: "page"; id: string };

export const sheet = signal<SheetState | null>(null);

export const openSheet = (next: SheetState) => {
  sheet.value = next;
};
/**
 * The menu of a habit or section on the day being shown. On an archived page, the only thing
 * to do is with the page itself.
 */
export function openMenu(item: { kind: "habit" | "section" | "page"; id: string }, date?: ISODate) {
  const list = item.kind === "habit" ? habits.value : sections.value;
  const pageId = item.kind === "page" ? item.id : list.find((x) => x.id === item.id)?.pageId;
  const page = pages.value.find((p) => p.id === pageId);
  if (page?.archivedAt) openSheet({ kind: "page", id: page.id });
  else openSheet({ ...item, date });
}

export const closeSheet = () => {
  sheet.value = null;
};

/** A sheet belongs to the screen it was opened on: going elsewhere closes it. */
effect(() => {
  void route.value;
  sheet.value = null;
});
