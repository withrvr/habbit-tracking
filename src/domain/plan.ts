import { weekday } from "./dates";
import type { Entry, Habit, ISODate, PlanVersion } from "./types";

/** The plan version in force on `date`: the latest with `from ≤ date`. */
export function planOn(habit: Habit, date: ISODate): PlanVersion {
  const versions = habit.plan;
  const first = versions[0];
  if (!first) throw new Error(`Habit ${habit.id} has no plan`);
  let current = first;
  for (const v of versions) {
    if (v.from <= date) current = v;
    else break;
  }
  return current;
}

/** The habit exists on `date`: started, and not archived on or before it. */
export function isActiveOn(habit: Habit, date: ISODate): boolean {
  return habit.startDate <= date && (habit.archivedAt === null || date < habit.archivedAt);
}

/** Active and the date's weekday is in the plan in force that day. */
export function isPlannedOn(habit: Habit, date: ISODate): boolean {
  return isActiveOn(habit, date) && planOn(habit, date).days.includes(weekday(date));
}

/**
 * How much of the day's plan an entry covers: 0, a fraction (doses), or 1.
 * `null` for a skipped day, which is neutral.
 */
export function dayValue(entry: Entry | undefined, plan: PlanVersion): number | null {
  if (!entry) return 0;
  if (entry.skipped) return null;
  const doses = Math.max(1, plan.doses);
  return Math.min(entry.count, doses) / doses;
}
