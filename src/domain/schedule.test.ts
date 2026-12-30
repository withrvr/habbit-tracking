import { describe, expect, it } from "vitest";
import { change } from "./analysis";
import { eveningWords, morningWords } from "./digest";
import { newHabit, newPage, reminderFor } from "./factory";
import type { PlanPatch } from "./plan";
import {
  isQuiet,
  isWanted,
  leftOn,
  moment,
  type NoticeRules,
  noticeId,
  noticesBetween,
  noticesOn,
} from "./schedule";
import { toTime } from "./times";
import { DEFAULT_SETTINGS, type Entry, type Habit, type Reminder } from "./types";

const NOW = "2026-12-01T00:00:00.000Z";
const WED = "2026-12-09";
const page = { ...newPage({ name: "Daily", emoji: "", color: "green", order: 0 }, NOW), id: "p" };

function habit(name: string, plan: PlanPatch, reminder: Partial<Reminder> = {}): Habit {
  const place = { pageId: "p", sectionId: "s", emoji: "", color: "green", order: 0 };
  return {
    ...newHabit({ ...place, name, startDate: "2026-12-01" }, NOW, plan),
    id: name,
    reminder: { enabled: true, at: "start", nagAtEnd: false, ...reminder },
  };
}
const at = (time: string) => ({ time: { kind: "at" as const, time } });
const entry = (habitId: string, count: number, skipped = false, date = WED): Entry => ({
  habitId,
  date,
  count,
  skipped,
  doneAt: [],
  updatedAt: NOW,
});
const lookup =
  (...list: Entry[]) =>
  (id: string, date: string) =>
    list.find((e) => e.habitId === id && e.date === date);

const listed = (habits: Habit[], rules: Partial<NoticeRules> = {}, date = WED, pages = [page]) =>
  noticesOn(date, { habits, pages, settings: { ...DEFAULT_SETTINGS, ...rules } }).map((n) =>
    [toTime(n.at), n.kind, n.habitId, n.dose].filter((x) => x !== undefined).join(" "),
  );

describe("the notices of a day", () => {
  it("come at the time, the start of a range or part, and at each dose", () => {
    const window = { time: { kind: "window" as const, start: "18:00", end: "20:00" } };
    expect(
      listed([
        habit("gym", window, { nagAtEnd: true }),
        habit("wake", at("06:00")),
        habit("fruit", { time: { kind: "part", partId: "morning" } }),
        habit("pill", { doses: 2, doseTimes: ["08:00", "20:30"] }),
      ]),
    ).toEqual([
      "05:00 habit fruit",
      "06:00 habit wake",
      "08:00 habit pill 0",
      "18:00 habit gym",
      "19:45 nag gym",
      "20:30 habit pill 1",
    ]);
  });

  it("use another time when asked, and 09:00 for a habit without any", () => {
    expect(
      listed([
        habit("wake", at("06:00"), { at: "custom", customTime: "05:45" }),
        habit("read", {}, { at: "custom", customTime: "21:00" }),
        habit("walk", {}),
      ]),
    ).toEqual(["05:45 habit wake", "09:00 habit walk", "21:00 habit read"]);
  });

  it("leave out what is off: the habit, its weekday, its page, the kind, quiet hours", () => {
    const wake = habit("wake", at("06:00"));
    const rules = { morningBrief: true, eveningReport: true };
    expect(listed([wake], rules)).toEqual(["06:00 morning", "06:00 habit wake", "22:00 evening"]);
    expect(listed([habit("wake", at("06:00"), { enabled: false })])).toEqual([]);
    expect(listed([habit("wake", { ...at("06:00"), days: [0] })])).toEqual([]);
    expect(listed([wake], rules, WED, [{ ...page, muted: true }])).toEqual([
      "06:00 morning",
      "22:00 evening",
    ]);
    expect(listed([wake], {}, WED, [{ ...page, archivedAt: WED }])).toEqual([]);
    expect(listed([wake], { ...rules, habitReminders: false })).toHaveLength(2);
    expect(listed([wake], { ...rules, quietHours: true, quietTo: "06:01" })).toEqual([
      "22:00 evening",
    ]);
  });

  it("give no last call for a range shorter than its warning", () => {
    const short = { time: { kind: "window" as const, start: "18:00", end: "18:10" } };
    expect(listed([habit("tea", short, { nagAtEnd: true })])).toEqual(["18:00 habit tea"]);
  });
});

it("quiet hours can go past midnight, and end on the minute", () => {
  const rules = { ...DEFAULT_SETTINGS, quietHours: true, quietFrom: "23:00", quietTo: "05:30" };
  expect([22 * 60 + 59, 23 * 60, 24 * 60, 5 * 60 + 29, 5 * 60 + 30].map((m) => isQuiet(m, rules)))
    // 24:00 is a night that still belongs to the day before.
    .toEqual([false, true, true, true, false]);
  const noon = { ...rules, quietFrom: "12:00", quietTo: "13:00" };
  expect([11 * 60, 12 * 60, 13 * 60].map((m) => isQuiet(m, noon))).toEqual([false, true, false]);
});

