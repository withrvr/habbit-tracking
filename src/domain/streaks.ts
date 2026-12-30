import { addDays, later, periodDates, periodOf, type Scope, shiftPeriod } from "./dates";
import { doneOver, type GetEntry, isNeededOn, targetOver } from "./goals";
import { dayValue, isPlannedOn, planOn } from "./plan";
import { type ShareOn, scoreOf } from "./stats";
import type { Timing } from "./times";
import type { Habit, ISODate } from "./types";

export interface Run {
  start: ISODate;
  end: ISODate;
  /** In days, weeks or months: see `Streak.unit`. */
  length: number;
}

export interface Streak {
  unit: Scope;
  current: number;
  best: number;
  /** Every run, oldest first. */
  runs: Run[];
}

/** A step of the walk: goal met, missed, or passed over. */
type Step = "met" | "missed" | "passed";

/**
 * A habit's streaks up to and including `upTo` (docs/ARCHITECTURE.md §4). Rest days, skipped
 * days and anything that can still be done are passed over: they neither add nor break.
 */
export function streakOf(habit: Habit, upTo: ISODate, today: ISODate, getEntry: GetEntry): Streak {
  const unit = planOn(habit, upTo).goal.period;
  const seen: GetEntry = (id, date) => (date > upTo ? undefined : getEntry(id, date));
  const runs: Run[] = [];
  let open = false;
  const add = (step: Step, start: ISODate, end: ISODate) => {
    if (step === "passed") return;
    const run = runs.at(-1);
    if (step === "missed") open = false;
    else if (open && run) {
      run.end = end;
      run.length += 1;
    } else {
      runs.push({ start, end, length: 1 });
      open = true;
    }
  };

  if (unit === "day") {
    for (let d = habit.startDate; d <= upTo; d = addDays(d, 1))
      add(dayStep(habit, d, today, seen), d, d);
  } else {
    const last = periodOf(unit, upTo);
    for (let key = periodOf(unit, habit.startDate); key <= last; key = shiftPeriod(unit, key, 1)) {
      const dates = periodDates(unit, key);
      const target = targetOver(habit, dates, seen);
      const end = dates.at(-1) ?? key;
      const isOpen = end > upTo || end >= today;
      const met = target > 0 && doneOver(habit, dates, seen) >= target;
      const step = met ? "met" : target === 0 || isOpen ? "passed" : "missed";
      add(step, dates[0] ?? key, end);
    }
  }
  return {
    unit,
    current: open ? (runs.at(-1)?.length ?? 0) : 0,
    best: Math.max(0, ...runs.map((r) => r.length)),
    runs,
  };
}

/** The longest run within `from` and `to`: what came before `from` does not count. */
export function bestIn(
  habit: Habit,
  from: ISODate,
  to: ISODate,
  today: ISODate,
  getEntry: GetEntry,
): Pick<Streak, "best" | "unit"> {
  return streakOf({ ...habit, startDate: later(habit.startDate, from) }, to, today, getEntry);
}

function dayStep(habit: Habit, date: ISODate, today: ISODate, getEntry: GetEntry): Step {
  if (!isPlannedOn(habit, date)) return "passed";
  const value = dayValue(getEntry(habit.id, date), planOn(habit, date));
  if (value === 1) return "met";
  if (value === null || date >= today || !isNeededOn(habit, date, getEntry)) return "passed";
  return "missed";
}

/**
 * Days in a row, from `first` up to `upTo`, on which the whole day reached `percent`. One
 * `shares` for each habit.
 */
export function overallStreak(
  shares: readonly ShareOn[],
  first: ISODate,
  upTo: ISODate,
  today: ISODate,
  percent: number,
): number {
  let days = 0;
  for (let d = upTo; d >= first; d = addDays(d, -1)) {
    const score = scoreOf(shares, [d]).percent;
    if (score === null) continue;
    if (score >= percent) days += 1;
    else if (d < today) break;
  }
  return days;
}

export const MILESTONES = [3, 7, 21, 30, 66, 100, 365];

/** "12 days", "1 week". */
export const streakWords = (n: number, unit: Scope) => `${n} ${unit}${n === 1 ? "" : "s"}`;

const EVENING = 18 * 60;

/**
 * The streak ends tonight unless the habit is done: its time has come, or, with no time, it
 * is evening.
 */
export const isAtRisk = (needed: boolean, done: boolean, timing: Timing, minutes: number) =>
  needed &&
  !done &&
  (timing === "due" || timing === "overdue" || (timing === "none" && minutes >= EVENING));
