import type { ISODate, Weekday } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** The local calendar date of `d` as "YYYY-MM-DD". */
export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now);
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(s: string): boolean {
  const m = ISO_RE.exec(s);
  if (!m) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

/** Local noon of the date, so DST changes never shift the day. */
export function parseISODate(s: ISODate): Date {
  const m = ISO_RE.exec(s);
  if (!m) throw new Error(`Not a date: ${s}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISODate(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** 0 = Monday … 6 = Sunday. */
export function weekday(date: ISODate): Weekday {
  return ((parseISODate(date).getDay() + 6) % 7) as Weekday;
}

/** "Mon, 7 Dec 2026". */
export function formatLong(date: ISODate, locale = "en-GB"): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parseISODate(date));
}

/** "Today", "Yesterday", "Tomorrow", or null for any other day. */
export function relativeDay(date: ISODate, today: ISODate): string | null {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date === addDays(today, 1)) return "Tomorrow";
  return null;
}
