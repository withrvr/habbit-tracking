import { describe, expect, it } from "vitest";
import { addDays, periodDates } from "./dates";
import { newHabit } from "./factory";
import type { GetEntry } from "./goals";
import { doneOver, goalProgress, isNeededOn, targetOver } from "./goals";
import { editPlan, type PlanPatch, planOn } from "./plan";
import { scoreOf, shareOf } from "./stats";
import { bestIn, isAtRisk, overallStreak, streakOf } from "./streaks";
import type { Entry, Habit, ISODate } from "./types";

const dayScore = (habits: Habit[], date: ISODate, get: GetEntry) => rangeScore(habits, [date], get);
const rangeScore = (habits: Habit[], dates: readonly ISODate[], get: GetEntry) =>
  scoreOf(
    habits.map((h) => (d: ISODate) => shareOf(h, d, get)),
    dates,
  );

const NOW = "2026-11-01T08:00:00.000Z";
const TODAY = "2026-12-09"; // a Wednesday
const WEEK = periodDates("week", "2026-W50"); // 7–13 December

const make = (plan: PlanPatch = {}, startDate = "2026-11-30"): Habit =>
  newHabit(
    { pageId: "p", sectionId: "s", name: "H", emoji: "", color: "red", order: 0, startDate },
    NOW,
    plan,
  );

/** "x" done, "s" skipped, "." not done, "/" half, one letter a day from `from`. */
function ticks(marks: string, from: ISODate) {
  const map = new Map<ISODate, Entry>();
  [...marks].forEach((m, i) => {
    const date = addDays(from, i);
    const count = m === "x" ? 2 : m === "/" ? 1 : 0;
    if (m !== ".")
      map.set(date, { habitId: "", date, count, skipped: m === "s", doneAt: [], updatedAt: NOW });
  });
  return (_: string, date: ISODate) => map.get(date);
}

const DAILY = make({ doses: 2 });
const streak = (habit: Habit, marks: string, upTo = TODAY) => {
  const { current, best } = streakOf(habit, upTo, TODAY, ticks(marks, "2026-11-30"));
  return [current, best];
};

it("the longest run of a range counts only what lies in it", () => {
  const best = (marks: string, from: ISODate, to: ISODate, habit = DAILY) =>
    bestIn(habit, from, to, TODAY, ticks(marks, "2026-11-30")).best;
  // Ended the day before the range does: it is still its longest.
  expect(best("xxxx.x...", "2026-11-30", "2026-12-05")).toBe(4);
  expect(best("xxxxxxxxx", "2026-12-03", "2026-12-06")).toBe(4);
  expect(best("xxxx.xxxx", "2026-12-04", "2026-12-04")).toBe(0);
  const weekly = make({ doses: 2, goal: { period: "week", target: 1 } });
  expect(bestIn(weekly, "2026-11-30", TODAY, TODAY, ticks("x......x", "2026-11-30"))).toMatchObject(
    { best: 2, unit: "week" },
  );
});

