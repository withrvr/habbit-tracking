import type { PlanPatch } from "./plan";
import { REMIND_AT } from "./schedule";
import {
  DEFAULT_SETTINGS,
  type Habit,
  type ISODate,
  type Page,
  type PlanVersion,
  type Reminder,
  type Section,
} from "./types";

export const newId = (): string => crypto.randomUUID();

/** Every day, anytime, once, goal "every planned day", 1 point. */
export function defaultPlan(from: ISODate): PlanVersion {
  return { from, ...DEFAULT_SETTINGS.newHabit.plan };
}

export function newPage(
  input: { name: string; emoji: string; color: string; order: number },
  now: string,
): Page {
  return { id: newId(), archivedAt: null, createdAt: now, updatedAt: now, ...input };
}

export function newSection(
  input: Pick<Section, "pageId" | "name" | "emoji" | "order"> & Partial<Section>,
  now: string,
): Section {
  return { id: newId(), collapsed: false, defaults: {}, createdAt: now, updatedAt: now, ...input };
}

export const NO_REMINDER: Reminder = { enabled: false, at: "start", nagAtEnd: false };

/** Switched on or off. A habit without a time of its own (`own`) needs one to be reminded at. */
export const reminderFor = (r: Reminder, enabled: boolean, own: boolean): Reminder => {
  const at = enabled && !own ? "custom" : r.at;
  return { ...r, enabled, at, ...(at === "custom" && { customTime: r.customTime ?? REMIND_AT }) };
};

export function newHabit(
  input: {
    pageId: string;
    sectionId: string;
    name: string;
    emoji: string;
    color: string;
    order: number;
    startDate: ISODate;
    reminder?: Reminder;
  },
  now: string,
  plan: PlanPatch = {},
): Habit {
  return {
    id: newId(),
    plan: [{ ...defaultPlan(input.startDate), ...plan }],
    reminder: NO_REMINDER,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    ...input,
  };
}

/** The name of the section every new page starts with (hidden while it is the only one). */
export const GENERAL_SECTION = "General";

/** Trim and collapse whitespace; names keep any script and emoji. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/** The last grapheme typed (an emoji or a letter), or "". A new emoji replaces the old. */
export function lastGrapheme(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  let last = "";
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)) {
    last = segment;
  }
  return last;
}
