import { expect, it } from "vitest";
import { newHabit } from "../domain/factory";
import type { Notice } from "../domain/schedule";
import type { Entry } from "../domain/types";
import { answer } from "./answer";

/** The buttons of a reminder, as the service worker uses them. */

const habit = {
  ...newHabit(
    {
      pageId: "p",
      sectionId: "s",
      name: "Pill",
      emoji: "",
      color: "green",
      order: 0,
      startDate: "2026-12-01",
    },
    "",
    { doses: 2, doseTimes: ["08:00", "23:50"] },
  ),
  id: "pill",
};
const morning: Notice = { kind: "habit", date: "2026-12-09", at: 480, habitId: "pill", dose: 0 };
const at = (text: string) => new Date(text);
const data = (...entries: Entry[]) => ({
  habits: [habit],
  getEntry: (_: string, date: string) => entries.find((e) => e.date === date),
  settings: {},
  meta: {},
});
const taken = (count: number, date = "2026-12-09"): Entry => ({
  habitId: "pill",
  date,
  count,
  skipped: false,
  doneAt: Array.from({ length: count }, () => null),
  updatedAt: "",
});
const written = (...args: Parameters<typeof answer>) => {
  const op = answer(...args)[0];
  return op?.type === "put" ? (op.value as Entry) : op;
};

it("Done ticks one dose, with the time", () => {
  const now = at("2026-12-09T08:05:00");
  expect(written("done", morning, data(), now)).toMatchObject({
    date: "2026-12-09",
    count: 1,
    doneAt: [now.toISOString()],
  });
});

it("Done changes nothing when that dose was ticked in the app meanwhile", () => {
  expect(answer("done", morning, data(taken(1)), at("2026-12-09T08:05:00"))).toEqual([]);
  const second = { ...morning, at: 1430, dose: 1 };
  expect(written("done", second, data(taken(1)), at("2026-12-09T23:55:00"))).toMatchObject({
    count: 2,
  });
});

it("Done at the moment the app ticks adds only a dose that is missing", () => {
  const now = at("2026-12-09T08:05:00");
  const join = (n: Notice, ...seen: Entry[]) => {
    const op = answer("done", n, data(...seen), now)[0];
    return op?.type === "put" && op.store === "entries" ? op.over : undefined;
  };
  expect(join(morning)?.seen).toBeUndefined();
  expect(join(morning)?.join(taken(1))).toEqual(taken(1));
  const second = { ...morning, at: 485, dose: 1 };
  expect(join(second)?.join(taken(1))).toMatchObject({ count: 2 });
  expect(join(second)?.join(taken(2))).toEqual(taken(2));
});

it("Done the next day ticks the day of the reminder, without a time once it is over", () => {
  const second = { ...morning, at: 1430, dose: 1 };
  // Still within the grace of 23:50.
  const night = at("2026-12-10T00:10:00");
  expect(written("done", second, data(taken(1)), night)).toMatchObject({
    date: "2026-12-09",
    doneAt: [null, night.toISOString()],
  });
  expect(written("done", morning, data(), at("2026-12-10T09:00:00"))).toMatchObject({
    date: "2026-12-09",
    doneAt: [null],
  });
});

it("Snooze keeps the reminder for later, once, and other doses too", () => {
  const old = { ...morning, at: 490 };
  const all = { ...data(), settings: { snoozeMinutes: 10 }, meta: { snoozed: [old] } };
  expect(answer("snooze", morning, all, at("2026-12-09T08:20:00"))).toEqual([
    { type: "meta", patch: { snoozed: [{ ...morning, at: 510 }] } },
  ]);
  const second = { ...morning, at: 1200, dose: 1 };
  expect(answer("snooze", second, all, at("2026-12-09T20:00:00"))).toEqual([
    { type: "meta", patch: { snoozed: [old, { ...second, at: 1210 }] } },
  ]);
  // Past midnight it stays a reminder of the day before.
  const late = answer("snooze", morning, data(), at("2026-12-10T00:05:00"));
  expect(late).toEqual([{ type: "meta", patch: { snoozed: [{ ...morning, at: 1440 + 5 + 15 }] } }]);
});