it("nothing comes twice or gets lost between two looks at the clock", () => {
  const night = { time: { kind: "window" as const, start: "23:00", end: "01:00" } };
  const all = {
    habits: [habit("wake", at("06:00")), habit("late", night, { nagAtEnd: true })],
    pages: [page],
    settings: DEFAULT_SETTINGS,
  };
  const seen: string[] = [];
  let last = moment("2026-12-08", 21 * 60);
  for (const [today, minutes] of [
    ["2026-12-08", 23 * 60 - 1],
    ["2026-12-08", 23 * 60],
    ["2026-12-09", 44],
    ["2026-12-09", 45],
    ["2026-12-09", 46],
    ["2026-12-09", 7 * 60],
  ] as const) {
    const now = moment(today, minutes);
    seen.push(...noticesBetween(last, now, today, all).map(noticeId));
    last = now;
  }
  expect(seen).toEqual(["2026-12-08|habit|late", "2026-12-08|nag|late", "2026-12-09|habit|wake"]);
});

it("a reminder is not wanted once there is nothing left to do", () => {
  const pill = habit("pill", { doses: 2, doseTimes: ["08:00", "20:00"] });
  const first = { kind: "habit", date: WED, at: 480, habitId: "pill", dose: 0 } as const;
  const second = { ...first, at: 1200, dose: 1 };
  const wanted = (n: typeof first | typeof second, ...e: Entry[]) =>
    isWanted(n, pill, lookup(...e));
  expect([wanted(first), wanted(second)]).toEqual([true, true]);
  expect([wanted(first, entry("pill", 1)), wanted(second, entry("pill", 1))]).toEqual([
    false,
    true,
  ]);
  expect(wanted(second, entry("pill", 2))).toBe(false);
  expect(wanted(first, entry("pill", 0, true))).toBe(false);
  expect(isWanted(first, undefined, lookup())).toBe(false);

  const gym = habit("gym", { ...at("18:00"), goal: { period: "week", target: 1 } });
  const n = { kind: "habit", date: WED, at: 1080, habitId: "gym" } as const;
  expect(isWanted(n, gym, lookup())).toBe(true);
  expect(isWanted(n, gym, lookup(entry("gym", 1, false, "2026-12-07")))).toBe(false);
});

it("counts what the day still asks for", () => {
  const list = [
    habit("a", {}),
    habit("b", {}),
    habit("c", {}),
    habit("d", { days: [0] }),
    habit("e", { goal: { period: "week", target: 2 } }),
  ];
  expect(leftOn(list, WED, lookup(entry("a", 1), entry("b", 0, true)))).toBe(1);
});

it("switching on a habit without a time gives it one", () => {
  const off = { enabled: false, at: "start", nagAtEnd: false } as const;
  expect(reminderFor(off, true, true)).toEqual({ ...off, enabled: true });
  expect(reminderFor(off, true, false)).toEqual({
    ...off,
    enabled: true,
    at: "custom",
    customTime: "09:00",
  });
});

describe("the words", () => {
  const score = { done: 15, planned: 21, percent: 71 };
  it("say the plan and yesterday in the morning", () => {
    expect(
      morningWords({
        planned: 18,
        pages: 3,
        first: "Wake 06:00",
        todos: 1,
        yesterday: score,
        change: change(71, 63),
        than: "last Tuesday",
        streaks: ["Gym 12", "Walk 7", "Read 3"],
      }).body,
    ).toBe(
      "Today: 18 habits on 3 pages, first: Wake 06:00. 1 to-do. Yesterday: 15/21 (71%) ▲ 8 pp vs last Tuesday. 🔥 Gym 12, Walk 7 and 1 more",
    );
    expect(
      morningWords({
        planned: 0,
        pages: 0,
        first: null,
        todos: 0,
        yesterday: { done: 0, planned: 0, percent: null },
        change: change(null, 50),
        than: "last Tuesday",
        streaks: [],
      }).body,
    ).toBe("Today: nothing planned.");
  });

  it("say what is done, open and at risk in the evening", () => {
    const day = { today: score, change: change(71, 75), than: "last Monday" };
    expect(
      eveningWords({ ...day, open: ["Water", "Read", "Gym", "Walk"], atRisk: ["Gym (12)"] }).body,
    ).toBe(
      "Today: 15/21 (71%) ▼ 4 pp vs last Monday. Open: Water, Read, Gym and 1 more. 🔥 at risk: Gym (12)",
    );
    expect(eveningWords({ ...day, open: [], atRisk: [] }).body).toContain("Everything done.");
  });
});
