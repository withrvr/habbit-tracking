import { describe, expect, it } from "vitest";
import {
  addDays,
  formatLong,
  isISODate,
  parseISODate,
  relativeDay,
  toISODate,
  weekday,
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
  });

  it("formats and names days", () => {
    expect(formatLong("2026-12-07")).toBe("Mon, 7 Dec 2026");
    expect(relativeDay("2026-12-07", "2026-12-07")).toBe("Today");
    expect(relativeDay("2026-12-06", "2026-12-07")).toBe("Yesterday");
    expect(relativeDay("2026-12-08", "2026-12-07")).toBe("Tomorrow");
    expect(relativeDay("2026-12-01", "2026-12-07")).toBeNull();
  });
});
