import { onTime, perfectDays } from "../domain/analysis";
import { earlier, later } from "../domain/dates";
import { datesIn, type RangeKey, resolveRange } from "../domain/ranges";
import type { Habit, ISODate } from "../domain/types";
import { getEntry, settings, today } from "./app";
import { score, sharesOf } from "./scores";

/** The figures of Stats and Compare for some habits over some days. */
export const figures = (list: Habit[], dates: readonly ISODate[]) => ({
  score: score(list, dates),
  perfect: perfectDays(list.map(sharesOf), dates),
  onTime: onTime(list, dates, getEntry, settings.value),
});

/** The days of a range that have been, from the first day anything was tracked. */
export function pastDays(key: RangeKey, list: readonly Habit[]): ISODate[] {
  const range = resolveRange(key, today.value);
  const first = list.map((h) => h.startDate).sort()[0];
  if (!range || !first) return [];
  return datesIn({
    from: later(range.from, first),
    to: earlier(range.to, today.value),
  });
}

/** The days on both sides of a comparison that have been, and what to call the sides. */
export function sidesOf(a: RangeKey, b: RangeKey, sameDays: boolean) {
  const now = today.value;
  const [x, y] = [resolveRange(a, now), resolveRange(b, now)];
  if (!x || !y) return null;
  const past = (r: typeof x) => datesIn(r).filter((d) => d <= now);
  let [mine, theirs] = [past(x), past(y)];
  // While one side is still running, its first days can be set against the other's.
  const running = [x, y].some((r) => r.to > now && r.from <= now);
  const cut = running && sameDays;
  if (cut) {
    const n = Math.min(mine.length, theirs.length);
    [mine, theirs] = [mine.slice(0, n), theirs.slice(0, n)];
  }
  const names: [string, string] = [x.name, x.name === y.name ? `${y.name} (again)` : y.name];
  return { mine, theirs, names, dates: [x.dates, y.dates] as const, running, cut };
}
