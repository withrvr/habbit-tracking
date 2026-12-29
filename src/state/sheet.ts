import { effect, signal } from "@preact/signals";
import { route } from "../app/router";
import type { ISODate } from "../domain/types";

/** The bottom sheet that is open, if any. Any screen can open one. */
export type SheetState =
  | { kind: "add"; date: ISODate }
  | { kind: "new-habit"; date: ISODate; sectionId: string | null }
  | { kind: "edit-habit"; id: string; focus?: "days" }
  | { kind: "habit"; id: string }
  | { kind: "new-section"; pageId: string; afterId?: string; atHabitId?: string }
  | { kind: "edit-section"; id: string }
  | { kind: "section"; id: string }
  | { kind: "new-page" }
  | { kind: "edit-page"; id: string }
  | { kind: "page"; id: string };

export const sheet = signal<SheetState | null>(null);

export const openSheet = (next: SheetState) => {
  sheet.value = next;
};
export const closeSheet = () => {
  sheet.value = null;
};

/** A sheet belongs to the screen it was opened on: going elsewhere closes it. */
effect(() => {
  void route.value;
  sheet.value = null;
});
