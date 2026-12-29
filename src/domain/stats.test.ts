import { describe, expect, it } from "vitest";
import { defaultPlan, newHabit } from "./factory";
import type { GetEntry } from "./goals";
import { scoreOf, shareOf } from "./stats";
import { type Entry, entryKey, type Habit, type ISODate } from "./types";

const dayScore = (habits: Habit[], date: ISODate, get: GetEntry) => rangeScore(habits, [date], get);
const rangeScore = (habits: Habit[], dates: readonly ISODate[], get: GetEntry) =>
  scoreOf(
    habits.map((h) => (d: ISODate) => shareOf(h, d, get)),
    dates,
  );

const NOW = "2026-12-01T08:00:00.000Z";
const D = "2026-12-07";

const make = (name: string, overrides: Partial<Habit> = {}): Habit => ({
  ...newHabit(
    {
      pageId: "p",
      sectionId: "s",
      name,
      emoji: "",
      color: "green",
      order: 0,
      startDate: "2026-12-01",
    },
    NOW,
  ),
  ...overrides,
});

function lookup(entries: Entry[]) {
  const map = new Map(entries.map((e) => [entryKey(e.habitId, e.date), e]));
  return (habitId: string, date: string) => map.get(entryKey(habitId, date));
}

const e = (habitId: string, count: number, skipped = false): Entry => ({
  habitId,
  date: D,
  count,
  skipped,
  doneAt: [],
  updatedAt: NOW,
});

describe("dayScore", () => {
  it("returns null percent when nothing is planned", () => {
    expect(dayScore([], D, lookup([])).percent).toBeNull();
  });

  it("is 100% only when everything is done, however little is missing", () => {
    const list = Array.from({ length: 291 }, (_, i) => make(`h${i}`, { id: `h${i}` }));
    const get = lookup(list.slice(1).map((h) => e(h.id, 1)));
    expect(dayScore(list, D, get)).toMatchObject({ done: 290, planned: 291, percent: 99 });
  });

  it("counts done habits, doses, points and leaves out skipped and unplanned ones", () => {
    const a = make("A");
    const b = make("B", { plan: [{ ...defaultPlan("2026-12-01"), doses: 2 }] });
    const c = make("C", { plan: [{ ...defaultPlan("2026-12-01"), points: 2 }] });
    const skipped = make("Skipped");
    const later = make("Not started", { startDate: "2026-12-08" });
    const tueOnly = make("Tuesdays", { plan: [{ ...defaultPlan("2026-12-01"), days: [1] }] });
    const score = dayScore(
      [a, b, c, skipped, later, tueOnly],
      D,
      lookup([e(a.id, 1), e(b.id, 1), e(skipped.id, 0, true)]),
    );
    expect(score.planned).toBe(3); // A, B, C
    expect(score.done).toBe(1); // only A is fully done
    expect(score.plannedPoints).toBe(4); // 1 + 1 + 2
    expect(score.donePoints).toBe(1.5); // A + half of B
    expect(score.percent).toBe(38);
  });
});
