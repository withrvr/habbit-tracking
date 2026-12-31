import { THEME_COLORS } from "./colors";
import type { Scope } from "./dates";

/** Data model (docs/ARCHITECTURE.md §3, ADR-005): page → section → habit. */

/** Local calendar date, "YYYY-MM-DD". */
export type ISODate = string;
/** Local time of day, "HH:MM". */
export type HHMM = string;
/** 0 = Monday … 6 = Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const ALL_WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export interface Page {
  id: string;
  name: string;
  emoji: string;
  color: string;
  order: number;
  archivedAt: ISODate | null;
  /** Its habits never remind. */
  muted?: true;
  createdAt: string;
  updatedAt: string;
}

export interface Section {
  id: string;
  pageId: string;
  name: string;
  emoji: string;
  order: number;
  collapsed: boolean;
  defaults: { days?: Weekday[]; time?: HabitTime };
  createdAt: string;
  updatedAt: string;
}

export type HabitTime =
  | { kind: "anytime" }
  | { kind: "part"; partId: string }
  | { kind: "at"; time: HHMM }
  | { kind: "window"; start: HHMM; end: HHMM };

export interface Goal {
  period: "day" | "week" | "month";
  target: number;
}

/** A habit's plan, in force from `from` until the next version (ADR-005). */
export interface PlanVersion {
  from: ISODate;
  days: Weekday[];
  time: HabitTime;
  doses: number;
  doseTimes?: HHMM[];
  goal: Goal;
  points: number;
}

/** When a habit reminds, while the app is open (ADR-006). */
export interface Reminder {
  // "start" is its own time; a habit without one needs a custom time.
  enabled: boolean;
  at: "start" | "custom";
  customTime?: HHMM;
  nagAtEnd: boolean;
}

export interface Habit {
  id: string;
  pageId: string;
  sectionId: string;
  name: string;
  emoji: string;
  color: string;
  order: number;
  plan: PlanVersion[];
  reminder: Reminder;
  startDate: ISODate;
  archivedAt: ISODate | null;
  /** Archived because its page was, so restoring the page brings it back. */
  archivedWithPage?: true;
  createdAt: string;
  updatedAt: string;
}

/** Stored only when not empty: no entry means not done. */
export interface Entry {
  habitId: string;
  date: ISODate;
  count: number;
  skipped: boolean;
  doneAt: (string | null)[];
  updatedAt: string;
}

export interface Note {
  id: string;
  scope: Scope;
  /** "2026-12-07", "2026-W49" or "2026-12", by scope. */
  key: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

/** A one-day to-do: something for that day only, never part of the score (PRODUCT §5.1). */
export interface Todo {
  id: string;
  date: ISODate;
  text: string;
  done: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type Theme = "system" | "light" | "dark";

/** A named part of the day, such as Morning. It may end after midnight. */
export interface DayPart {
  id: string;
  name: string;
  emoji: string;
  start: HHMM;
  end: HHMM;
}

/** Every setting. `domain/settings.ts` describes them for the Settings screen and for import. */
export interface Settings {
  theme: Theme;
  /** "#rrggbb", for each theme its own. `domain/colors.ts` makes the rest from them. */
  lightAccent: string;
  lightBackground: string;
  darkAccent: string;
  darkBackground: string;
  /** Ticks in the colour of their habit, instead of one colour for all. */
  habitColors: boolean;
  density: "roomy" | "compact";
  cells: "square" | "round";
  showEmoji: boolean;
  weekendTint: boolean;
  /** What fills up has waves that move. Off: a straight line. */
  water: boolean;

  weekStart: "mon" | "sat" | "sun";
  /** The day lasts until this hour of the night: 3 means 01:30 still belongs to the day before. */
  dayStartHour: number;
  clock: "24" | "12";
  weekNumbers: boolean;
  futureTicks: boolean;

  dayParts: DayPart[];
  newHabit: HabitDefaults;

  haptics: boolean;
  swipe: boolean;
  shortcuts: boolean;
  confirmDelete: boolean;
  holdMs: number;
  /** A habit at 06:00 is due, and on time, this many minutes before and after. */
  graceMinutes: number;
  /** A day at or above this percentage counts for the overall streak. */
  streakPercent: number;

