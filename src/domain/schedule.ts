import { addDays, daysBetween } from "./dates";
import { type GetEntry, goalProgress, isDoneOn, isNeededOn } from "./goals";
import { isActiveOn, isPlannedOn, planOn } from "./plan";
import { doseSpan, startOf, type TimeRules, toMinutes } from "./times";
import type { Entry, Habit, ISODate, Page, Settings } from "./types";

/**
 * Which notifications a day brings, and when (PRODUCT §15, ADR-006). Nothing here shows one:
 * the app does, while it is open.
 */

export interface Notice {
  kind: "morning" | "evening" | "habit" | "nag";
  date: ISODate;
  /** Minutes after midnight of `date`; past 1440 for a night that belongs to that day. */
  at: number;
  habitId?: string;
  /** Which dose, 0 first, when each has its own time. */
  dose?: number;
}

/** The same reminder always has the same id, so it is never shown twice. */
export const noticeId = (n: Notice) =>
  [n.date, n.kind, n.habitId, n.dose].filter((x) => x !== undefined).join("|");

/** Minutes since a fixed day, to put moments of different days in order. */
export const moment = (date: ISODate, minutes: number) =>
  daysBetween("2000-01-01", date) * 1440 + minutes;

export type NoticeRules = TimeRules &
  Pick<
    Settings,
    | "habitReminders"
    | "nagMinutes"
    | "morningBrief"
    | "morningAt"
    | "eveningReport"
    | "eveningAt"
    | "quietHours"
    | "quietFrom"
    | "quietTo"
  >;

/** Whether a time of the clock lies in the quiet hours, which may go past midnight. */
export function isQuiet(at: number, rules: NoticeRules): boolean {
  if (!rules.quietHours) return false;
  const [from, to, now] = [toMinutes(rules.quietFrom), toMinutes(rules.quietTo), at % 1440];
  return from <= to ? from <= now && now < to : now >= from || now < to;
}

/** When a habit without a time of its own reminds, until another time is chosen. */
export const REMIND_AT = "09:00";

/** Whether a habit has a time of its own to be reminded at. */
export const hasStart = (plan: ReturnType<typeof planOn>, rules: TimeRules) =>
  startOf(plan, 0, rules) !== null;

function ofHabit(habit: Habit, date: ISODate, rules: NoticeRules): Notice[] {
  const { enabled, at, customTime, nagAtEnd } = habit.reminder;
  if (!enabled || !isPlannedOn(habit, date)) return [];
  const plan = planOn(habit, date);
  const base = { date, habitId: habit.id };
  const own = at === "start" && hasStart(plan, rules);
  const out: Notice[] = [];
  if (own && plan.doseTimes)
    plan.doseTimes.forEach((_, dose) => {
      const start = startOf(plan, dose, rules);
      if (start !== null) out.push({ ...base, kind: "habit", at: start, dose });
    });
  else {
    const start = own
      ? startOf(plan, 0, rules)
      : startOf({ time: { kind: "at", time: customTime ?? REMIND_AT } }, 0, rules);
    if (start !== null) out.push({ ...base, kind: "habit", at: start });
  }
  const end = nagAtEnd && endOf(plan, rules);
  if (end) {
    const last = end - rules.nagMinutes;
    // Not for a range that is over before anyone could be warned.
    if (last > (startOf(plan, 0, rules) ?? 0)) out.push({ ...base, kind: "nag", at: last });
  }
  return out;
}

/** When a habit's range or part of the day ends, or null when it has none. */
export function endOf(plan: ReturnType<typeof planOn>, rules: TimeRules): number | null {
  if (plan.doseTimes || (plan.time.kind !== "window" && plan.time.kind !== "part")) return null;
  return doseSpan(plan, 0, rules)?.end ?? null;
}

/** The pages whose habits stay quiet. */
export const silentPages = (pages: Page[]) =>
  new Set(pages.filter((p) => p.muted || p.archivedAt).map((p) => p.id));

/** Every notification of `date`, in order, whatever has been done already. */
export function noticesOn(
  date: ISODate,
  { habits, pages, settings }: { habits: Habit[]; pages: Page[]; settings: NoticeRules },
): Notice[] {
  const silent = silentPages(pages);
  const at = (time: string) => startOf({ time: { kind: "at", time } }, 0, settings) ?? 0;
  const out: Notice[] = [
    ...(settings.morningBrief
      ? [{ kind: "morning", date, at: at(settings.morningAt) } as const]
      : []),
    ...(settings.eveningReport
      ? [{ kind: "evening", date, at: at(settings.eveningAt) } as const]
      : []),
    ...(settings.habitReminders
      ? habits.filter((h) => !silent.has(h.pageId)).flatMap((h) => ofHabit(h, date, settings))
      : []),
  ];
  return out.filter((n) => !isQuiet(n.at, settings)).sort((a, b) => a.at - b.at);
}

/** Those after moment `from`, up to and including `to`. */
export function noticesBetween(
  from: number,
  to: number,
  today: ISODate,
  data: Parameters<typeof noticesOn>[1],
): Notice[] {
  // Yesterday too: its night can end after midnight.
  return [addDays(today, -1), today]
    .flatMap((date) => noticesOn(date, data))
    .filter((n) => {
      const at = moment(n.date, n.at);
      return from < at && at <= to;
    });
}

/** Whether there is still something to do about it. */
export function isWanted(n: Notice, habit: Habit | undefined, getEntry: GetEntry): boolean {
  if (n.kind === "morning" || n.kind === "evening") return true;
  if (!habit || !isPlannedOn(habit, n.date)) return false;
  const entry = getEntry(habit.id, n.date);
  if (entry?.skipped || isDoneOn(habit, n.date, getEntry)) return false;
  if (n.dose !== undefined && (entry?.count ?? 0) > n.dose) return false;
  const goal = goalProgress(habit, n.date, getEntry);
  return !goal || goal.done < goal.target;
}

/** One more dose, unless they are all taken. `now` is null when the time says nothing. */
export function withDose(
  habit: Habit,
  date: ISODate,
  entry: Entry | undefined,
  now: { doneAt: string | null; updatedAt: string },
): Entry | null {
  const count = entry?.count ?? 0;
  if (!isActiveOn(habit, date) || count >= planOn(habit, date).doses) return null;
  return {
    habitId: habit.id,
    date,
    count: count + 1,
    skipped: false,
    doneAt: [...(entry?.doneAt ?? []), now.doneAt],
    updatedAt: now.updatedAt,
  };
}

/** How many habits `date` still asks for: the number on the app's icon. */
export const leftOn = (habits: Habit[], date: ISODate, getEntry: GetEntry): number =>
  habits.filter(
    (h) =>
      isNeededOn(h, date, getEntry) &&
      !getEntry(h.id, date)?.skipped &&
      !isDoneOn(h, date, getEntry),
  ).length;
