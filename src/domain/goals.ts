import { periodDates, periodOf, weekday } from "./dates";
import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
import type { Entry, Habit, ISODate } from "./types";

export type GetEntry = (habitId: string, date: ISODate) => Entry | undefined;

/** Fully done that day, planned or not. */
export const isDoneOn = (habit: Habit, date: ISODate, getEntry: GetEntry) =>
  dayValue(getEntry(habit.id, date), planOn(habit, date)) === 1;

/** Planned that weekday and not skipped. */
const isOpenOn = (habit: Habit, date: ISODate, getEntry: GetEntry) =>
  isPlannedOn(habit, date) && !getEntry(habit.id, date)?.skipped;

/** Tracked that day. A plan without weekdays means the habit was archived then. */
export const isTrackedOn = (habit: Habit, date: ISODate) =>
  isActiveOn(habit, date) && planOn(habit, date).days.length > 0;

/** At least 1, so that a goal cut short is still a goal, and never more than is possible. */
const capped = (target: number, possible: number) =>
  target > 0 ? Math.min(Math.max(1, Math.round(target)), possible) : 0;

/**
 * How many done days a whole week or month (`dates`) asks for, as seen on `asOf`: by the plan of
 * that day, with nothing known yet about later days. So changing or skipping a later day never
 * changes how an earlier one is judged. Less when the habit is tracked for only part of it.
 */
function periodTarget(habit: Habit, dates: readonly ISODate[], asOf: ISODate, getEntry: GetEntry) {
  const plan = planOn(habit, asOf);
  let tracked = 0;
  let possible = 0;
  for (const date of dates) {
    const later = date > asOf;
    if (later || isTrackedOn(habit, date)) tracked += 1;
    if (later ? plan.days.includes(weekday(date)) : isOpenOn(habit, date, getEntry)) possible += 1;
  }
  if (plan.goal.period === "day") return possible;
  return capped((plan.goal.target * tracked) / dates.length, possible);
}

/**
 * How many done days the goal asks for over `dates`. A daily goal asks for every planned day.
 * "3 a week" asks for 3 in a week and 13 in a month of 31 days.
 */
export function targetOver(habit: Habit, dates: readonly ISODate[], getEntry: GetEntry): number {
  const [first, last] = [dates[0], dates.at(-1)];
  if (!first || !last) return 0;
  const { period } = planOn(habit, last).goal;
  if (period !== "day" && dates.length > 1) {
    const whole = periodDates(period, periodOf(period, last));
    if (whole[0] === first && whole.length === dates.length)
      return periodTarget(habit, dates, last, getEntry);
  }
  let target = 0;
  let possible = 0;
  for (const date of dates) {
    if (!isTrackedOn(habit, date)) continue;
    const { goal } = planOn(habit, date);
    const open = isOpenOn(habit, date, getEntry);
    if (open) possible += 1;
    if (goal.period === "day") target += open ? 1 : 0;
    else target += goal.target / periodDates(goal.period, periodOf(goal.period, date)).length;
  }
  return capped(target, possible);
}

/** Days done. With a daily goal only planned ones: an extra day never makes up for a miss. */
export const doneOver = (habit: Habit, dates: readonly ISODate[], getEntry: GetEntry) =>
  dates.filter(
    (d) =>
      isDoneOn(habit, d, getEntry) &&
      (planOn(habit, d).goal.period === "day" ? isPlannedOn(habit, d) : isActiveOn(habit, d)),
  ).length;

/** The week or month goal in force on `date`, and how far it is. Null for a daily goal. */
export function goalProgress(habit: Habit, date: ISODate, getEntry: GetEntry) {
  const { period } = planOn(habit, date).goal;
  if (period === "day") return null;
  const dates = periodDates(period, periodOf(period, date));
  return {
    period,
    done: doneOver(habit, dates, getEntry),
    target: targetOver(habit, dates, getEntry),
  };
}

/**
 * Whether not doing the habit on `date` is a miss. With a daily goal: on every planned day.
 * With a week or month goal: only once the days left are all needed to reach it. So over a
 * whole week, the misses add up to exactly what the goal lacks.
 */
export function isNeededOn(habit: Habit, date: ISODate, getEntry: GetEntry): boolean {
  if (!isPlannedOn(habit, date)) return false;
  const { goal, days } = planOn(habit, date);
  if (goal.period === "day") return true;
  const dates = periodDates(goal.period, periodOf(goal.period, date));
  const before = dates.filter((d) => d < date);
  const missing = periodTarget(habit, dates, date, getEntry) - doneOver(habit, before, getEntry);
  const left = dates.filter((d) => d >= date && days.includes(weekday(d))).length;
  return missing > 0 && missing >= left;
}
