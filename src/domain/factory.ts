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
  input: { pageId: string; name: string; emoji: string; order: number },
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
): Habit {
  return {
    id: newId(),
    plan: [defaultPlan(input.startDate)],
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

/** The first grapheme of the input (an emoji or a letter), or "". */
export function firstGrapheme(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  for (const { segment } of seg.segment(s)) return segment;
  return "";
}
