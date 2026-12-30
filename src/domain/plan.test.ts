import { describe, expect, it } from "vitest";
import { defaultPlan, newHabit } from "./factory";
import {
  archiveHabit,
  daysLabel,
  dayValue,
  editPlan,
  isActiveOn,
  isPlannedOn,
  planDiff,
  planOn,
  restoreHabit,
  tidyTerms,
} from "./plan";
import type { Entry, Habit } from "./types";

const NOW = "2026-12-01T08:00:00.000Z";

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    ...newHabit(
      {
        pageId: "p",
        sectionId: "s",
        name: "Gym",
        emoji: "🏋️",
        color: "purple",
        order: 0,
        startDate: "2026-12-01",
      },
      NOW,
    ),
    ...overrides,
  };
}

const entry = (count: number, skipped = false): Entry => ({
  habitId: "h",
  date: "2026-12-07",
  count,
  skipped,
  doneAt: [],
  updatedAt: NOW,
});

describe("plan versions", () => {
  it("uses the version in force on each date, so edits keep history", () => {
    const h = habit({
      plan: [
        { ...defaultPlan("2026-12-01") },
        { ...defaultPlan("2026-12-07"), days: [0, 2, 4] }, // Mon, Wed, Fri from 7 Dec
      ],
    });
    expect(planOn(h, "2026-12-05").days).toHaveLength(7);
    expect(planOn(h, "2026-12-07").days).toEqual([0, 2, 4]);
    expect(isPlannedOn(h, "2026-12-01")).toBe(true); // a Tuesday, old plan
    expect(isPlannedOn(h, "2026-12-08")).toBe(false); // a Tuesday, new plan
    expect(isPlannedOn(h, "2026-12-09")).toBe(true); // Wednesday
  });

  it("is active from the start date until the day it is archived", () => {
    const h = habit({ archivedAt: "2026-12-10" });
    expect(isActiveOn(h, "2026-11-30")).toBe(false);
    expect(isActiveOn(h, "2026-12-01")).toBe(true);
    expect(isActiveOn(h, "2026-12-09")).toBe(true);
    expect(isActiveOn(h, "2026-12-10")).toBe(false);
  });
});

describe("dayValue", () => {
  const once = defaultPlan("2026-12-01");
  const twice = { ...once, doses: 2 };
  it("is 0 without an entry, 1 when done, a fraction for doses, null when skipped", () => {
    expect(dayValue(undefined, once)).toBe(0);
    expect(dayValue(entry(1), once)).toBe(1);
    expect(dayValue(entry(1), twice)).toBe(0.5);
    expect(dayValue(entry(3), twice)).toBe(1);
    expect(dayValue(entry(0, true), once)).toBeNull();
  });
});

