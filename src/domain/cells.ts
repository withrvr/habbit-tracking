import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
import type { Entry, Habit, ISODate } from "./types";

/**
 * What a grid cell shows (PRODUCT §9):
 * `none` not tracked that day, `future`, `rest` not planned that weekday, `extra` ticked on a
 * rest day, `skipped`, `done`, `part` some doses, `open` planned and not done.
 */
export type CellState = "none" | "future" | "rest" | "extra" | "skipped" | "done" | "part" | "open";

export function cellState(
  habit: Habit,
  date: ISODate,
  today: ISODate,
  entry: Entry | undefined,
): CellState {
  if (!isActiveOn(habit, date)) return "none";
  const planned = isPlannedOn(habit, date);
  if (date > today) return planned ? "future" : "rest";
  if (!planned) return (entry?.count ?? 0) > 0 ? "extra" : "rest";
  const value = dayValue(entry, planOn(habit, date));
  if (value === null) return "skipped";
  if (value === 0) return "open";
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
};
