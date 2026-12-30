import { periodOf, type Scope } from "../../domain/dates";
import { goalProgress } from "../../domain/goals";
import { dayValue, planOn } from "../../domain/plan";
import { timeLabel } from "../../domain/times";
import type { Habit, ISODate } from "../../domain/types";
import { getEntry, settings, today } from "../../state/app";
import { timingOf } from "../../state/live";

/** What is said about a habit on a day: its time, and the rest. */
export function factsOf(habit: Habit, date: ISODate): { time: string; rest: string[] } {
  const plan = planOn(habit, date);
  const entry = getEntry(habit.id, date);
  const timing = timingOf(habit, date);
  const goal = goalProgress(habit, date, getEntry);
  const isNow = (scope: Scope) => periodOf(scope, date) === periodOf(scope, today.value);
  const word = timing === "due" ? "now" : timing === "overdue" ? "late" : "";
  return {
    time: [timeLabel(plan, settings.value), word].filter(Boolean).join(", "),
    rest: [
      dayValue(entry, plan) === null && "skipped",
      plan.doses > 1 &&
        `${Math.min(entry?.count ?? 0, plan.doses)} of ${plan.doses}${date === today.value ? " today" : ""}`,
      goal &&
        `${goal.done} of ${goal.target} ${isNow(goal.period) ? "this" : "that"} ${goal.period}`,
    ].filter((x) => x !== false && x !== null && x !== undefined) as string[],
  };
}
