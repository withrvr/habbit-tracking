import { describe, expect, it } from "vitest";
import { defaultPlan } from "./factory";
import { clockText, timeLabel, timing, toMinutes } from "./times";
import { DEFAULT_SETTINGS, type Entry, type PlanVersion } from "./types";

const plan = (patch: Partial<PlanVersion>): PlanVersion => ({
  ...defaultPlan("2026-12-01"),
  ...patch,
});
const taken = (count: number, skipped = false): Entry => ({
  habitId: "h",
  date: "2026-12-09",
  count,
  skipped,
  doneAt: [],
  updatedAt: "",
});
const at = (p: PlanVersion, time: string, entry?: Entry, daysAgo = 0) =>
  timing(p, entry, daysAgo, toMinutes(time), DEFAULT_SETTINGS);

describe("timing", () => {
  it("a range is due inside it and overdue after it", () => {
    const gym = plan({ time: { kind: "window", start: "18:00", end: "20:00" } });
    expect(at(gym, "17:59")).toBe("later");
    expect(at(gym, "18:30")).toBe("due");
    expect(at(gym, "20:00")).toBe("due");
    expect(at(gym, "20:01")).toBe("overdue");
    expect(at(gym, "20:01", taken(1))).toBe("none");
    expect(at(gym, "20:01", taken(0, true))).toBe("none");
  });

  it("a time is due half an hour around it", () => {
    const wake = plan({ time: { kind: "at", time: "06:00" } });
    expect(at(wake, "05:29")).toBe("later");
    expect(at(wake, "05:30")).toBe("due");
    expect(at(wake, "06:30")).toBe("due");
    expect(at(wake, "06:31")).toBe("overdue");
  });

  it("a dose after midnight is the last one of a day that ends later", () => {
    const rules = { ...DEFAULT_SETTINGS, dayStartHour: 3 };
    const pills = plan({ doses: 3, doseTimes: ["00:30", "08:00", "16:00"] });
    const now = (minutes: number, count: number) => timing(pills, taken(count), 0, minutes, rules);
    expect(now(8 * 60, 0)).toBe("due");
    expect(now(16 * 60, 1)).toBe("due");
    expect(now(24 * 60 + 30, 2)).toBe("due");
    expect(timeLabel(pills, rules)).toBe("08:00, 16:00, 00:30");
    // When the day ends at midnight it is the first one.
    expect(at(pills, "00:30", taken(0))).toBe("due");
  });

  it("each dose has its own time", () => {
    const metformin = plan({ doses: 2, doseTimes: ["08:00", "20:00"] });
    expect(at(metformin, "08:10")).toBe("due");
    expect(at(metformin, "12:00")).toBe("overdue");
    expect(at(metformin, "12:00", taken(1))).toBe("later");
    expect(at(metformin, "20:00", taken(1))).toBe("due");
    expect(at(metformin, "21:00", taken(2))).toBe("none");
  });

  it("a range past midnight belongs to the day it starts on", () => {
    const late = plan({ time: { kind: "window", start: "22:00", end: "01:00" } });
    expect(at(late, "23:30")).toBe("due");
    expect(at(late, "00:30", undefined, 1)).toBe("due"); // still yesterday's
    expect(at(late, "00:30")).toBe("later"); // today's
    expect(at(late, "01:01", undefined, 1)).toBe("none");
  });

  it("follows the part of the day, also one that ends at midnight", () => {
    const night = plan({ time: { kind: "part", partId: "night" } });
    expect(at(night, "20:59")).toBe("later");
    expect(at(night, "23:59")).toBe("due");
    expect(at(plan({ time: { kind: "part", partId: "gone" } }), "23:59")).toBe("none");
  });

  it("anytime is never due, and past or future days are never overdue", () => {
    expect(at(plan({}), "23:00")).toBe("none");
    const wake = plan({ time: { kind: "at", time: "06:00" } });
    expect(at(wake, "12:00", undefined, 1)).toBe("none");
    expect(at(wake, "12:00", undefined, -1)).toBe("none");
  });
});

it("a time in the small hours belongs to the evening before when the day ends late", () => {
  const rules = { ...DEFAULT_SETTINGS, dayStartHour: 3 };
  const sleep = plan({ time: { kind: "at", time: "01:00" } });
  expect(timing(sleep, undefined, 0, toMinutes("12:00"), rules)).toBe("later");
  expect(timing(sleep, undefined, 0, 25 * 60, rules)).toBe("due");
});

it("writes a 12-hour clock", () => {
  expect(["00:05", "11:59", "12:00", "18:30"].map((t) => clockText(t, "12"))).toEqual([
    "12:05 am",
    "11:59 am",
    "12:00 pm",
    "6:30 pm",
  ]);
});

it("labels every kind of time", () => {
  const label = (p: Partial<PlanVersion>) => timeLabel(plan(p), DEFAULT_SETTINGS);
  expect(label({})).toBe("");
  expect(label({ time: { kind: "at", time: "06:00" } })).toBe("06:00");
  expect(label({ time: { kind: "window", start: "18:00", end: "20:00" } })).toBe("18:00–20:00");
  expect(label({ time: { kind: "part", partId: "morning" } })).toBe("☀️ Morning");
  expect(label({ doses: 2, doseTimes: ["08:00", "20:00"] })).toBe("08:00, 20:00");
});