describe("daily streaks", () => {
  it("counts days in a row, and today only once it is done", () => {
    expect(streak(DAILY, "xxxxxxxxx.")).toEqual([9, 9]);
    expect(streak(DAILY, "xxxxxxxxxx")).toEqual([10, 10]);
    expect(streak(DAILY, "xxxxxxxx..")).toEqual([0, 8]);
    expect(streak(DAILY, "xxxx.xxxxx")).toEqual([5, 5]);
  });

  it("a missed day is a miss when looked back at, and today stays open from any day ahead", () => {
    expect(streak(DAILY, "xxxx.xxxx.", "2026-12-03")).toEqual([4, 4]);
    expect(streak(DAILY, "xxxx.xxxx.", "2026-12-04")).toEqual([0, 4]);
    expect(streak(DAILY, "xxxx.xxxx.", "2026-12-12")).toEqual([4, 4]);
  });

  it("passes over skipped days, and half the doses is a miss", () => {
    expect(streak(DAILY, "xxxssxxxxx")).toEqual([8, 8]);
    expect(streak(DAILY, "xxx/xxxxxx")).toEqual([6, 6]);
  });

  it("passes over weekdays that are not planned, ticked or not", () => {
    const monWedFri = make({ days: [0, 2, 4], doses: 2 });
    expect(streak(monWedFri, "x.x.x..x.x")).toEqual([5, 5]);
    expect(streak(monWedFri, "xxxxx..x.x")).toEqual([5, 5]);
  });

  it("does not count archived days as misses", () => {
    const terms = planOn(DAILY, TODAY);
    const paused: Habit = {
      ...DAILY,
      plan: [
        { ...terms, from: "2026-11-30" },
        { ...terms, from: "2026-12-02", days: [] },
        { ...terms, from: "2026-12-07" },
      ],
    };
    expect(streak(paused, "xx.....xx.")).toEqual([4, 4]);
  });

  it("lists every run with its dates", () => {
    const { runs } = streakOf(DAILY, TODAY, TODAY, ticks("xx.xxx....", "2026-11-30"));
    expect(runs).toEqual([
      { start: "2026-11-30", end: "2026-12-01", length: 2 },
      { start: "2026-12-03", end: "2026-12-05", length: 3 },
    ]);
  });
});

describe("a goal of 3 a week", () => {
  const gym = make({ goal: { period: "week", target: 3 }, doses: 2 });

  it("counts weeks, and this week only once it is reached", () => {
    expect(streakOf(gym, TODAY, TODAY, ticks("x.x.x..xx.", "2026-11-30"))).toMatchObject({
      unit: "week",
      current: 1,
    });
    expect(streakOf(gym, TODAY, TODAY, ticks("x.x.x..xxx", "2026-11-30")).current).toBe(2);
    expect(streakOf(gym, TODAY, TODAY, ticks("x.x....xxx", "2026-11-30")).current).toBe(1);
    // A week short of its goal: open until its Sunday, a miss on it. Next week, this one is open.
    const short = ticks("x.x....x..", "2026-11-30");
    const before = ticks("x.x.x..x..", "2026-11-30");
    expect(streakOf(gym, "2026-12-06", TODAY, short).current).toBe(0);
    expect(streakOf(gym, "2026-12-16", TODAY, before).current).toBe(1);
  });

  it("is only a miss once every day left is needed, so misses add up to what is lacking", () => {
    const at = (marks: string) => {
      const get = ticks(marks, "2026-12-07");
      return {
        needed: WEEK.filter((d) => isNeededOn(gym, d, get)).length,
        ...rangeScore([gym], WEEK, get),
      };
    };
    expect(at(".......")).toMatchObject({ planned: 3, done: 0 });
    expect(at("x......")).toMatchObject({ planned: 3, done: 1 });
    expect(at("xx.....")).toMatchObject({ planned: 3, done: 2 });
    expect(at("xxx....")).toMatchObject({ planned: 3, done: 3, percent: 100 });
    expect(at("xxxxx..")).toMatchObject({ planned: 5, done: 5, percent: 100 });
  });

  it("leaves a free day out of the day's score", () => {
    const get = ticks("", "2026-12-07");
    expect(dayScore([gym], "2026-12-07", get).percent).toBeNull();
    expect(dayScore([gym], "2026-12-11", get)).toMatchObject({ planned: 1, percent: 0 });
  });

  it("asks for less when tracked for part of the week or month", () => {
    const get = ticks("", "2026-12-07");
    const target = (habit: Habit, dates = WEEK) => targetOver(habit, dates, get);
    expect(target(gym)).toBe(3);
    expect(target(gym, periodDates("month", "2026-12"))).toBe(13);
    expect(target({ ...gym, startDate: "2026-12-12" })).toBe(1);
    expect(target(make({ goal: { period: "month", target: 12 } }))).toBe(3);
    expect(target(make({ goal: { period: "week", target: 5 }, days: [5, 6] }))).toBe(2);
  });

  it("asks for at least one day, for as long as the plan of that day says", () => {
    const get = ticks("", "2026-12-07");
    const once = make({ goal: { period: "week", target: 1 } }, "2026-12-12");
    expect(targetOver(once, WEEK, get)).toBe(1);
    // Daily until Tuesday, 3 a week from Wednesday: this week asks for 3.
    const plan = editPlan(
      make().plan,
      { goal: { period: "week", target: 3 } },
      "today",
      "2026-12-09",
    );
    expect(goalProgress({ ...gym, plan }, TODAY, get)).toMatchObject({ target: 3 });
  });

  it("judges a day as it was that day, whatever changes later in the week", () => {
    const monday = (habit: Habit, marks: string) =>
      dayScore([habit], "2026-12-07", ticks(marks, "2026-12-07")).percent;
    expect(monday(gym, ".......")).toBeNull();
    const plan = editPlan(gym.plan, { days: [0, 2, 4] }, "today", "2026-12-09");
    expect(monday({ ...gym, plan }, ".......")).toBeNull();
    const five = make({ goal: { period: "week", target: 5 }, doses: 2 });
    expect(monday(five, ".ss....")).toBeNull();
  });

  it("leaves some of the doses on a free day out, too", () => {
    expect(dayScore([gym], "2026-12-07", ticks("/", "2026-12-07")).percent).toBeNull();
    expect(dayScore([gym], "2026-12-11", ticks("/", "2026-12-11")).percent).toBe(50);
  });

  it("an extra day never hides a miss of a daily goal", () => {
    const monWedFri = make({ days: [0, 2, 4], doses: 2 });
    expect(doneOver(monWedFri, WEEK, ticks(".xx..x.", "2026-12-07"))).toBe(1);
  });

  it("counts a tick on a rest day toward the goal", () => {
    const weekend = make({ goal: { period: "week", target: 2 }, days: [5, 6], doses: 2 });
    const get = ticks("x....x.", "2026-12-07");
    expect(doneOver(weekend, WEEK, get)).toBe(2);
    expect(isNeededOn(weekend, "2026-12-13", get)).toBe(false);
  });
});

