import {
  type DayPart,
  DEFAULT_SETTINGS,
  type Entry,
  type HabitTime,
  type HHMM,
  type PlanVersion,
  type Settings,
} from "./types";

/** Times of day as minutes after midnight. An end after midnight is above 1440. */

const DAY = 24 * 60;

export const toMinutes = (time: HHMM): number => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
};

export interface Span {
  start: number;
  end: number;
}

/** The settings that decide what "now" and "on time" mean. */
export type TimeRules = Pick<Settings, "dayParts" | "graceMinutes" | "dayStartHour">;

/** A time in the hours that still belong to the day before counts from that day's midnight. */
const onDay = (time: HHMM, { dayStartHour }: Pick<TimeRules, "dayStartHour">) =>
  toMinutes(time) + (toMinutes(time) < dayStartHour * 60 ? DAY : 0);

const range = (start: HHMM, end: HHMM, rules: TimeRules): Span => {
  const from = onDay(start, rules);
  const length = (toMinutes(end) - toMinutes(start) + DAY) % DAY || DAY;
  return { start: from, end: from + length };
};

/** When a habit is due, or null for anytime. */
function spanOf(time: HabitTime, rules: TimeRules): Span | null {
  if (time.kind === "at") {
    const at = onDay(time.time, rules);
    return { start: at - rules.graceMinutes, end: at + rules.graceMinutes };
  }
  if (time.kind === "window") return range(time.start, time.end, rules);
  if (time.kind === "anytime") return null;
  const part = rules.dayParts.find((p) => p.id === time.partId);
  return part ? range(part.start, part.end, rules) : null;
}

/** The times of the doses as they come that day: 00:30 is the last one of a day that ends at 3. */
export const doseTimesOf = (
  { doseTimes }: Pick<PlanVersion, "doseTimes">,
  rules: Pick<TimeRules, "dayStartHour">,
): HHMM[] | undefined => doseTimes?.toSorted((a, b) => onDay(a, rules) - onDay(b, rules));

/** When dose `index` (0 first) is due: its own time, or the habit's. */
export function doseSpan(plan: PlanVersion, index: number, rules: TimeRules): Span | null {
  const own = doseTimesOf(plan, rules)?.[index];
  return spanOf(own ? { kind: "at", time: own } : plan.time, rules);
}

/** When dose `index` starts: the exact time of an "at", or the first minute of a range. */
export function startOf(
  plan: Pick<PlanVersion, "time" | "doseTimes">,
  index: number,
  rules: TimeRules,
): number | null {
  const own =
    doseTimesOf(plan, rules)?.[index] ?? (plan.time.kind === "at" ? plan.time.time : null);
  return own ? onDay(own, rules) : (spanOf(plan.time, rules)?.start ?? null);
}

/** Minutes after midnight as a time of the clock. */
export const toTime = (minutes: number): HHMM => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
};

export type Timing = "none" | "later" | "due" | "overdue";

/**
 * Where the next dose of `date` stands. Earlier days are never overdue: they are simply not
 * done. A range past midnight stays due until it ends, on the day it belongs to.
 */
export function timing(
  plan: PlanVersion,
  entry: Entry | undefined,
  daysAgo: number,
  minutes: number,
  rules: TimeRules,
): Timing {
  const taken = entry?.count ?? 0;
  if (entry?.skipped || taken >= plan.doses || daysAgo < 0) return "none";
  const span = doseSpan(plan, taken, rules);
  if (!span) return "none";
  const now = minutes + daysAgo * DAY;
  if (now < span.start) return "later";
  if (now <= span.end) return "due";
  return daysAgo === 0 ? "overdue" : "none";
}

/** "18:30" or "6:30 pm". */
export function clockText(time: HHMM, clock: Settings["clock"]): string {
  if (clock === "24") return time;
  const [h = 0, m = 0] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** "06:00", "18:00–20:00", "☀️ Morning", "08:00, 20:00", or "" for anytime. */
export function timeLabel(
  plan: Pick<PlanVersion, "time" | "doseTimes">,
  rules: Pick<Settings, "dayParts" | "clock" | "dayStartHour">,
): string {
  const text = (t: HHMM) => clockText(t, rules.clock);
  const doses = doseTimesOf(plan, rules);
  if (doses?.length) return doses.map(text).join(", ");
  const { time } = plan;
  if (time.kind === "at") return text(time.time);
  if (time.kind === "window") return `${text(time.start)}–${text(time.end)}`;
  if (time.kind === "anytime") return "";
  const part = rules.dayParts.find((p) => p.id === time.partId);
  return part ? `${part.emoji} ${part.name}`.trim() : "";
}

/** A template may use a part of the day that was deleted here: then its usual hours are used. */
export function withKnownPart<T extends { time?: HabitTime }>(plan: T, dayParts: DayPart[]): T {
  const { time } = plan;
  if (time?.kind !== "part" || dayParts.some((p) => p.id === time.partId)) return plan;
  const usual = DEFAULT_SETTINGS.dayParts.find((p) => p.id === time.partId);
  return {
    ...plan,
    time: usual ? { kind: "window", start: usual.start, end: usual.end } : { kind: "anytime" },
  };
}
