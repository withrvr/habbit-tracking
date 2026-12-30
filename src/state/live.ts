import { computed } from "@preact/signals";
import { addDays } from "../domain/dates";
import { goalProgress, isNeededOn } from "../domain/goals";
import { isPlannedOn, planOn } from "../domain/plan";
import { startOf, type Timing, timing } from "../domain/times";
import type { Habit, ISODate } from "../domain/types";
import { getEntry, habitsInOrder, minutes, settings, today } from "./app";

/** What the clock says about today's habits. */

const daysAgo = (date: ISODate) => {
  if (date >= today.value) return date === today.value ? 0 : -1;
  return date === addDays(today.value, -1) ? 1 : 2;
};

export function timingOf(habit: Habit, date: ISODate): Timing {
  if (!isPlannedOn(habit, date)) return "none";
  const goal = goalProgress(habit, date, getEntry);
  // Enough for this week or month: nothing waits any more.
  if (goal && goal.done >= goal.target) return "none";
  const t = timing(
    planOn(habit, date),
    getEntry(habit.id, date),
    daysAgo(date),
    minutes.value,
    settings.value,
  );
  // A day the goal can do without is never late.
  return t === "overdue" && !isNeededOn(habit, date, getEntry) ? "none" : t;
}

export interface Waiting {
  habit: Habit;
  date: ISODate;
}

/** What waits right now, on every page, first things first: whatever is due, or else today's overdue habits. */
export const waiting = computed(() => {
  const on = (date: ISODate, wanted: Timing): Waiting[] =>
    habitsInOrder.value
      .filter((h) => timingOf(h, date) === wanted)
      .map((habit) => ({ habit, date }));
  // Last night's ranges go on past midnight.
  const due = [...on(addDays(today.value, -1), "due"), ...on(today.value, "due")];
  return due.length > 0
    ? { timing: "due" as const, list: due }
    : { timing: "overdue" as const, list: on(today.value, "overdue") };
});

export type NextUp =
  | { habit: Habit; date: ISODate; when: "due" | "overdue" | "later"; waiting: number }
  | "done"
  | null;

/**
 * The one habit to do next: what waits right now, then what comes later today by its time, then
 * what has no time. "done" when nothing is left, and null when nothing was planned.
 */
export const nextUp = computed((): NextUp => {
  const { list, timing: when } = waiting.value;
  const first = list[0];
  if (first) return { ...first, when, waiting: list.length };
  const date = today.value;
  const planned = habitsInOrder.value.filter((h) => isPlannedOn(h, date));
  const open = planned.flatMap((habit) => {
    const plan = planOn(habit, date);
    const entry = getEntry(habit.id, date);
    const goal = goalProgress(habit, date, getEntry);
    if (entry?.skipped || (entry?.count ?? 0) >= plan.doses) return [];
    if (goal && goal.done >= goal.target) return [];
    const at = startOf(plan, entry?.count ?? 0, settings.value) ?? Number.POSITIVE_INFINITY;
    return [{ habit, at }];
  });
  const [next] = open.toSorted((a, b) => (a.at === b.at ? 0 : a.at - b.at));
  if (next) return { habit: next.habit, date, when: "later", waiting: 1 };
  return planned.length > 0 ? "done" : null;
});
