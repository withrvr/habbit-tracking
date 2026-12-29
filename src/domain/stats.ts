import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
import type { Entry, Habit, ISODate } from "./types";

export interface DayScore {
  /** Habits planned that day (skipped ones excluded). */
  planned: number;
  /** Habits fully done. */
  done: number;
  plannedPoints: number;
  donePoints: number;
  /** Ticks on habits not planned that day: shown, never part of the percentage. */
  bonus: number;
  /** 0–100, or null when nothing is planned. */
  percent: number | null;
}

/** Score of `habits` on `date` (docs/ARCHITECTURE.md §4). */
export function dayScore(
  habits: Habit[],
  date: ISODate,
  getEntry: (habitId: string, date: ISODate) => Entry | undefined,
): DayScore {
  let planned = 0;
  let done = 0;
  let plannedPoints = 0;
  let donePoints = 0;
  let bonus = 0;
  for (const habit of habits) {
    if (!isPlannedOn(habit, date)) {
      if (isActiveOn(habit, date) && (getEntry(habit.id, date)?.count ?? 0) > 0) bonus += 1;
      continue;
    }
    const plan = planOn(habit, date);
    const value = dayValue(getEntry(habit.id, date), plan);
    if (value === null) continue;
    planned += 1;
    plannedPoints += plan.points;
    donePoints += plan.points * value;
    if (value === 1) done += 1;
  }
  const percent = plannedPoints > 0 ? Math.round((donePoints / plannedPoints) * 100) : null;
  return { planned, done, plannedPoints, donePoints, bonus, percent };
}
