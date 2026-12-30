import { daysBetween, periodDates, periodOf, type Scope, toISODate, weekday } from "./dates";
import { doneOver, type GetEntry, isNeededOn, isTrackedOn, targetOver } from "./goals";
import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
import { type Score, type ShareOn, scoreOf } from "./stats";
import { doseSpan, type TimeRules } from "./times";
import type { Habit, ISODate, Section } from "./types";

/** Everything Stats and Compare show (docs/ARCHITECTURE.md §4). Pure: no signals, no clock. */

// ---- which habits ----------------------------------------------------------------------------

/** "p.<page>" or "s.<section>"; none at all means the whole day. */
export type Pick = string;

export const inScope = (habits: Habit[], picks: readonly Pick[]): Habit[] =>
  picks.length === 0
    ? habits
    : habits.filter((h) => picks.includes(`p.${h.pageId}`) || picks.includes(`s.${h.sectionId}`));

/** Tapping a page or section in the filter. A page stands for all its sections. */
export function togglePick(picks: readonly Pick[], pick: Pick, sections: Section[]): Pick[] {
  const pageOf = (p: Pick) => sections.find((s) => `s.${s.id}` === p)?.pageId;
  const ofPage = (id: string) => sections.filter((s) => s.pageId === id).map((s) => `s.${s.id}`);
  if (picks.includes(pick)) return picks.filter((p) => p !== pick);
  if (pick.startsWith("p.")) return [...picks.filter((p) => `p.${pageOf(p)}` !== pick), pick];
  const page = pageOf(pick) ?? "";
  // The page was on as a whole: taking one section out leaves the others.
  if (picks.includes(`p.${page}`))
    return [...picks.filter((p) => p !== `p.${page}`), ...ofPage(page).filter((p) => p !== pick)];
  const next = [...picks, pick];
  const all = ofPage(page);
  return all.every((p) => next.includes(p))
    ? [...next.filter((p) => !all.includes(p)), `p.${page}`]
    : next;
}

// ---- plan against actual ---------------------------------------------------------------------

export interface PlanPoint {
  /** The day, or the first day of a week or month. */
  date: ISODate;
  plan: number;
  /** Null for days to come. */
  actual: number | null;
}

/**
 * The points each day would bring if everything went as planned, next to those it brought.
 * A week or month goal is spread evenly over the days it is tracked on and not skipped, and
 * any day done counts toward it.
 */
export function planSeries(
  habits: Habit[],
  dates: readonly ISODate[],
  today: ISODate,
  getEntry: GetEntry,
): PlanPoint[] {
  const perDay = new Map<string, number>();
  const isOpen = (habit: Habit, date: ISODate) =>
    isTrackedOn(habit, date) && !getEntry(habit.id, date)?.skipped;
  /** The part of a done day that the goal asks for on each day that was not skipped. */
  const spread = (habit: Habit, date: ISODate, scope: Scope) => {
    const key = `${habit.id}|${periodOf(scope, date)}`;
    let share = perDay.get(key);
    if (share === undefined) {
      const period = periodDates(scope, periodOf(scope, date));
      const open = period.filter((d) => isOpen(habit, d)).length;
      share = targetOver(habit, period, getEntry) / Math.max(1, open);
      perDay.set(key, share);
    }
    return share;
  };
  return dates.map((date) => {
    let plan = 0;
    let actual = 0;
    for (const habit of habits) {
      if (!isActiveOn(habit, date)) continue;
      const { goal, points } = planOn(habit, date);
      const value = dayValue(getEntry(habit.id, date), planOn(habit, date));
      if (goal.period === "day") {
        if (value === null || !isPlannedOn(habit, date)) continue;
        plan += points;
      } else if (isOpen(habit, date)) plan += points * spread(habit, date, goal.period);
      actual += points * (value ?? 0);
    }
    return { date, plan, actual: date <= today ? actual : null };
  });
}

/** Running totals, for the burn-up view. */
export function runningTotal(series: PlanPoint[]): PlanPoint[] {
  let plan = 0;
  let actual = 0;
  return series.map((p) => {
    plan += p.plan;
    actual += p.actual ?? 0;
    return { date: p.date, plan, actual: p.actual === null ? null : actual };
  });
}

