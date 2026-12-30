import { describe, expect, it } from "vitest";
import {
  byWeekday,
  change,
  goalHits,
  groupDates,
  inScope,
  onTime,
  perfectDays,
  planSeries,
  projection,
  runningTotal,
  togglePick,
} from "./analysis";
import { addDays, periodDates } from "./dates";
import { newHabit, newSection } from "./factory";
import type { PlanPatch } from "./plan";
import { scoreOf, shareOf } from "./stats";
import { DEFAULT_SETTINGS, type Entry, type Habit, type ISODate } from "./types";

const NOW = "2026-11-01T08:00:00.000Z";
const TODAY = "2026-12-09"; // a Wednesday
const LAST = periodDates("week", "2026-W49"); // 30 Nov – 6 Dec
const THIS = periodDates("week", "2026-W50"); // 7 – 13 Dec

const make = (id: string, plan: PlanPatch = {}, pageId = "p", sectionId = "s"): Habit => ({
  ...newHabit(
    { pageId, sectionId, name: id, emoji: "", color: "red", order: 0, startDate: "2026-11-01" },
    NOW,
    plan,
  ),
  id,
});

/**
 * Two weeks by hand, from Monday 30 November.
 * walk: every day, 1 point. gym: 3 a week, 2 points. pills: twice a day, 1 point.
 */
const walk = make("walk");
const gym = make("gym", { goal: { period: "week", target: 3 }, points: 2 });
const pills = make("pills", { doses: 2, doseTimes: ["08:00", "20:00"] }, "q", "t");
const ALL = [walk, gym, pills];
const MARKS: Record<string, string> = {
  walk: "xxxx..x" + "xx.",
  gym: "x.x...." + "x..",
  pills: "2222222" + "210",
};
const entries = new Map<string, Entry>();
for (const [id, marks] of Object.entries(MARKS))
  [...marks].forEach((m, i) => {
    const count = m === "x" ? 1 : Number(m) || 0;
    const date = addDays("2026-11-30", i);
    if (count > 0)
      entries.set(id + date, {
        habitId: id,
        date,
        count,
        skipped: false,
        doneAt: Array(count).fill(null),
        updatedAt: NOW,
      });
  });
const get = (id: string, date: ISODate) => entries.get(id + date);
const shares = (list: Habit[]) => list.map((h) => (d: ISODate) => shareOf(h, d, get));
const past = (dates: readonly ISODate[]) => dates.filter((d) => d <= TODAY);

describe("a week worked out by hand", () => {
  it("last week: 5 of 7 walks, 2 of 3 gyms, all pills", () => {
    // Points: walk 5 of 7, gym 2×2 of 3×2, pills 7 of 7: 16 of 20.
    const s = scoreOf(shares(ALL), LAST);
    expect(s).toMatchObject({ planned: 17, done: 14, plannedPoints: 20, donePoints: 16 });
    expect(s.percent).toBe(80);
    expect(scoreOf(shares([gym]), LAST).percent).toBe(67);
  });

  it("this week until Wednesday, and the change", () => {
    // Points: walk 2 of 3, gym 2 of 2 (its free days do not count), pills 1.5 of 3: 5.5 of 8.
    const s = scoreOf(shares(ALL), past(THIS));
    expect(s).toMatchObject({ plannedPoints: 8, donePoints: 5.5, percent: 69 });
    expect(change(s.percent, 80)).toEqual({ way: "down", by: -11, relative: -13.7 });
  });

  it("perfect days leave out the free days of a weekly goal", () => {
    // 30 Nov to 3 Dec all done; on 4 and 5 December no walk; on the 6th the gym was needed.
    expect(perfectDays(shares(ALL), LAST)).toBe(4);
  });

  it("by weekday", () => {
    const [mon, , wed] = byWeekday(shares([walk]), past([...LAST, ...THIS]), [0, 1, 2]);
    expect([mon?.done, mon?.planned, wed?.done, wed?.planned]).toEqual([2, 2, 1, 2]);
  });

  it("goal hits: whole periods, an open one only once it is met", () => {
    const both = [...LAST, ...THIS];
    expect(goalHits(gym, both, TODAY, get)).toEqual({ met: 0, total: 1, unit: "week" });
    expect(goalHits(walk, past(both), TODAY, get)).toEqual({ met: 7, total: 9, unit: "day" });
  });
});

describe("plan against actual", () => {
  it("spreads a weekly goal over the week and adds up to all of it", () => {
    const series = planSeries(ALL, THIS, TODAY, get);
    expect(series[0]?.plan).toBeCloseTo(1 + 6 / 7 + 1);
    expect(series.map((p) => p.actual)).toEqual([4, 1.5, 0, null, null, null, null]);
    const total = runningTotal(series);
    expect(total.at(-1)?.plan).toBeCloseTo(7 + 6 + 7);
    expect(total.map((p) => p.actual)).toEqual([4, 5.5, 5.5, null, null, null, null]);
    // 5.5 points where 3 of 7 days should have brought 20 × 3 ÷ 7.
    expect(projection(total)?.percent).toBe(Math.round((5.5 / ((20 * 3) / 7)) * 100));
    expect(projection(runningTotal(planSeries(ALL, LAST, TODAY, get)))).toBeNull();
  });

  it("leaves out skipped days, and days before a habit began", () => {
    const skip = (_: string, date: ISODate): Entry | undefined =>
      date === "2026-12-08"
        ? { habitId: "walk", date, count: 0, skipped: true, doneAt: [], updatedAt: NOW }
        : undefined;
    const late = { ...walk, startDate: "2026-12-08" };
    expect(planSeries([late], past(THIS), TODAY, skip).map((p) => p.plan)).toEqual([0, 0, 1]);
  });

  it("groups days", () => {
    const weeks = groupDates(["2026-12-05", "2026-12-06", "2026-12-07"], "week");
    expect(weeks.map((g) => [g.key, g.dates.length])).toEqual([
      ["2026-W49", 2],
      ["2026-W50", 1],
    ]);
  });
});

