import type { PlanPatch } from "./plan";
import {
  ALL_WEEKDAYS,
  type Habit,
  type ISODate,
  type Page,
  type PlanVersion,
  type Section,
} from "./types";

export const newId = (): string => crypto.randomUUID();

/** Every day, anytime, once, goal "every planned day", 1 point. */
export function defaultPlan(from: ISODate): PlanVersion {
  return {
    from,
    days: [...ALL_WEEKDAYS],
    time: { kind: "anytime" },
    doses: 1,
    goal: { period: "day", target: 1 },
    points: 1,
  };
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

export function newHabit(
  input: {
    pageId: string;
    sectionId: string;
    name: string;
    emoji: string;
    color: string;
    order: number;
    startDate: ISODate;
  },
  now: string,
  plan: PlanPatch = {},
): Habit {
  return {
    id: newId(),
    plan: [{ ...defaultPlan(input.startDate), ...plan }],
    reminder: { enabled: false, at: "start", nagAtEnd: false },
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
