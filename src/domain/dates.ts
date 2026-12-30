import type { ISODate, Weekday } from "./types";

/** Remembers results: statistics ask for the same few thousand dates over and over. */
function memo<T>(fn: (key: string) => T): (key: string) => T {
  const seen = new Map<string, T>();
  return (key) => {
    let value = seen.get(key);
    if (value === undefined) {
      value = fn(key);
      seen.set(key, value);
    }
    return value;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The local calendar date of `d` as "YYYY-MM-DD". */
export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today, when a day lasts until `startHour` of the night after it. */
export function todayISO(now: Date = new Date(), startHour = 0): ISODate {
  const date = toISODate(now);
  return now.getHours() < startHour ? shiftDate(date, -1) : date;
}

/** Minutes since midnight of `todayISO`: past 1440 in the hours that still belong to it. */
export const minutesNow = (now: Date = new Date(), startHour = 0) =>
  now.getHours() * 60 + now.getMinutes() + (now.getHours() < startHour ? 24 * 60 : 0);

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A date outside these years is a typing mistake, and counting its days would take ages. */
export const FIRST_DATE = "1970-01-01";
export const LAST_DATE = "2199-12-31";

export function isISODate(s: string): boolean {
  if (!ISO_RE.test(s) || s < FIRST_DATE || s > LAST_DATE) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

/** Local noon of the date, so DST changes never shift the day. */
export function parseISODate(s: ISODate): Date {
  const m = ISO_RE.exec(s);
  if (!m) throw new Error(`Not a date: ${s}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

const nextDay = memo((date) => shiftDate(date, 1));

export const addDays = (date: ISODate, days: number): ISODate =>
  days === 1 ? nextDay(date) : shiftDate(date, days);

function shiftDate(date: ISODate, days: number): ISODate {
  const d = parseISODate(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** 0 = Monday … 6 = Sunday. */
export const weekday = memo((date) => ((parseISODate(date).getDay() + 6) % 7) as Weekday);

/** Making a formatter is slow, so each kind is made once. */
const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", options);
  return memo((date) => format.format(parseISODate(date)));
};

/** "Mon, 7 Dec 2026". */
export const formatLong = formatter({
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "7 Dec 2026". */
export const formatShort = formatter({ day: "numeric", month: "short", year: "numeric" });

/** "Dec". */
export const monthName = formatter({ month: "short" });

/** "7 Dec". */
export const formatDay = formatter({ day: "numeric", month: "short" });

const wholeDay = formatter({ weekday: "long", day: "numeric", month: "long" });
const shortDay = formatter({ weekday: "short", day: "numeric", month: "long" });
/** "Wednesday 9 December" or "Wed 9 December", and the year when it is not this one. */
export const formatWhole = (date: ISODate, today: ISODate, short = false): string =>
  `${(short ? shortDay : wholeDay)(date).replace(",", "")}${date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`}`;

/** The earlier or the later of two dates. */
export const earlier = (a: ISODate, b: ISODate): ISODate => [a, b].sort()[0] ?? a;
export const later = (a: ISODate, b: ISODate): ISODate => [a, b].sort()[1] ?? a;

/** Whole days from `a` to `b`; negative when `b` is earlier. */
export const daysBetween = (a: ISODate, b: ISODate) => (Date.parse(b) - Date.parse(a)) / 864e5;

// ---- weeks and months ---------------------------------------------------------------------

/** A day, week or month, written as "2026-12-07", "2026-W49" or "2026-12". */
export type Scope = "day" | "week" | "month";

const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Days a week starts before the ISO week of the same number: none, or 1 for Sunday, 2 for Saturday. */
let weekShift = 0;

export function setWeekStart(day: "mon" | "sat" | "sun"): void {
  weekShift = { mon: 0, sun: 1, sat: 2 }[day];
}

/** The weekdays in the order they are shown. */
export const weekOrder = (): Weekday[] =>
  Array.from({ length: 7 }, (_, i) => ((i + 7 - weekShift) % 7) as Weekday);

const weekKey = (date: ISODate) => isoWeek(weekShift ? addDays(date, weekShift) : date);

/** The ISO week: it belongs to the year of its Thursday. */
const isoWeek = memo((date) => {
  const thursday = addDays(date, 3 - weekday(date));
  const dayOfYear = (Date.parse(thursday) - Date.parse(`${thursday.slice(0, 4)}-01-01`)) / 864e5;
  return `${thursday.slice(0, 4)}-W${pad(Math.floor(dayOfYear / 7) + 1)}`;
});

/** The day, week or month that holds `date`. */
export function periodOf(scope: Scope, date: ISODate): string {
  if (scope === "day") return date;
  return scope === "week" ? weekKey(date) : date.slice(0, 7);
}

/** The first date of a day, week or month. */
export function periodStart(scope: Scope, key: string): ISODate {
  if (scope === "day") return key;
  if (scope === "month") return `${key}-01`;
  const m = WEEK_RE.exec(key);
  if (!m) throw new Error(`Not a week: ${key}`);
  const inWeek1 = `${m[1]}-01-04`;
  return addDays(inWeek1, 7 * (Number(m[2]) - 1) - weekday(inWeek1) - weekShift);
}

export function isPeriodKey(scope: Scope, key: string): boolean {
  if (scope === "day") return isISODate(key);
  if (scope === "month") return MONTH_RE.test(key);
  return WEEK_RE.test(key) && weekKey(periodStart("week", key)) === key;
}

const datesByPeriod = memo((id): readonly ISODate[] => {
  const [scope, key] = id.split("|") as [Scope, string];
  const start = periodStart(scope, key);
  const dates = [start];
  for (let d = addDays(start, 1); periodOf(scope, d) === key; d = addDays(d, 1)) dates.push(d);
  return dates;
});

export const periodDates = (scope: Scope, key: string) =>
  datesByPeriod(`${scope}|${key}|${weekShift}`);

/** The period `by` steps later (or earlier). */
export function shiftPeriod(scope: Scope, key: string, by: number): string {
  if (scope === "day") return addDays(key, by);
  if (scope === "week") return weekKey(addDays(periodStart("week", key), 7 * by));
  const [y = 0, m = 0] = key.split("-").map(Number);
  return toISODate(new Date(y, m - 1 + by, 1, 12)).slice(0, 7);
}

const format = (date: ISODate, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", options).format(parseISODate(date));

/** "Mon, 7 Dec 2026", "7 – 13 Dec 2026", "December 2026". */
export function periodLabel(scope: Scope, key: string): string {
  const start = periodStart(scope, key);
  if (scope === "day") return formatLong(key);
  if (scope === "month") return format(start, { month: "long", year: "numeric" });
  const end = addDays(start, 6);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const from = format(start, {
    day: "numeric",
    ...(sameMonth ? {} : { month: "short" }),
    ...(sameYear ? {} : { year: "numeric" }),
  });
  return `${from} – ${format(end, { day: "numeric", month: "short", year: "numeric" })}`;
}

const NAMES: Record<Scope, [string, string, string]> = {
  day: ["Yesterday", "Today", "Tomorrow"],
  week: ["Last week", "This week", "Next week"],
  month: ["Last month", "This month", "Next month"],
};

/** "This week", "Last month", or null when it is further away. */
export function relativePeriod(scope: Scope, key: string, today: ISODate): string | null {
  const now = periodOf(scope, today);
  const at = [-1, 0, 1].findIndex((by) => shiftPeriod(scope, now, by) === key);
  return NAMES[scope][at] ?? null;
}