/** Where a running total ends if the pace stays the same; null once nothing is left. */
export function projection(total: PlanPoint[]): { points: number; percent: number } | null {
  const end = total.at(-1);
  const now = total.findLast((p) => p.actual !== null);
  if (!end || !now || now === end || now.plan === 0 || end.plan === 0) return null;
  const points = ((now.actual ?? 0) / now.plan) * end.plan;
  return { points, percent: Math.round((points / end.plan) * 100) };
}

/** Days grouped by day, week or month, in order. */
export function groupDates(
  dates: readonly ISODate[],
  by: Scope,
): { key: string; dates: ISODate[] }[] {
  const groups = new Map<string, ISODate[]>();
  for (const date of dates) {
    const key = periodOf(by, date);
    const list = groups.get(key);
    if (list) list.push(date);
    else groups.set(key, [date]);
  }
  return [...groups].map(([key, list]) => ({ key, dates: list }));
}

// ---- figures ---------------------------------------------------------------------------------

/** Days on which everything planned was done. */
export const perfectDays = (shares: readonly ShareOn[], dates: readonly ISODate[]): number =>
  dates.filter((d) => scoreOf(shares, [d]).percent === 100).length;

/** The score of each weekday (0 = Monday), in the order given. */
export const byWeekday = (
  shares: readonly ShareOn[],
  dates: readonly ISODate[],
  order: readonly number[],
): Score[] =>
  order.map((day) =>
    scoreOf(
      shares,
      dates.filter((d) => weekday(d) === day),
    ),
  );

const DAY = 24 * 60;

/** Minutes from the midnight that starts `date` to a moment, by the clock on the wall. */
function minutesFrom(date: ISODate, moment: string): number {
  const at = new Date(moment);
  return daysBetween(date, toISODate(at)) * DAY + at.getHours() * 60 + at.getMinutes();
}

/** Of the doses that have a time and were ticked as they were taken, how many were on time. */
export function onTime(
  habits: Habit[],
  dates: readonly ISODate[],
  getEntry: GetEntry,
  rules: TimeRules,
): { onTime: number; timed: number; percent: number | null } {
  let good = 0;
  let timed = 0;
  for (const habit of habits)
    for (const date of dates) {
      if (!isActiveOn(habit, date)) continue;
      const plan = planOn(habit, date);
      getEntry(habit.id, date)?.doneAt.forEach((moment, i) => {
        const span = moment === null ? null : doseSpan(plan, i, rules);
        if (moment === null || !span) return;
        timed += 1;
        // Only the time of the clock counts: the hour at which the day ends may have been
        // another one then, and 00:30 belonged to the day before.
        const after = (((minutesFrom(date, moment) - span.start) % DAY) + DAY) % DAY;
        if (after <= span.end - span.start) good += 1;
      });
    }
  return { onTime: good, timed, percent: timed > 0 ? Math.round((good / timed) * 100) : null };
}

/** How many of a habit's days, weeks or months in `dates` reached the goal. Open ones wait. */
export function goalHits(
  habit: Habit,
  dates: readonly ISODate[],
  today: ISODate,
  getEntry: GetEntry,
): { met: number; total: number; unit: Scope } {
  const unit = planOn(habit, dates.at(-1) ?? today).goal.period;
  let met = 0;
  let total = 0;
  for (const { key } of groupDates(dates, unit)) {
    const whole = periodDates(unit, key);
    const target = targetOver(habit, whole, getEntry);
    if (target === 0) continue;
    const reached = doneOver(habit, whole, getEntry) >= target;
    if (!reached && (whole.at(-1) ?? key) >= today) continue;
    // A day that a week or month goal of that time could do without was no miss.
    if (!reached && unit === "day" && !isNeededOn(habit, key, getEntry)) continue;
    total += 1;
    if (reached) met += 1;
  }
  return { met, total, unit };
}

// ---- change ----------------------------------------------------------------------------------

export interface Change {
  /** "up", "down", "same", or "none" when there is nothing to compare. */
  way: "up" | "down" | "same" | "none";
  /** The difference: percentage points for percentages. */
  by: number;
  /** In percent of what it was; null when that was 0 ("new"). */
  relative: number | null;
}

/** From `before` to `now`. Uses the rounded numbers on screen, so what is shown adds up. */
export function change(now: number | null, before: number | null): Change {
  if (now === null || before === null) return { way: "none", by: 0, relative: null };
  const by = now - before;
  return {
    way: by > 0 ? "up" : by < 0 ? "down" : "same",
    by,
    relative: before === 0 ? null : Math.round((by / before) * 1000) / 10,
  };
}
