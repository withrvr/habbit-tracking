import { describe, expect, it } from "vitest";
import { defaultPlan, newHabit } from "./factory";
import { dayValue, isActiveOn, isPlannedOn, planOn } from "./plan";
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
