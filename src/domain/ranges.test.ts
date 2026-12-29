import { afterEach, describe, expect, it } from "vitest";
import { periodDates, setWeekStart } from "./dates";
import { datesIn, resolveRange, shiftRange } from "./ranges";

const TODAY = "2026-12-09"; // a Wednesday
const span = (key: string) => {
  const r = resolveRange(key, TODAY);
  return r && [r.from, r.to, r.name];
};

describe("ranges", () => {
  afterEach(() => setWeekStart("mon"));

  it("counts from today", () => {
    expect(span("7d")).toEqual(["2026-12-03", "2026-12-09", "Last 7 days"]);
    expect(span("7d-1")).toEqual(["2026-11-26", "2026-12-02", "Previous 7 days"]);
    expect(span("week")).toEqual(["2026-12-07", "2026-12-13", "This week"]);
    expect(span("week-1")).toEqual(["2026-11-30", "2026-12-06", "Last week"]);
    expect(span("month-12")).toEqual(["2025-12-01", "2025-12-31", "December 2025"]);
    expect(span("year-1")).toEqual(["2025-01-01", "2025-12-31", "Last year"]);
  });

  it("reads fixed ones, and names them when they are near", () => {
    expect(span("2026-W50")).toEqual(["2026-12-07", "2026-12-13", "This week"]);
    expect(span("2026-02")).toEqual(["2026-02-01", "2026-02-28", "February 2026"]);
    expect(span("2024")).toEqual(["2024-01-01", "2024-12-31", "2024"]);
    expect(span("2026-12-01..2026-12-05")).toEqual([
      "2026-12-01",
      "2026-12-05",
      "1 Dec 2026 – 5 Dec 2026",
    ]);
  });

  it("follows the first day of the week", () => {
    setWeekStart("sun");
    expect(span("week")?.slice(0, 2)).toEqual(["2026-12-06", "2026-12-12"]);
    expect(periodDates("week", "2026-W50")[0]).toBe("2026-12-06");
  });

  it("refuses nonsense", () => {
    for (const key of ["", "0d", "day", "2026-W60", "2026-13", "week-", "2026-12-05..2026-12-01"])
      expect(resolveRange(key, TODAY)).toBeNull();
  });

  it("refuses what would take ages or has no dates, without failing", () => {
    for (const key of [
      "9999",
      "0002",
      "9999-W52",
      "9999-12",
      "9999d",
      "300d-99",
      "year-999",
      "month-900",
      "2026-01-01..2500-01-01",
      "1900-01-01..2026-01-01",
      "1980-01-01..2026-01-01",
      "2026-01-01..9999-12-30",
    ])
      expect(resolveRange(key, TODAY), key).toBeNull();
    // Ten years are fine.
    expect(resolveRange("3650d", TODAY)).not.toBeNull();
    expect(resolveRange("2016-12-01..2026-12-01", TODAY)).not.toBeNull();
  });

  it("steps by its own length and never past now", () => {
    expect(shiftRange("week", -1)).toBe("week-1");
    expect(shiftRange("week-1", 1)).toBe("week");
    expect(shiftRange("week", 1)).toBe("week");
    expect(shiftRange("30d-1", -1)).toBe("30d-2");
    expect(shiftRange("2026-W53", 1)).toBe("2027-W01");
    expect(shiftRange("2026-01", -1)).toBe("2025-12");
    expect(shiftRange("2026", -1)).toBe("2025");
    expect(shiftRange("2026-12-01..2026-12-05", -1)).toBe("2026-11-26..2026-11-30");
  });

  it("lists every date once", () => {
    expect(datesIn({ from: "2026-02-27", to: "2026-03-02" })).toEqual([
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
      "2026-03-02",
    ]);
  });
});
