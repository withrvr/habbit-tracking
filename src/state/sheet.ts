import { effect, type Signal, signal } from "@preact/signals";
import { route } from "../app/router";
import type { Scope } from "../domain/dates";
import type { ISODate } from "../domain/types";
import type { SortItem } from "../ui/drag/sortable";
import { habits, pages, sections, todos } from "./app";

/** The bottom sheet that is open, if any. Any screen can open one. */
export type SheetState =
  | { kind: "add"; date: ISODate }
  | { kind: "new-habit"; date: ISODate; sectionId: string | null }
  | { kind: "edit-habit"; id: string; focus?: "days" }
  | { kind: "habit"; id: string; date?: ISODate }
  | { kind: "cell"; id: string; date: ISODate }
  | { kind: "calendar"; scope: Scope; key: string }
  | { kind: "note"; scope: Scope; key: string; id?: string }
  | { kind: "todo"; id: string }
  | { kind: "new-section"; pageId: string; afterId?: string; atHabitId?: string }
  | { kind: "edit-section"; id: string }
  | { kind: "section"; id: string; date?: ISODate }
  | { kind: "new-page" }
  | { kind: "edit-page"; id: string }
  | { kind: "page"; id: string }
  | { kind: "shortcuts" };

export const sheet = signal<SheetState | null>(null);

export const openSheet = (next: SheetState) => {
  sheet.value = next;
};
/**
 * The menu of anything that can be held, on the day being shown. On an archived page, the only thing
 * to do is with the page itself.
 */
export function openMenu({ kind, id, ...item }: SortItem, date = item.date) {
  if (kind === "cell") return date && openSheet({ kind, id, date });
  const list = kind === "habit" ? habits.value : sections.value;
  const pageId = kind === "page" ? id : list.find((x) => x.id === id)?.pageId;
  const page = pages.value.find((p) => p.id === pageId);
  if (page?.archivedAt) openSheet({ kind: "page", id: page.id });
  else openSheet({ kind, id, date });
}

export const closeSheet = () => {
  sheet.value = null;
};

/** A sheet belongs to the screen it was opened on: going elsewhere closes it. */
effect(() => {
  void route.value;
  sheet.value = null;
});

const SUBJECTS: { [K in SheetState["kind"]]?: Signal<{ id: string }[]> } = {
  habit: habits,
  "edit-habit": habits,
  cell: habits,
  section: sections,
  "edit-section": sections,
  page: pages,
  "edit-page": pages,
  todo: todos,
};

/** Deleted in another tab: the sheet goes too, and does not come back with an Undo there. */
effect(() => {
  const s = sheet.value;
  const list = s && SUBJECTS[s.kind];
  if (list && "id" in s && !list.value.some((x) => x.id === s.id)) sheet.value = null;
});
