import { type Score, type Share, type ShareOn, scoreOf, shareOf } from "../domain/stats";
import { overallStreak, type Streak, streakOf } from "../domain/streaks";
import type { Entry, Habit, ISODate, Settings } from "../domain/types";
import { getEntry, habits, settings, ticksBy, today } from "./app";

/**
 * Scores and streaks of what is stored, remembered per habit until that habit or its ticks
 * change. A tick then costs one habit's history, not everyone's: years of data stay fast.
 */

interface Known {
  ticks: ReadonlyMap<ISODate, Entry> | undefined;
  /** Weekly goals depend on it. */
  weekStart: Settings["weekStart"];
  shares: Map<ISODate, Share>;
  /** By last day and today: what is open today is missed tomorrow. */
  streaks: Map<string, Streak>;
}

// A changed habit is a new object, and so are its changed ticks: nothing here can go stale.
const known = new WeakMap<Habit, Known>();

function knownOf(habit: Habit): Known {
  const ticks = ticksBy.value.get(habit.id);
  const { weekStart } = settings.value;
  let k = known.get(habit);
  if (k?.ticks !== ticks || k?.weekStart !== weekStart) {
    k = { ticks, weekStart, shares: new Map(), streaks: new Map() };
    known.set(habit, k);
  }
  return k;
}

function remember<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  const old = map.get(key);
  if (old !== undefined) return old;
  const value = make();
  map.set(key, value);
  return value;
}

/** What a habit adds on each day. */
export const sharesOf = (habit: Habit): ShareOn => {
  const { shares } = knownOf(habit);
  return (date) => remember(shares, date, () => shareOf(habit, date, getEntry));
};

export const score = (list: Habit[], dates: readonly ISODate[]): Score =>
  scoreOf(list.map(sharesOf), dates);

export const streak = (habit: Habit, upTo: ISODate): Streak =>
  remember(knownOf(habit).streaks, `${upTo} ${today.value}`, () =>
    streakOf(habit, upTo, today.value, getEntry),
  );

/** Good days in a row, up to `upTo`, for every habit or for some. */
export function goodDays(upTo: ISODate, list = habits.value): number {
  const first = [upTo, ...list.map((h) => h.startDate)].sort()[0] ?? upTo;
  return overallStreak(list.map(sharesOf), first, upTo, today.value, settings.value.streakPercent);
}

/** The score of one day, over every page. */
export const dayPercent = (date: ISODate) => score(habits.value, [date]).percent;