it("on time: inside the range or the minutes around a time, also past midnight", () => {
  const at = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString();
  const night = make("n", { time: { kind: "window", start: "22:00", end: "01:00" } });
  const list: Record<string, (string | null)[]> = {
    "pills|2026-12-01": [at("2026-12-01", "08:25"), at("2026-12-01", "20:31")],
    "pills|2026-12-02": [null, at("2026-12-02", "19:45")],
    "n|2026-12-01": [at("2026-12-02", "00:59")],
    "n|2026-12-02": [at("2026-12-03", "01:01")],
    "walk|2026-12-01": [at("2026-12-01", "10:00")],
  };
  const get = (id: string, date: ISODate): Entry | undefined => {
    const doneAt = list[`${id}|${date}`];
    return doneAt && { habitId: id, date, count: 1, skipped: false, doneAt, updatedAt: NOW };
  };
  expect(onTime([pills, night, walk], LAST, get, DEFAULT_SETTINGS)).toEqual({
    onTime: 3,
    timed: 5,
    percent: 60,
  });
});

it("on time: only days a habit was tracked, and also after the end of the day was moved", () => {
  const sleep = make("sleep", { time: { kind: "at", time: "00:30" } });
  const get = (id: string, date: ISODate): Entry => ({
    habitId: id,
    date,
    count: 1,
    skipped: false,
    doneAt: [new Date(`${date}T00:32:00`).toISOString()],
    updatedAt: NOW,
  });
  for (const dayStartHour of [0, 3]) {
    const rules = { ...DEFAULT_SETTINGS, dayStartHour };
    expect(onTime([sleep], LAST, get, rules).percent).toBe(100);
    const late = { ...sleep, startDate: LAST[5] ?? "" };
    expect(onTime([late], LAST, get, rules).timed).toBe(2);
  }
});

describe("the filter", () => {
  const sections = [
    { ...newSection({ pageId: "p", name: "A", emoji: "", order: 0 }, NOW), id: "s" },
    { ...newSection({ pageId: "p", name: "B", emoji: "", order: 1 }, NOW), id: "s2" },
  ];

  it("takes pages, sections and habits together", () => {
    expect(inScope(ALL, [])).toHaveLength(3);
    expect(inScope(ALL, ["p.q", "s.gone"]).map((h) => h.id)).toEqual(["pills"]);
    expect(inScope(ALL, ["s.t"]).map((h) => h.id)).toEqual(["pills"]);
  });

  it("a page is all its sections, both ways", () => {
    expect(togglePick([], "p.p", sections)).toEqual(["p.p"]);
    expect(togglePick(["p.p"], "s.s", sections)).toEqual(["s.s2"]);
    expect(togglePick(["s.s2"], "s.s", sections)).toEqual(["p.p"]);
    expect(togglePick(["s.s2"], "p.p", sections)).toEqual(["p.p"]);
    expect(togglePick(["p.p"], "p.p", sections)).toEqual([]);
  });
});

it("a change is relative to what it was", () => {
  expect(change(80, 71)).toEqual({ way: "up", by: 9, relative: 12.7 });
  expect(change(10, 0)).toEqual({ way: "up", by: 10, relative: null });
  expect(change(0, 0)).toMatchObject({ way: "same" });
  expect(change(null, 50)).toMatchObject({ way: "none" });
});

it("a skipped day has no share of a weekly goal, the others carry it", () => {
  const habit = make("read", { goal: { period: "week", target: 3 } });
  const skipped = (id: string, date: ISODate): Entry | undefined =>
    date === "2026-12-01"
      ? { habitId: id, date, count: 0, skipped: true, doneAt: [], updatedAt: NOW }
      : undefined;
  const plan = planSeries([habit], LAST, TODAY, skipped).map((p) => p.plan);
  expect(plan).toEqual([0.5, 0, 0.5, 0.5, 0.5, 0.5, 0.5]);
});

it("the plan follows points that change in the middle of a week", () => {
  const base = make("read", { goal: { period: "week", target: 7 } });
  const first = base.plan[0];
  if (!first) throw new Error("no plan");
  // 1 point until Tuesday, 5 from Wednesday 2 December: 2 × 1 + 5 × 5.
  const habit = { ...base, plan: [first, { ...first, from: "2026-12-02", points: 5 }] };
  const plan = (dates: readonly ISODate[]) =>
    planSeries([habit], dates, TODAY, get).map((p) => p.plan);
  expect(plan(LAST)).toEqual([1, 1, 5, 5, 5, 5, 5]);
  expect(plan(LAST.slice(2))).toEqual([5, 5, 5, 5, 5]);
});

it("days a former weekly goal could do without are no misses of a daily one", () => {
  const base = make("gym");
  const first = base.plan[0];
  if (!first) throw new Error("no plan");
  // Three a week, always met (see MARKS for the week before), then every day.
  const plan = [
    { ...first, goal: { period: "week" as const, target: 2 } },
    { ...first, from: THIS[0] ?? "" },
  ];
  expect(goalHits({ ...base, plan }, [...LAST, ...past(THIS)], TODAY, get)).toEqual({
    // Monday and Wednesday, then Monday done and Tuesday missed; today can still be done.
    met: 3,
    total: 4,
    unit: "day",
  });
});
