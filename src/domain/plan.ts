import { weekday } from "./dates";
import {
  ALL_WEEKDAYS,
  type Entry,
  type Goal,
  type Habit,
  type ISODate,
  type PlanVersion,
} from "./types";

/** The plan version in force on `date`: the latest with `from ≤ date`. */
export function planOn(habit: Habit, date: ISODate): PlanVersion {
  const versions = habit.plan;
  const first = versions[0];
  if (!first) throw new Error(`Habit ${habit.id} has no plan`);
  let current = first;
  for (const v of versions) {
    if (v.from <= date) current = v;
    else break;
  }
  return current;
}

/** The habit exists on `date`: started, and not archived on or before it. */
export function isActiveOn(habit: Habit, date: ISODate): boolean {
  return habit.startDate <= date && (habit.archivedAt === null || date < habit.archivedAt);
}

/** Active and the date's weekday is in the plan in force that day. */
export function isPlannedOn(habit: Habit, date: ISODate): boolean {
  return isActiveOn(habit, date) && planOn(habit, date).days.includes(weekday(date));
}

/**
 * How much of the day's plan an entry covers: 0, a fraction (doses), or 1.
 * `null` for a skipped day, which is neutral.
 */
export function dayValue(entry: Entry | undefined, plan: PlanVersion): number | null {
  if (!entry) return 0;
  if (entry.skipped) return null;
  const doses = Math.max(1, plan.doses);
  return Math.min(entry.count, doses) / doses;
}

// ---- changing a plan --------------------------------------------------------------------

/** Everything in a plan that can be edited; `from` is decided by how the edit applies. */
export type PlanPatch = Partial<Omit<PlanVersion, "from">>;

const withoutFrom = ({ from: _, ...rest }: PlanVersion) => rest;
const sameTerms = (a: PlanVersion, b: PlanVersion) =>
  JSON.stringify(sorted(withoutFrom(a))) === JSON.stringify(sorted(withoutFrom(b)));

/** Keys in a fixed order at every level, so equal plans compare equal. */
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, sorted(v)]),
  );
}

const tidy = (plan: PlanVersion[]) =>
  plan.filter((v, i) => {
    const previous = plan[i - 1];
    return !previous || !sameTerms(previous, v);
  });

/**
 * Change a habit's plan. "today" keeps every earlier day as it was (a new version from
 * today); "past" changes the same fields on every version, so past statistics follow.
 */
export function editPlan(
  plan: PlanVersion[],
  patch: PlanPatch,
  applies: "today" | "past",
  today: ISODate,
): PlanVersion[] {
  if (applies === "past") {
    // No weekdays at all means the habit was archived then: that stays.
    return tidy(plan.map((v) => ({ ...v, ...patch, ...(v.days.length ? {} : { days: [] }) })));
  }
  const current = plan.findLast((v) => v.from <= today) ?? plan[0];
  if (!current) throw new Error("A habit needs at least one plan version");
  // A habit that has not started yet has no past to protect.
  const from = current.from > today ? current.from : today;
  return tidy([...plan.filter((v) => v.from < from), { ...current, ...patch, from }]);
}

/** Dose times by the clock, so that the same ones compare as equal, and no goal beyond the planned days. */
export function tidyTerms<T extends PlanPatch>(plan: T): T {
  const { doseTimes, goal, days } = plan;
  return {
    ...plan,
    ...(doseTimes && { doseTimes: [...doseTimes].sort() }),
    ...(goal &&
      days && {
        goal: { ...goal, target: Math.min(goal.target, goalMax(goal.period, days.length)) },
      }),
  };
}

/** The highest goal that `days` planned weekdays can reach. */
export const goalMax = (period: Goal["period"], days: number) =>
  period === "day" ? 1 : period === "week" ? days : Math.min(31, days * 5);

/** Only what `next` changes, so that "also the past" leaves every other field of the past alone. */
export function planDiff(current: PlanVersion, next: PlanPatch): PlanPatch {
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(sorted(a) ?? null) === JSON.stringify(sorted(b) ?? null);
  return Object.fromEntries(
    Object.entries(next).filter(([k, v]) => !same(v, current[k as keyof PlanVersion])),
  );
}

/** Hide a habit from `today` on. Its earlier days stay as they were. */
export const archiveHabit = (habit: Habit, today: ISODate): Habit => ({
  ...habit,
  archivedAt: habit.archivedAt ?? today,
});

/**
 * Bring an archived habit back from `today`. The archived days get a plan with no weekdays,
 * so they never count as missed.
 */
export function restoreHabit({ archivedWithPage: _, ...habit }: Habit, today: ISODate): Habit {
  const gap = habit.archivedAt;
  if (gap === null || gap >= today) return { ...habit, archivedAt: null };
  // As it was, or as it was edited since.
  const current = planOn(habit, today);
  const plan = [
    ...habit.plan.filter((v) => v.from < gap),
    { ...current, days: [], from: gap },
    { ...current, from: today },
  ];
  return { ...habit, archivedAt: null, plan };
}

// ---- words for weekdays -----------------------------------------------------------------

export const DAY_PRESETS = [
  { name: "Every day", days: ALL_WEEKDAYS },
  { name: "Weekdays", days: [0, 1, 2, 3, 4] },
  { name: "Weekends", days: [5, 6] },
  { name: "Mon-Wed-Fri", days: [0, 2, 4] },
] as const satisfies { name: string; days: readonly number[] }[];

/** By weekday, 0 = Monday. */
export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "Every day", "Weekdays", "Mon, Thu". */
export function daysLabel(days: readonly number[]): string {
  const wanted = [...days].sort().join();
  const preset = DAY_PRESETS.find((p) => p.days.join() === wanted);
  if (preset) return preset.name;
  return [...days]
    .sort()
    .map((d) => DAY_NAMES[d])
    .join(", ");
}
