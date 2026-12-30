import { change } from "../domain/analysis";
import { addDays } from "../domain/dates";
import { eveningWords, morningWords, type Words } from "../domain/digest";
import { goalProgress, isDoneOn, isNeededOn } from "../domain/goals";
import { dayValue, isPlannedOn, planOn } from "../domain/plan";
import { endOf, type Notice } from "../domain/schedule";
import { streakWords } from "../domain/streaks";
import { clockText, doseTimesOf, startOf, timeLabel, toTime } from "../domain/times";
import type { Habit, ISODate } from "../domain/types";
import { allInOrder, getEntry, habits, settings, todos } from "./app";
import { score, streak } from "./scores";

/** What the morning brief and the end-of-day report say, on screen and in their notification. */

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const dayName = (date: ISODate) => WEEKDAY.format(new Date(date));

/** A day against the same weekday a week before: Mondays are like Mondays. */
function versusLastWeek(date: ISODate) {
  const before = addDays(date, -7);
  const now = score(habits.value, [date]);
  return {
    date,
    score: now,
    change: change(now.percent, score(habits.value, [before]).percent),
    than: `last ${dayName(before)}`,
  };
}

const clock = (minutes: number) => clockText(toTime(minutes), settings.value.clock);

export function morning(date: ISODate) {
  const all = allInOrder.value.filter(
    (h) => isPlannedOn(h, date) && !getEntry(h.id, date)?.skipped,
  );
  // As Today counts them: a weekly habit only once the days left are all needed.
  const planned = all.filter((h) => isNeededOn(h, date, getEntry) || isDoneOn(h, date, getEntry));
  const canWait = all.filter((h) => {
    const goal = goalProgress(h, date, getEntry);
    return goal && goal.done < goal.target && !planned.includes(h);
  });
  const timed = planned
    .flatMap((habit) => {
      const at = startOf(planOn(habit, date), 0, settings.value);
      return at === null ? [] : [{ habit, at }];
    })
    .sort((a, b) => a.at - b.at);
  const streaks = planned
    .map((habit) => ({ habit, run: streak(habit, addDays(date, -1)) }))
    .filter((s) => s.run.current >= 3)
    .sort((a, b) => b.run.current - a.run.current);
  return {
    planned,
    canWait,
    pages: new Set(planned.map((h) => h.pageId)).size,
    timed,
    anytime: planned.filter((h) => !timed.some((t) => t.habit === h)),
    todos: todos.value.filter((t) => t.date === date && !t.done),
    yesterday: versusLastWeek(addDays(date, -1)),
    streaks,
  };
}

export function evening(date: ISODate) {
  const planned = allInOrder.value.filter((h) => isPlannedOn(h, date));
  const value = (h: Habit) => dayValue(getEntry(h.id, date), planOn(h, date));
  const open = planned.filter((h) => (value(h) ?? 1) < 1 && isNeededOn(h, date, getEntry));
  return {
    today: versusLastWeek(date),
    done: planned.filter((h) => value(h) === 1),
    open,
    atRisk: open.flatMap((habit) => {
      const run = streak(habit, date);
      return run.current > 0 ? [{ habit, run }] : [];
    }),
  };
}

/** The title and text of a notification, built when it is shown. */
export function wordsOf(n: Notice): Words {
  if (n.kind === "morning") {
    const m = morning(n.date);
    const first = m.timed[0];
    return morningWords({
      planned: m.planned.length,
      pages: m.pages,
      first: first ? `${first.habit.name} ${clock(first.at)}` : null,
      todos: m.todos.length,
      yesterday: m.yesterday.score,
      change: m.yesterday.change,
      than: m.yesterday.than,
      streaks: m.streaks.map((s) => `${s.habit.name} ${s.run.current}`),
    });
  }
  if (n.kind === "evening") {
    const e = evening(n.date);
    return eveningWords({
      today: e.today.score,
      change: e.today.change,
      than: e.today.than,
      open: e.open.map((h) => h.name),
      atRisk: e.atRisk.map((r) => `${r.habit.name} (${r.run.current})`),
    });
  }
  const habit = habits.value.find((h) => h.id === n.habitId);
  if (!habit) return { title: "Habit Tracker", body: "" };
  const plan = planOn(habit, n.date);
  const title = `${n.kind === "nag" ? "⏳" : habit.emoji} ${habit.name}`.trim();
  const end = endOf(plan, settings.value);
  if (n.kind === "nag" && end !== null) return { title, body: `Until ${clock(end)}.` };
  const run = streak(habit, n.date);
  const count = (getEntry(habit.id, n.date)?.count ?? 0) + 1;
  const own = doseTimesOf(plan, settings.value)?.[n.dose ?? -1];
  const body = [
    plan.doses > 1 && `${n.dose === undefined ? count : n.dose + 1} of ${plan.doses}`,
    own ? clockText(own, settings.value.clock) : timeLabel(plan, settings.value),
    run.current > 0 && `🔥 ${streakWords(run.current, run.unit)}`,
  ];
  return { title, body: body.filter(Boolean).join(" · ") };
}
