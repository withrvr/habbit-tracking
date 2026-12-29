import { type GetEntry, isNeededOn } from "./goals";
import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
import type { Habit, ISODate } from "./types";

/** What a habit, or several, add to a score. */
export interface Share {
  /** Habits that count that day: planned, not skipped, and done or needed. */
  planned: number;
  /** Habits fully done. */
  done: number;
  plannedPoints: number;
  donePoints: number;
  /** Ticks on habits not planned that day: shown, never part of the percentage. */
  bonus: number;
}

export interface Score extends Share {
  /** 0–100, or null when nothing is planned. */
  percent: number | null;
}

/** What one habit adds, day by day. */
export type ShareOn = (date: ISODate) => Share;

const NOTHING: Share = { planned: 0, done: 0, plannedPoints: 0, donePoints: 0, bonus: 0 };
const EXTRA: Share = { ...NOTHING, bonus: 1 };

/** One habit on one day (docs/ARCHITECTURE.md §4). */
export function shareOf(habit: Habit, date: ISODate, getEntry: GetEntry): Share {
  if (!isActiveOn(habit, date)) return NOTHING;
  const entry = getEntry(habit.id, date);
  if (!isPlannedOn(habit, date)) return (entry?.count ?? 0) > 0 ? EXTRA : NOTHING;
  const plan = planOn(habit, date);
  const value = dayValue(entry, plan);
  if (value === null) return NOTHING;
  // "3 times a week" is no miss on a day it can still wait.
  if (value < 1 && !isNeededOn(habit, date, getEntry)) return NOTHING;
  return {
    planned: 1,
    done: value === 1 ? 1 : 0,
    plannedPoints: plan.points,
    donePoints: plan.points * value,
    bonus: 0,
  };
}

/** The score over `dates`: points done out of points planned. One `shares` for each habit. */
export function scoreOf(shares: readonly ShareOn[], dates: readonly ISODate[]): Score {
  const sum = { ...NOTHING };
  for (const shareOn of shares)
    for (const date of dates) {
      const s = shareOn(date);
      sum.planned += s.planned;
      sum.done += s.done;
      sum.plannedPoints += s.plannedPoints;
      sum.donePoints += s.donePoints;
      sum.bonus += s.bonus;
    }
  return { ...sum, percent: percentOf(sum) };
}

/** 100% only when everything is done: 290 of 291 is 99%. */
function percentOf({ donePoints, plannedPoints }: Share): number | null {
  if (plannedPoints === 0) return null;
  const percent = Math.round((donePoints / plannedPoints) * 100);
  return donePoints < plannedPoints ? Math.min(99, percent) : 100;
}
