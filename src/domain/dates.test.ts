import { afterEach, describe, expect, it } from "vitest";
import {
  addDays,
  formatLong,
  isISODate,
  isPeriodKey,
  minutesNow,
  parseISODate,
  periodDates,
  periodLabel,
  periodOf,
  periodStart,
  relativePeriod,
  setWeekStart,
  shiftPeriod,
  todayISO,
  toISODate,
  weekday,
  weekOrder,
} from "./dates";

describe("dates", () => {
  it("formats the local calendar date", () => {
    expect(toISODate(new Date(2026, 11, 7, 23, 59))).toBe("2026-12-07");
    expect(toISODate(new Date(2026, 0, 1, 0, 0))).toBe("2026-01-01");
  });

  it("reads the local day of a UTC instant, not the UTC date prefix", () => {
    const instant = new Date("2026-12-30T04:00:00.000Z");
    expect(toISODate(instant)).toBe(
      `${instant.getFullYear()}-${String(instant.getMonth() + 1).padStart(2, "0")}-${String(instant.getDate()).padStart(2, "0")}`,
    );
  });

  it("adds days across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-07", -7)).toBe("2026-11-30");
  });

  it("is not shifted by DST changes", () => {
    // EU and US DST changes in 2026 fall on 29 Mar, 25 Oct, 8 Mar and 1 Nov.
    for (const d of ["2026-03-29", "2026-10-25", "2026-03-08", "2026-11-01"]) {
      expect(addDays(addDays(d, 1), -1)).toBe(d);
      expect(toISODate(parseISODate(d))).toBe(d);
    }
  });

  it("numbers weekdays from Monday = 0", () => {
    expect(weekday("2026-12-07")).toBe(0); // Monday
    expect(weekday("2026-12-13")).toBe(6); // Sunday
  });

  it("validates dates strictly", () => {
    expect(isISODate("2026-12-07")).toBe(true);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("7/12/2026")).toBe(false);
    // Typing mistakes in the year.
    expect(["0202-12-02", "0026-12-02", "1202-12-02"].some(isISODate)).toBe(false);
    expect(isISODate("2206-12-02")).toBe(false);
  });

  it("formats days", () => {
    expect(formatLong("2026-12-07")).toBe("Mon, 7 Dec 2026");
  });
});

describe("weeks and months", () => {
  it("numbers weeks the ISO way at the turn of the year", () => {
    expect(periodOf("week", "2026-12-07")).toBe("2026-W50");
    expect(periodOf("week", "2027-01-01")).toBe("2026-W53");
    expect(periodOf("week", "2024-12-30")).toBe("2025-W01");
    expect(periodDates("week", "2026-W53")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("gives every date back to the period it came from", () => {
    for (let d = "2023-12-25"; d < "2029-01-10"; d = addDays(d, 1)) {
      for (const scope of ["day", "week", "month"] as const) {
        const key = periodOf(scope, d);
        expect(isPeriodKey(scope, key)).toBe(true);
        if (weekday(d) === 0) expect(periodDates(scope, key)).toContain(d);
      }
    }
    expect(periodDates("month", "2028-02")).toHaveLength(29);
  });

  it("steps over year ends", () => {
    expect(shiftPeriod("week", "2026-W53", 1)).toBe("2027-W01");
    expect(shiftPeriod("month", "2026-12", 1)).toBe("2027-01");
    expect(shiftPeriod("month", "2026-01", -1)).toBe("2025-12");
    expect(shiftPeriod("day", "2026-12-31", 1)).toBe("2027-01-01");
  });

  it("refuses keys that are not real", () => {
    expect(isPeriodKey("week", "2025-W53")).toBe(false);
    expect(isPeriodKey("week", "2026-W00")).toBe(false);
    expect(isPeriodKey("month", "2026-13")).toBe(false);
  });

  it("names them", () => {
    expect(periodLabel("week", "2026-W50")).toBe("7 – 13 Dec 2026");
    expect(periodLabel("week", "2026-W53")).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(periodLabel("month", "2026-12")).toBe("December 2026");
    expect(relativePeriod("day", "2026-12-06", "2026-12-07")).toBe("Yesterday");
    expect(relativePeriod("week", "2026-W50", "2026-12-07")).toBe("This week");
    expect(relativePeriod("month", "2027-01", "2026-12-07")).toBe("Next month");
    expect(relativePeriod("day", "2026-12-01", "2026-12-07")).toBeNull();
  });
});

describe("weeks that start on another day", () => {
  afterEach(() => setWeekStart("mon"));

  it("on Sunday: the same number, one day earlier", () => {
    setWeekStart("sun");
    expect(periodDates("week", "2026-W50")[0]).toBe("2026-12-06");
    expect(periodDates("week", "2026-W50").at(-1)).toBe("2026-12-12");
    expect(periodOf("week", "2026-12-06")).toBe("2026-W50");
    expect(periodOf("week", "2026-12-13")).toBe("2026-W51");
    expect(weekOrder()).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });

  it("on Saturday", () => {
    setWeekStart("sat");
    expect(periodStart("week", "2026-W50")).toBe("2026-12-05");
    expect(weekOrder()[0]).toBe(5);
  });

  it("every day of three years is in exactly the week that lists it", () => {
    for (const start of ["mon", "sun", "sat"] as const) {
      setWeekStart(start);
      for (let d = "2025-01-01"; d < "2028-01-01"; d = addDays(d, 1))
        expect(periodDates("week", periodOf("week", d))).toContain(d);
    }
  });
});

describe("a day that ends at 3 in the night", () => {
  it("keeps the evening's date and counts minutes on from its midnight", () => {
    const night = new Date(2026, 11, 10, 1, 30);
    expect(todayISO(night, 3)).toBe("2026-12-09");
    expect(minutesNow(night, 3)).toBe(25 * 60 + 30);
    const morning = new Date(2026, 11, 10, 3, 0);
    expect(todayISO(morning, 3)).toBe("2026-12-10");
    expect(minutesNow(morning, 3)).toBe(180);
  });
});
