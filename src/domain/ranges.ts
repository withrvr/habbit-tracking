import {
  addDays,
  daysBetween,
  formatShort,
  isISODate,
  isPeriodKey,
  periodDates,
  periodLabel,
  periodOf,
  shiftPeriod,
} from "./dates";
import type { ISODate } from "./types";

/**
 * A stretch of days as text, for the address of Stats and Compare:
 *
 * - counted from today: "week", "month", "year", "30d", and earlier ones as "week-1", "30d-1";
 * - fixed: "2026-W49", "2026-12", "2026", or "2026-12-01..2026-12-05".
 */
export type RangeKey = string;

export interface DateRange {
  from: ISODate;
  to: ISODate;
  /** "This week", "Last 30 days", or the dates themselves. */
  name: string;
  /** "7 – 13 Dec 2026". */
  dates: string;
}

const RELATIVE = /^(week|month|year|([1-9]\d{0,3})d)(?:-(\d{1,3}))?$/;
const YEAR = /^\d{4}$/;
const CUSTOM = /^(\d{4}-\d\d-\d\d)\.\.(\d{4}-\d\d-\d\d)$/;

type Period = "week" | "month" | "year";

const keyOf = (period: Period, date: ISODate) =>
  period === "year" ? date.slice(0, 4) : periodOf(period, date);
const shiftKey = (period: Period, key: string, by: number) =>
  period === "year" ? String(Number(key) + by).padStart(4, "0") : shiftPeriod(period, key, by);

const periodOfKey = (key: string): Period | null =>
  isPeriodKey("week", key)
    ? "week"
    : isPeriodKey("month", key)
      ? "month"
      : YEAR.test(key)
        ? "year"
        : null;

const NAMES: Record<Period, [string, string]> = {
  week: ["This week", "Last week"],
  month: ["This month", "Last month"],
  year: ["This year", "Last year"],
};

const datesLabel = (from: ISODate, to: ISODate) =>
  from === to ? formatShort(from) : `${formatShort(from)} – ${formatShort(to)}`;

function periodRange(period: Period, key: string): Omit<DateRange, "name"> {
  if (period === "year") return { from: `${key}-01-01`, to: `${key}-12-31`, dates: key };
  const dates = periodDates(period, key);
  return { from: dates[0] ?? key, to: dates.at(-1) ?? key, dates: periodLabel(period, key) };
}

/** No range is longer, or further back: every day of it is looked at. */
const MAX_DAYS = 20 * 366;
const UNIT_DAYS = { week: 7, month: 31, year: 366 };
/** Years that dates can be counted in, checked before anything is worked out. */
const isYear = (key: string) => key >= "1970" && key < "2200";

/** The days a key stands for, or null when it means nothing. */
export function resolveRange(key: RangeKey, today: ISODate): DateRange | null {
  const relative = RELATIVE.exec(key);
  if (relative) {
    const ago = Number(relative[3] ?? 0);
    const unit = Number(relative[2] ?? 0) || UNIT_DAYS[relative[1] as Period];
    if ((ago + 1) * unit > MAX_DAYS) return null;
    if (relative[2]) {
      const days = Number(relative[2]);
      const to = addDays(today, -ago * days);
      const from = addDays(to, 1 - days);
      const dates = datesLabel(from, to);
      const name = ago === 0 ? `Last ${days} days` : ago === 1 ? `Previous ${days} days` : dates;
      return { from, to, name, dates };
    }
    const period = relative[1] as Period;
    const range = periodRange(period, shiftKey(period, keyOf(period, today), -ago));
    return { ...range, name: NAMES[period][ago] ?? range.dates };
  }
  if (!isYear(key)) return null;
  const period = periodOfKey(key);
  if (period) {
    const range = periodRange(period, key);
    const ago = [0, 1].find((n) => shiftKey(period, keyOf(period, today), -n) === key);
    return { ...range, name: ago === undefined ? range.dates : (NAMES[period][ago] ?? "") };
  }
  const custom = CUSTOM.exec(key);
  if (custom) {
    const [, from = "", to = ""] = custom;
    if (!isISODate(from) || !isISODate(to) || from > to || !isYear(to)) return null;
    if (daysBetween(from, to) >= MAX_DAYS) return null;
    const dates = datesLabel(from, to);
    return { from, to, name: dates, dates };
  }
  return null;
}

/** The same kind of stretch, `by` steps later or earlier. */
export function shiftRange(key: RangeKey, by: number): RangeKey {
  const relative = RELATIVE.exec(key);
  if (relative) {
    const ago = Number(relative[3] ?? 0) - by;
    // There is nothing after now.
    return ago > 0 ? `${relative[1]}-${ago}` : (relative[1] ?? key);
  }
  const period = periodOfKey(key);
  if (period) return shiftKey(period, key, by);
  const [from = "", to = ""] = key.split("..");
  const step = (daysBetween(from, to) + 1) * by;
  return `${addDays(from, step)}..${addDays(to, step)}`;
}

/** Every date from `from` to `to`. */
export function datesIn({ from, to }: Pick<DateRange, "from" | "to">): ISODate[] {
  const dates: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  return dates;
}