  habitReminders: boolean;
  snoozeMinutes: number;
  /** The reminder before a range ends comes this many minutes early. */
  nagMinutes: number;
  morningBrief: boolean;
  morningAt: HHMM;
  eveningReport: boolean;
  eveningAt: HHMM;
  quietHours: boolean;
  quietFrom: HHMM;
  quietTo: HHMM;
  /** How many habits are left, on the icon of the installed app. */
  badge: boolean;
  /** A small celebration at 7 days, 30 days and so on. */
  celebrate: boolean;

  /** Days without a backup before Today says so; 0 is never. */
  backupReminderDays: number;
  /** The green line of what was planned, in every chart. */
  planLine: boolean;
  /** Comparisons kept in Compare. */
  compares: SavedCompare[];
  /** Pages saved as templates. */
  templates: Template[];
}

/** What the form for a new habit starts with, unless its section says otherwise. */
export interface HabitDefaults {
  emoji: string;
  color: HabitColor;
  plan: Omit<PlanVersion, "from">;
  /** From 0.7.0. */
  reminder?: Reminder;
}

/** Two ranges (domain/ranges.ts) and the filter they are compared with. */
export interface SavedCompare {
  /** Only as many days of the longer side as the running one has had. */
  sameDays?: boolean;
  id: string;
  name: string;
  a: string;
  b: string;
  picks: string[];
}

export interface TemplateHabit {
  name: string;
  emoji: string;
  color: string;
  /** Weekdays and other plan fields that differ from "every day, anytime, once". */
  plan?: Partial<Omit<PlanVersion, "from">>;
}

export interface TemplateSection {
  name: string;
  emoji: string;
  defaults?: Section["defaults"];
  habits: TemplateHabit[];
}

/** A page to start from: its sections and habits, without ticks. */
export interface Template {
  id: string;
  name: string;
  emoji: string;
  color: string;
  description: string;
  sections: TemplateSection[];
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  lightAccent: THEME_COLORS.light.accent,
  lightBackground: THEME_COLORS.light.background,
  darkAccent: THEME_COLORS.dark.accent,
  darkBackground: THEME_COLORS.dark.background,
  habitColors: false,
  density: "roomy",
  cells: "square",
  showEmoji: true,
  weekendTint: false,
  water: true,
  weekStart: "mon",
  dayStartHour: 0,
  clock: "24",
  weekNumbers: true,
  futureTicks: false,
  dayParts: [
    { id: "morning", name: "Morning", emoji: "☀️", start: "05:00", end: "12:00" },
    { id: "afternoon", name: "Afternoon", emoji: "🌤️", start: "12:00", end: "17:00" },
    { id: "evening", name: "Evening", emoji: "🌆", start: "17:00", end: "21:00" },
    { id: "night", name: "Night", emoji: "🌙", start: "21:00", end: "00:00" },
  ],
  newHabit: {
    emoji: "",
    color: "green",
    plan: {
      days: ALL_WEEKDAYS,
      time: { kind: "anytime" },
      doses: 1,
      goal: { period: "day", target: 1 },
      points: 1,
    },
  },
  haptics: true,
  swipe: true,
  shortcuts: true,
  confirmDelete: true,
  holdMs: 450,
  graceMinutes: 30,
  streakPercent: 80,
  habitReminders: true,
  snoozeMinutes: 15,
  nagMinutes: 15,
  morningBrief: false,
  morningAt: "06:00",
  eveningReport: false,
  eveningAt: "22:00",
  quietHours: false,
  quietFrom: "23:00",
  quietTo: "05:30",
  badge: true,
  celebrate: true,
  backupReminderDays: 14,
  planLine: true,
  compares: [],
  templates: [],
};

/** Habit colour tokens; each maps to a CSS variable `--c-<name>`. */
export const HABIT_COLORS = [
  "green",
  "blue",
  "purple",
  "pink",
  "teal",
  "orange",
  "red",
  "indigo",
  "amber",
  "cyan",
] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

export const entryKey = (habitId: string, date: ISODate) => `${habitId}|${date}`;
