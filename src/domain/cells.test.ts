import { expect, it } from "vitest";
import { cellState } from "./cells";
import { newHabit } from "./factory";
import type { Entry } from "./types";

const NOW = "2026-12-01T08:00:00.000Z";
const TODAY = "2026-12-09"; // a Wednesday
const place = { pageId: "p", sectionId: "s", order: 0, startDate: "2026-12-01" };
const habit = newHabit({ ...place, name: "Gym", emoji: "", color: "red" }, NOW, {
  days: [0, 2, 4],
  doses: 2,
});
const entry = (count: number, skipped = false): Entry => ({
  habitId: habit.id,
  date: "",
  count,
  skipped,
  doneAt: [],
  updatedAt: NOW,
});

it.each([
  ["2026-11-30", undefined, "none"],
  ["2026-12-07", undefined, "open"],
  ["2026-12-07", entry(1), "part"],
  ["2026-12-07", entry(2), "done"],
  ["2026-12-07", entry(0, true), "skipped"],
  ["2026-12-08", undefined, "rest"],
  ["2026-12-08", entry(1), "extra"],
  ["2026-12-11", undefined, "future"],
  ["2026-12-11", entry(0, true), "skipped"],
  ["2026-12-12", undefined, "rest"],
])("%s with %o is %s", (date, e, state) => {
  expect(cellState(habit, date, TODAY, (_, d) => (d === date ? e : undefined))).toBe(state);
});