it("the overall streak counts days at 80% or more", () => {
  const five = Array.from({ length: 5 }, () => make());
  const missed = new Set([
    `${five[0]?.id}2026-12-08`,
    `${five[0]?.id}2026-12-05`,
    `${five[1]?.id}2026-12-05`,
  ]);
  const get = (id: string, date: ISODate) =>
    date >= TODAY || missed.has(id + date)
      ? undefined
      : { habitId: id, date, count: 1, skipped: false, doneAt: [], updatedAt: NOW };
  const good = (habits: Habit[], percent: number, upTo = TODAY) =>
    overallStreak(
      habits.map((h) => (d: ISODate) => shareOf(h, d, get)),
      "2026-11-30",
      upTo,
      TODAY,
      percent,
    );
  expect(good(five, 80)).toBe(3); // 6, 7 and 8 December
  expect(good(five, 100)).toBe(0);
  // Looked at from the day of the miss, the run is over; from a day to come, today is open.
  expect(good(five, 80, "2026-12-05")).toBe(0);
  expect(good(five, 80, "2026-12-11")).toBe(3);
  expect(good([], 80)).toBe(0);
});

it("is at risk from its time on, or in the evening without one", () => {
  expect(isAtRisk(true, false, "due", 400)).toBe(true);
  expect(isAtRisk(true, false, "later", 1200)).toBe(false);
  expect(isAtRisk(true, false, "none", 1079)).toBe(false);
  expect(isAtRisk(true, false, "none", 1080)).toBe(true);
  expect(isAtRisk(true, true, "none", 1200)).toBe(false);
  expect(isAtRisk(false, false, "due", 1200)).toBe(false);
});
