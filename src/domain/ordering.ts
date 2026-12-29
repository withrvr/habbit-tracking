import type { Habit, Page, Section } from "./types";

/**
 * Moving things around (page → section → habit). Every function is pure: it returns only
 * the records that changed, ready to be written in one transaction.
 */

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/** `list` renumbered 0..n-1, returning only the records whose fields changed. */
function renumber<T extends { id: string; order: number; updatedAt: string }>(
  list: T[],
  before: Map<string, T>,
  now: string,
): T[] {
  const changed: T[] = [];
  list.forEach((item, order) => {
    const old = before.get(item.id);
    if (old !== item || item.order !== order) changed.push({ ...item, order, updatedAt: now });
  });
  return changed;
}

const index = <T extends { id: string }>(items: T[]) => new Map(items.map((i) => [i.id, i]));

/** `item` inserted before `beforeId`, or at the end when that is null or not in the list. */
function insertBefore<T extends { id: string }>(list: T[], item: T, beforeId: string | null): T[] {
  const rest = list.filter((i) => i.id !== item.id);
  const at = beforeId === null ? -1 : rest.findIndex((i) => i.id === beforeId);
  return at < 0 ? [...rest, item] : [...rest.slice(0, at), item, ...rest.slice(at)];
}

export const habitsIn = (habits: Habit[], sectionId: string): Habit[] =>
  habits.filter((h) => h.sectionId === sectionId).sort(byOrder);

export const sectionsIn = (sections: Section[], pageId: string): Section[] =>
  sections.filter((s) => s.pageId === pageId).sort(byOrder);

/** Put a habit into `section`, before `beforeId` or at the end. It then belongs there. */
export function placeHabit(
  habits: Habit[],
  habitId: string,
  section: Section,
  beforeId: string | null,
  now: string,
): Habit[] {
  const before = index(habits);
  const habit = before.get(habitId);
  if (!habit || beforeId === habitId) return [];
  const moved =
    habit.sectionId === section.id
      ? habit
      : { ...habit, sectionId: section.id, pageId: section.pageId };
  return renumber(insertBefore(habitsIn(habits, section.id), moved, beforeId), before, now);
}

/** Which habits are on screen: a step passes over the others. */
export type Shown = (habit: Habit) => boolean;
const notArchived: Shown = (h) => h.archivedAt === null;

/** Sections on screen: those with a shown habit, and those with none at all. */
const shownSections = (sections: Section[], habits: Habit[], pageId: string, shown: Shown) =>
  sectionsIn(sections, pageId).filter((s) => {
    const inside = habitsIn(habits, s.id).filter(notArchived);
    return inside.length === 0 || inside.some(shown);
  });

/**
 * One step up or down in reading order. Past the edge of its section the habit goes to the
 * neighbouring section of the page. No change at the top or bottom of the page.
 */
export function stepHabit(
  habits: Habit[],
  sections: Section[],
  habitId: string,
  direction: -1 | 1,
  now: string,
  shown: Shown = notArchived,
): Habit[] {
  const habit = habits.find((h) => h.id === habitId);
  if (!habit) return [];
  const isShown: Shown = (h) => h.id === habitId || shown(h);
  const page = shownSections(sections, habits, habit.pageId, isShown);
  const at = page.findIndex((s) => s.id === habit.sectionId);
  const section = page[at];
  if (!section) return [];
  const visible = (id: string) => habitsIn(habits, id).filter(isShown);
  const list = visible(section.id);
  const i = list.findIndex((h) => h.id === habitId);
  const neighbour = list[i + direction];
  if (neighbour) {
    const beforeId = direction === -1 ? neighbour.id : (list[i + 2]?.id ?? null);
    return placeHabit(habits, habitId, section, beforeId, now);
  }
  const next = page[at + direction];
  if (!next) return [];
  const beforeId = direction === 1 ? (visible(next.id)[0]?.id ?? null) : null;
  return placeHabit(habits, habitId, next, beforeId, now);
}

export interface StructureChange {
  sections: Section[];
  habits: Habit[];
  /** A section that must be deleted for the change to be complete. */
  removedSectionId?: string;
}

