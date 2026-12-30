import { expect, it } from "vitest";
import { newHabit } from "./factory";
import { fitPaper, paperCell } from "./paper";
import type { Entry } from "./types";

const TODAY = "2026-12-09"; // a Wednesday
const habit = {
  ...newHabit(
    {
      pageId: "p",
      sectionId: "s",
      name: "Pills",
      emoji: "",
      color: "red",
      order: 0,
      startDate: "2026-12-02",
    },
    "2026-12-02T08:00:00.000Z",
    { doses: 2, days: [0, 1, 2, 3, 4] },
  ),
  id: "h",
};
const entry = (date: string, count: number, skipped = false): Entry => ({
  habitId: "h",
  date,
  count,
  skipped,
  doneAt: [],
  updatedAt: "",
});
const entries = new Map(
  [
    entry("2026-12-02", 2),
    entry("2026-12-03", 1),
    entry("2026-12-04", 0, true),
    entry("2026-12-05", 1),
  ].map((e) => [e.date, e]),
);
const data = { today: TODAY, getEntry: (_: string, date: string) => entries.get(date) };

it("prints what was done", () => {
  const at = (date: string) => paperCell(habit, date, data);
  expect(at("2026-12-01")).toEqual({ off: true, mark: "" }); // before it began
  expect(at("2026-12-02")).toEqual({ off: false, mark: "✓" });
  expect(at("2026-12-03")).toEqual({ off: false, mark: "1/2" });
  expect(at("2026-12-04")).toEqual({ off: false, mark: "–" });
  expect(at("2026-12-05")).toEqual({ off: false, mark: "✓" }); // extra on a Saturday
  expect(at("2026-12-06")).toEqual({ off: true, mark: "" });
  expect(at("2026-12-07")).toEqual({ off: false, mark: "" }); // missed
  expect(at("2026-12-10")).toEqual({ off: false, mark: "" }); // still to come
});

it("a blank sheet knows the plan and nothing else", () => {
  const at = (date: string) => paperCell(habit, date, null);
  expect(at("2026-12-02")).toEqual({ off: false, mark: "" });
  expect(at("2026-12-05")).toEqual({ off: true, mark: "" });
});

it("fits a list of ordinary length on one sheet", () => {
  const used = (scope: "month" | "week", rows: number) => {
    const { row, lines } = fitPaper(scope, rows, null);
    return (scope === "month" ? 41 : 17) + row * (rows + 1) + 9 + 7 * lines;
  };
  for (let rows = 1; rows <= 27; rows++) expect(used("month", rows)).toBeLessThanOrEqual(190);
  for (let rows = 1; rows <= 51; rows++) expect(used("week", rows)).toBeLessThanOrEqual(277);
  expect(fitPaper("month", 10, null)).toEqual({ row: 6.4, lines: 5 });
  expect(fitPaper("month", 25, null)).toMatchObject({ lines: 1 });
  // Longer than a sheet: full height again, over more sheets.
  expect(fitPaper("month", 40, null)).toEqual({ row: 6.4, lines: 5 });
  // Notes there are already take their room, and need no lines.
  expect(fitPaper("month", 20, 20)).toEqual({ row: 5.64, lines: 0 });
});