describe("editing a plan", () => {
  const MWF = [0, 2, 4] as const;

  it("applies from today and leaves every earlier day as it was", () => {
    const h = habit();
    const plan = editPlan(h.plan, { days: [...MWF] }, "today", "2026-12-09");
    const edited = { ...h, plan };
    expect(isPlannedOn(edited, "2026-12-08")).toBe(true); // a Tuesday, before the edit
    expect(isPlannedOn(edited, "2026-12-15")).toBe(false); // a Tuesday, after it
    expect(isPlannedOn(edited, "2026-12-09")).toBe(true); // a Wednesday, from today
  });

  it("changes the past too when asked", () => {
    const h = habit();
    const plan = editPlan(h.plan, { days: [...MWF] }, "past", "2026-12-09");
    expect(plan).toHaveLength(1);
    expect(isPlannedOn({ ...h, plan }, "2026-12-08")).toBe(false);
  });

  it("keeps one version per day however often it is edited", () => {
    let plan = habit().plan;
    plan = editPlan(plan, { days: [0] }, "today", "2026-12-09");
    plan = editPlan(plan, { days: [1] }, "today", "2026-12-09");
    expect(plan.map((v) => [v.from, v.days])).toEqual([
      ["2026-12-01", [0, 1, 2, 3, 4, 5, 6]],
      ["2026-12-09", [1]],
    ]);
    // Undoing the edit by hand leaves no trace.
    plan = editPlan(plan, { days: [0, 1, 2, 3, 4, 5, 6] }, "today", "2026-12-09");
    expect(plan).toHaveLength(1);
  });

  it("changes only what was edited, so the past keeps the rest", () => {
    const start = editPlan(habit().plan, { days: [0, 1, 2, 3, 4] }, "past", "2026-12-09");
    const plan = editPlan(start, { days: [5] }, "today", "2026-12-09");
    const current = plan[1] as (typeof plan)[0];
    const { from: _, ...same } = structuredClone(current);
    expect(planDiff(current, same)).toEqual({});
    const patch = planDiff(current, { ...same, doseTimes: undefined, points: 3 });
    expect(patch).toEqual({ points: 3 });
    const past = editPlan(plan, patch, "past", "2026-12-09");
    expect(past.map((v) => [v.days.length, v.points])).toEqual([
      [5, 3],
      [1, 3],
    ]);
  });

  it("sorts the times of the doses and keeps the goal within the planned days", () => {
    const goal = { period: "month", target: 20 } as const;
    expect(tidyTerms({ doseTimes: ["21:00", "08:00"], goal, days: [5, 6] })).toEqual({
      doseTimes: ["08:00", "21:00"],
      goal: { period: "month", target: 10 },
      days: [5, 6],
    });
  });
});

describe("archive and restore", () => {
  it("hides the habit from today on and keeps its past", () => {
    const h = archiveHabit(habit(), "2026-12-09");
    expect(isPlannedOn(h, "2026-12-08")).toBe(true);
    expect(isPlannedOn(h, "2026-12-09")).toBe(false);
  });

  it("archiving again does not move the day it was archived", () => {
    const h = archiveHabit(archiveHabit(habit(), "2026-12-09"), "2026-12-20");
    expect(h.archivedAt).toBe("2026-12-09");
  });

  it("never counts the archived days as missed after a restore", () => {
    const h = restoreHabit(archiveHabit(habit(), "2026-12-09"), "2026-12-20");
    expect(isPlannedOn(h, "2026-12-08")).toBe(true);
    expect(isPlannedOn(h, "2026-12-09")).toBe(false);
    expect(isPlannedOn(h, "2026-12-19")).toBe(false);
    expect(isPlannedOn(h, "2026-12-20")).toBe(true);
    // Changing the past later still leaves the archived days empty.
    const later = { ...h, plan: editPlan(h.plan, { days: [5, 6] }, "past", "2026-12-21") };
    expect(isPlannedOn(later, "2026-12-13")).toBe(false); // a Sunday, archived
    expect(isPlannedOn(later, "2026-12-06")).toBe(true); // a Sunday, before
  });

  it("comes back as it was edited in the archive", () => {
    const archived = archiveHabit(habit(), "2026-12-09");
    const edited = {
      ...archived,
      plan: editPlan(archived.plan, { doses: 3 }, "today", "2026-12-11"),
    };
    const back = restoreHabit(edited, "2026-12-12");
    expect(planOn(back, "2026-12-12").doses).toBe(3);
    expect(planOn(back, "2026-12-08").doses).toBe(1);
    expect(isPlannedOn(back, "2026-12-11")).toBe(false);
  });

  it("leaves no trace when restored the same day", () => {
    const h = habit();
    expect(restoreHabit(archiveHabit(h, "2026-12-09"), "2026-12-09")).toEqual(h);
  });
});

describe("weekday words", () => {
  it("names the presets and lists other days", () => {
    expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe("Every day");
    expect(daysLabel([4, 0, 2])).toBe("Mon-Wed-Fri");
    expect(daysLabel([3, 0])).toBe("Mon, Thu");
  });
});