/** Move a section, with its habits, before another one or to the end of `pageId`. */
export function placeSection(
  sections: Section[],
  habits: Habit[],
  sectionId: string,
  pageId: string,
  beforeId: string | null,
  now: string,
): StructureChange {
  const before = index(sections);
  const section = before.get(sectionId);
  if (!section || beforeId === sectionId) return { sections: [], habits: [] };
  // A page always keeps at least one section.
  if (section.pageId !== pageId && sectionsIn(sections, section.pageId).length === 1)
    return { sections: [], habits: [] };
  const moved = section.pageId === pageId ? section : { ...section, pageId };
  return {
    sections: renumber(insertBefore(sectionsIn(sections, pageId), moved, beforeId), before, now),
    habits:
      section.pageId === pageId
        ? []
        : habitsIn(habits, sectionId).map((h) => ({ ...h, pageId, updatedAt: now })),
  };
}

export function stepSection(
  sections: Section[],
  habits: Habit[],
  sectionId: string,
  direction: -1 | 1,
  now: string,
  shown: Shown = notArchived,
): Section[] {
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return [];
  const list = shownSections(sections, habits, section.pageId, shown);
  const i = list.findIndex((s) => s.id === sectionId);
  if (!list[i + direction]) return [];
  const beforeId = direction === -1 ? (list[i - 1]?.id ?? null) : (list[i + 2]?.id ?? null);
  return placeSection(sections, [], sectionId, section.pageId, beforeId, now).sections;
}

/** Add `section` right after `afterId`, or at the end of its page. */
export function insertSection(
  sections: Section[],
  section: Section,
  afterId: string | null,
  now: string,
): Section[] {
  const list = sectionsIn(sections, section.pageId);
  const at = list.findIndex((s) => s.id === afterId);
  const beforeId = at < 0 ? null : (list[at + 1]?.id ?? null);
  return renumber(insertBefore(list, section, beforeId), index(sections), now);
}

/**
 * Divide a section at a habit: that habit and the ones below it move into `created`, which
 * goes right after the section they came from.
 */
export function splitSection(
  sections: Section[],
  habits: Habit[],
  habitId: string,
  created: Section,
  now: string,
): StructureChange {
  const habit = habits.find((h) => h.id === habitId);
  if (!habit) return { sections: [], habits: [] };
  const list = habitsIn(habits, habit.sectionId);
  const tail = list.slice(list.findIndex((h) => h.id === habitId));
  return {
    sections: insertSection(sections, created, habit.sectionId, now),
    habits: tail.map((h, order) => ({ ...h, sectionId: created.id, order, updatedAt: now })),
  };
}

/**
 * Delete a section and keep its habits: they join the section above, or the one below when
 * it is the first. A page's only section cannot be deleted.
 */
export function dissolveSection(
  sections: Section[],
  habits: Habit[],
  sectionId: string,
  now: string,
): StructureChange | null {
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return null;
  const list = sectionsIn(sections, section.pageId);
  const at = list.findIndex((s) => s.id === sectionId);
  const above = list[at - 1];
  const target = above ?? list[at + 1];
  if (!target) return null;
  const leaving = habitsIn(habits, sectionId).map((h) => ({ ...h, sectionId: target.id }));
  const staying = habitsIn(habits, target.id);
  return {
    sections: renumber(
      list.filter((s) => s.id !== sectionId),
      index(sections),
      now,
    ),
    habits: renumber(
      above ? [...staying, ...leaving] : [...leaving, ...staying],
      index(habits),
      now,
    ),
    removedSectionId: sectionId,
  };
}

/** Move a page before another one, or to the end. */
export function placePage(
  pages: Page[],
  pageId: string,
  beforeId: string | null,
  now: string,
): Page[] {
  const before = index(pages);
  const page = before.get(pageId);
  if (!page || beforeId === pageId) return [];
  return renumber(insertBefore([...pages].sort(byOrder), page, beforeId), before, now);
}

export function stepPage(pages: Page[], pageId: string, direction: -1 | 1, now: string): Page[] {
  const list = pages.filter((p) => p.archivedAt === null).sort(byOrder);
  const i = list.findIndex((p) => p.id === pageId);
  if (i < 0 || !list[i + direction]) return [];
  const beforeId = direction === -1 ? (list[i - 1]?.id ?? null) : (list[i + 2]?.id ?? null);
  return placePage(pages, pageId, beforeId, now);
}
