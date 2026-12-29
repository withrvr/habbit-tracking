import { computed } from "@preact/signals";
import { addDays } from "../domain/dates";
import { goalProgress, isNeededOn } from "../domain/goals";
import { isPlannedOn, planOn } from "../domain/plan";
import { type Timing, timing } from "../domain/times";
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
