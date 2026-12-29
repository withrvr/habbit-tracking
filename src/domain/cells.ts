import { type GetEntry, isNeededOn } from "./goals";
import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
import type { Habit, ISODate } from "./types";

/**
 * What a grid cell shows (PRODUCT §9):
 * `none` not tracked that day, `future`, `rest` not planned that weekday, `extra` ticked on a
 * rest day, `skipped`, `done`, `part` some doses, `open` planned and not done, `free` not done
 * but a week or month goal could still wait that day.
 */
export type CellState =
  "none" | "future" | "rest" | "extra" | "skipped" | "done" | "part" | "open" | "free";

export function cellState(
  habit: Habit,
  date: ISODate,
  today: ISODate,
  getEntry: GetEntry,
): CellState {
  if (!isActiveOn(habit, date)) return "none";
  const entry = getEntry(habit.id, date);
  const planned = isPlannedOn(habit, date);
  if (date > today && !entry) return planned ? "future" : "rest";
  if (!planned) return (entry?.count ?? 0) > 0 ? "extra" : "rest";
  const value = dayValue(entry, planOn(habit, date));
  if (value === null) return "skipped";
  if (value === 0) return isNeededOn(habit, date, getEntry) ? "open" : "free";
  return value === 1 ? "done" : "part";
}

export const CELL_WORDS: Record<CellState, string> = {
  none: "not tracked",
  future: "planned",
  rest: "not planned",
  extra: "extra",
  skipped: "skipped",
  done: "done",
  part: "partly done",
  open: "not done",
  free: "not done, not needed yet",
};
