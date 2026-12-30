import type { Op } from "../db/store";
import {
  cleanName,
  GENERAL_SECTION,
  newHabit,
  newId,
  newPage,
  newSection,
} from "../domain/factory";
import {
  dissolveSection,
  habitsIn,
  insertSection,
  placeHabit,
  placePage,
  placeSection,
  type Shown,
  type StructureChange,
  sectionsIn,
  splitSection,
  stepHabit,
  stepPage,
  stepSection,
} from "../domain/ordering";
import { toTemplate } from "../domain/pageTemplate";
import { archiveHabit, editPlan, type PlanPatch, planOn, restoreHabit } from "../domain/plan";
import { withDose } from "../domain/schedule";
import { MILESTONES, streakWords } from "../domain/streaks";
import { withKnownPart } from "../domain/times";
import type {
  DayPart,
  Entry,
  Habit,
  HabitTime,
  ISODate,
  Note,
  Page,
  Reminder,
  SavedCompare,
  Section,
  Template,
  Todo,
} from "../domain/types";
import type { DropTarget, SortItem } from "../ui/drag/sortable";
import { showToast } from "../ui/toast";
import {
  activePages,
  commit,
  commitWithUndo,
  getEntry,
  habits,
  meta,
  nowISO,
  pages,
  sections,
  sectionsByPage,
  selectedPageId,
  settings,
  ticksBy,
  today,
  todos,
  updateMeta,
} from "./app";
import { timingOf } from "./live";
import { streak } from "./scores";

/** Everything the user can do to pages, sections, habits and ticks. */

const put = {
  page: (value: Page): Op => ({ type: "put", store: "pages", value }),
  section: (value: Section): Op => ({ type: "put", store: "sections", value }),
  habit: (value: Habit): Op => ({ type: "put", store: "habits", value }),
};

const structureOps = (c: StructureChange): Op[] => [
  ...c.sections.map(put.section),
  ...c.habits.map(put.habit),
  ...(c.removedSectionId
    ? [{ type: "delete", store: "sections", key: c.removedSectionId } as const]
    : []),
];

const nextOrder = (items: { order: number }[]) =>
  items.reduce((max, i) => Math.max(max, i.order), -1) + 1;

// ---- ticks -----------------------------------------------------------------------------

/** Today, or last night while its range past midnight lasts. */
const isOpenNow = (habit: Habit, date: ISODate) =>
  date === today.value || (date < today.value && timingOf(habit, date) === "due");

/**
 * Tick, untick, or add a dose. Ticking on time records the time (for "on time" later). A tap
 * after the last dose clears them all, so that one can be undone.
 */
export async function toggleHabit(habit: Habit, date: ISODate) {
  const now = nowISO();
  const entry = getEntry(habit.id, date);
  const time = { doneAt: isOpenNow(habit, date) ? now : null, updatedAt: now };
  const value = withDose(habit, date, entry, time);
  if (!value) return clearTicks(habit, date);
  const before = streak(habit, today.value).current;
  const over = {
    seen: entry,
    join: (theirs: Entry) => withDose(habit, date, theirs, time) ?? theirs,
  };
  if (!(await commit([{ type: "put", store: "entries", value, over }]))) return;
  const { current: after, unit } = streak(habit, today.value);
  // Repairing a missed day can join two runs and jump past a milestone.
  const reached = MILESTONES.findLast((m) => before < m && m <= after);
  const party = `${habit.id} ${reached} ${today.value}`;
  if (settings.value.celebrate && reached !== undefined && !celebrated.has(party)) {
    celebrated.add(party);
    showToast({
      kind: "party",
      text: `${habit.emoji} ${habit.name}: ${streakWords(after, unit)} in a row!`.trim(),
    });
  }
}

/** Unticking and ticking again is no second party. */
const celebrated = new Set<string>();

/** Back to an empty day for this habit. */
export async function clearTicks(habit: Habit, date: ISODate) {
  const ops: Op[] = [{ type: "delete", store: "entries", key: [habit.id, date] }];
  if (planOn(habit, date).doses > 1) await commitWithUndo(ops, `Cleared “${habit.name}”.`);
  else await commit(ops);
}

/** A rest day, chosen: neutral for the score and for streaks. */
export function setSkipped(habit: Habit, date: ISODate, skipped: boolean) {
  if (!skipped) return clearTicks(habit, date);
  const ticked = (getEntry(habit.id, date)?.count ?? 0) > 0;
  const value: Entry = {
    habitId: habit.id,
    date,
    count: 0,
    skipped,
    doneAt: [],
    updatedAt: nowISO(),
  };
  const ops: Op[] = [{ type: "put", store: "entries", value }];
  return ticked ? commitWithUndo(ops, `Skipped “${habit.name}”. Its tick is gone.`) : commit(ops);
}

export const ticksOf = (list: Habit[]): Entry[] =>
  list.flatMap((h) => [...(ticksBy.value.get(h.id)?.values() ?? [])]);

const deleteHabitOps = (list: Habit[]): Op[] => [
  ...list.map((h): Op => ({ type: "delete", store: "habits", key: h.id })),
  ...ticksOf(list).map(
    (e): Op => ({
      type: "delete",
      store: "entries",
      key: [e.habitId, e.date],
    }),
  ),
];

// ---- habits ----------------------------------------------------------------------------

export interface HabitInput {
  name: string;
  emoji: string;
  color: string;
  sectionId: string | null;
  plan?: PlanPatch;
  reminder?: Reminder;
}

/**
 * Add a habit. With no pages yet, creates the "Daily" page and its "General" section.
 * The habit starts on `fromDate` (the day being viewed, or today if that is later).
 */
export async function addHabit(input: HabitInput, fromDate: ISODate): Promise<Habit | null> {
  const name = cleanName(input.name);
  if (!name) return null;
  const now = nowISO();
  const ops: Op[] = [];
  let section = sections.value.find((s) => s.id === input.sectionId && isOpen(s.pageId));
  if (!section) {
    let page = activePages.value[0];
    if (!page) {
      const order = nextOrder(pages.value);
      page = newPage({ name: "Daily", emoji: "📄", color: "green", order }, now);
      ops.push(put.page(page));
    }
    section = sectionsIn(sections.value, page.id)[0];
    if (!section) {
      section = newSection({ pageId: page.id, name: GENERAL_SECTION, emoji: "", order: 0 }, now);
      ops.push(put.section(section));
    }
  }
  const startDate = fromDate < today.value ? fromDate : today.value;
  const habit = newHabit(
    {
      pageId: section.pageId,
      sectionId: section.id,
      name,
      emoji: input.emoji,
      color: input.color,
      order: nextOrder(habitsIn(habits.value, section.id)),
      startDate,
      ...(input.reminder && { reminder: input.reminder }),
    },
    now,
    input.plan,
  );
  ops.push(put.habit(habit));
  return (await commit(ops)) ? habit : null;
}

export interface HabitPatch {
  name?: string;
  emoji?: string;
  color?: string;
  sectionId?: string;
  startDate?: ISODate;
  reminder?: Reminder;
  plan?: { patch: PlanPatch; applies: "today" | "past" };
}

export async function updateHabit(habit: Habit, patch: HabitPatch): Promise<boolean> {
  const now = nowISO();
  const { plan, sectionId, name, ...fields } = patch;
  let next: Habit = { ...habit, ...fields, updatedAt: now };
  if (name !== undefined) next.name = cleanName(name) || habit.name;
  if (plan) next.plan = editPlan(next.plan, plan.patch, plan.applies, today.value);
  const first = next.plan[0];
  if (first && next.startDate < first.from) {
    // Starting earlier: the first plan version must cover the new start date.
    next.plan = [{ ...first, from: next.startDate }, ...next.plan.slice(1)];
  }
  const target = sections.value.find((s) => s.id === sectionId);
  if (target && target.id !== habit.sectionId) {
    next = {
      ...next,
      sectionId: target.id,
      pageId: target.pageId,
      order: nextOrder(habitsIn(habits.value, target.id)),
    };
  }
  if (plan?.applies === "past")
    return commitWithUndo([put.habit(next)], `Changed “${next.name}”, also in the past.`);
  return (await commit([put.habit(next)])) !== null;
}

/** Nothing new goes onto an archived page: it would be tracked, but not on any screen. */
const isOpen = (pageId?: string) =>
  pages.value.some((p) => p.id === pageId && p.archivedAt === null);

/** A copy with the same plan, right below the original and without its ticks. */
export async function duplicateHabit(habit: Habit): Promise<boolean> {
  const now = nowISO();
  const section = sections.value.find((s) => s.id === habit.sectionId);
  const current = habit.plan.at(-1);
  if (!section || !current || !isOpen(section.pageId)) return false;
  const copy: Habit = {
    ...habit,
    id: newId(),
    name: `${habit.name} (copy)`,
    plan: [{ ...current, from: today.value }],
    startDate: today.value,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  const list = habitsIn(habits.value, section.id);
  const below = list[list.findIndex((h) => h.id === habit.id) + 1]?.id ?? null;
  const placed = placeHabit([...habits.value, copy], copy.id, section, below, now);
  const ops = placed.some((h) => h.id === copy.id) ? placed : [...placed, copy];
  return commitWithUndo(ops.map(put.habit), `Duplicated “${habit.name}”.`);
}

export function deleteHabit(habit: Habit): Promise<boolean> {
  return commitWithUndo(deleteHabitOps([habit]), `Deleted “${habit.name}”.`);
}

export const setArchived = (habit: Habit, archived: boolean) =>
  commitWithUndo(
    [
      put.habit({
        ...(archived ? archiveHabit(habit, today.value) : restoreHabit(habit, today.value)),
        updatedAt: nowISO(),
      }),
    ],
    `${archived ? "Archived" : "Restored"} “${habit.name}”.`,
  );

export async function moveHabit(habitId: string, sectionId: string, beforeId: string | null) {
  const section = sections.value.find((s) => s.id === sectionId);
  const from = habits.value.find((h) => h.id === habitId)?.pageId;
  if (!section || !isOpen(section.pageId) || !isOpen(from)) return;
  const changed = placeHabit(habits.value, habitId, section, beforeId, nowISO());
  if (changed.length) await commit(changed.map(put.habit));
}

/** What letting go of a dragged row does. */
export function drop(item: SortItem, to: DropTarget) {
  if (item.kind === "habit") void moveHabit(item.id, to.parentId, to.beforeId);
  else if (item.kind === "section") void moveSection(item.id, to.parentId, to.beforeId);
}

/** Returns false when the habit is already at the edge of its page. */
export async function nudgeHabit(
  habitId: string,
  direction: -1 | 1,
  shown?: Shown,
): Promise<boolean> {
  if (!isOpen(habits.value.find((h) => h.id === habitId)?.pageId)) return false;
  const changed = stepHabit(habits.value, sections.value, habitId, direction, nowISO(), shown);
  if (changed.length) await commit(changed.map(put.habit));
  return changed.length > 0;
}

// ---- sections ----------------------------------------------------------------------------

export type SectionInput = Pick<Section, "name" | "emoji" | "defaults">;

const cleanSection = (input: SectionInput) => ({
  ...input,
  name: cleanName(input.name) || GENERAL_SECTION,
});

export async function addSection(
  pageId: string,
  input: SectionInput,
  afterId: string | null = null,
): Promise<boolean> {
  if (!isOpen(pageId)) return false;
  const now = nowISO();
  const section = newSection({ pageId, order: -1, ...cleanSection(input) }, now);
  const changed = insertSection(sections.value, section, afterId, now);
  return (await commit(changed.map(put.section))) !== null;
}

/** Divide the habit's section: it and the habits below it go into a new one. */
export async function startSectionAt(habit: Habit, input: SectionInput): Promise<boolean> {
  const now = nowISO();
  const created = newSection({ pageId: habit.pageId, order: -1, ...cleanSection(input) }, now);
  const change = splitSection(sections.value, habits.value, habit.id, created, now);
  return (await commit(structureOps(change))) !== null;
}

export async function updateSection(section: Section, patch: Partial<Section>): Promise<boolean> {
  const next = { ...section, ...patch, updatedAt: nowISO() };
  next.name = cleanName(next.name) || section.name;
  return (await commit([put.section(next)])) !== null;
}

export async function moveSection(sectionId: string, pageId: string, beforeId: string | null) {
  if (!isOpen(pageId) || !isOpen(sections.value.find((s) => s.id === sectionId)?.pageId)) return;
  const ops = structureOps(
    placeSection(sections.value, habits.value, sectionId, pageId, beforeId, nowISO()),
  );
  if (ops.length) await commit(ops);
}

export async function nudgeSection(
  sectionId: string,
  direction: -1 | 1,
  shown?: Shown,
): Promise<boolean> {
  if (!isOpen(sections.value.find((s) => s.id === sectionId)?.pageId)) return false;
  const changed = stepSection(sections.value, habits.value, sectionId, direction, nowISO(), shown);
  if (changed.length) await commit(changed.map(put.section));
  return changed.length > 0;
}

/** Delete a section. Its habits move to the section above unless `withHabits`. */
export async function deleteSection(section: Section, withHabits: boolean): Promise<boolean> {
  const inside = habitsIn(habits.value, section.id);
  const change = dissolveSection(
    sections.value,
    withHabits ? habits.value.filter((h) => h.sectionId !== section.id) : habits.value,
    section.id,
    nowISO(),
  );
  if (!change) return false;
  return commitWithUndo(
    [...structureOps(change), ...(withHabits ? deleteHabitOps(inside) : [])],
    `Deleted the “${section.name}” section${withHabits && inside.length ? " and its habits" : ""}.`,
  );
}

// ---- pages -------------------------------------------------------------------------------

export type PageInput = Pick<Page, "name" | "emoji" | "color" | "muted">;

export async function addPage(input: PageInput): Promise<Page | null> {
  const now = nowISO();
  const name = cleanName(input.name);
  if (!name) return null;
  const page = newPage({ ...input, name, order: nextOrder(pages.value) }, now);
  const section = newSection({ pageId: page.id, name: GENERAL_SECTION, emoji: "", order: 0 }, now);
  if (!(await commit([put.page(page), put.section(section)]))) return null;
  selectedPageId.value = page.id;
  return page;
}

export async function updatePage(page: Page, patch: Partial<PageInput>): Promise<boolean> {
  const next = { ...page, ...patch, updatedAt: nowISO() };
  next.name = cleanName(next.name) || page.name;
  return (await commit([put.page(next)])) !== null;
}

export async function movePage(pageId: string, beforeId: string | null) {
  const changed = placePage(pages.value, pageId, beforeId, nowISO());
  if (changed.length) await commit(changed.map(put.page));
}

export async function nudgePage(pageId: string, direction: -1 | 1): Promise<boolean> {
  const changed = stepPage(pages.value, pageId, direction, nowISO());
  if (changed.length) await commit(changed.map(put.page));
  return changed.length > 0;
}

const habitsOnPage = (page: Page) => habits.value.filter((h) => h.pageId === page.id);

/** Archive or restore a page together with the habits that were archived with it. */
export function setPageArchived(page: Page, archived: boolean): Promise<boolean> {
  const now = nowISO();
  const affected = habitsOnPage(page).filter((h) =>
    archived ? h.archivedAt === null : h.archivedWithPage,
  );
  return commitWithUndo(
    [
      put.page({ ...page, archivedAt: archived ? today.value : null, updatedAt: now }),
      ...affected.map((h) =>
        put.habit({
          ...(archived
            ? { ...archiveHabit(h, today.value), archivedWithPage: true }
            : restoreHabit(h, today.value)),
          updatedAt: now,
        }),
      ),
    ],
    `${archived ? "Archived" : "Restored"} the “${page.name}” page.`,
  );
}

export function deletePage(page: Page): Promise<boolean> {
  return commitWithUndo(
    [
      { type: "delete", store: "pages", key: page.id },
      ...sectionsIn(sections.value, page.id).map(
        (s): Op => ({ type: "delete", store: "sections", key: s.id }),
      ),
      ...deleteHabitOps(habitsOnPage(page)),
    ],
    `Deleted the “${page.name}” page.`,
  );
}

/**
 * Create a page from a template with only the habits the user kept
 * (keys "sectionIndex:habitIndex"). A section goes when all its habits were taken out, not
 * when the template has it empty.
 */
export async function applyTemplate(template: Template, keep: Set<string>): Promise<Page | null> {
  const now = nowISO();
  const { name, emoji, color } = template;
  const page = newPage({ name, emoji, color, order: nextOrder(pages.value) }, now);
  const kept = template.sections
    .map((ts, si) => ({ ts, habits: ts.habits.filter((_, hi) => keep.has(`${si}:${hi}`)) }))
    .filter((k) => k.habits.length > 0 || k.ts.habits.length === 0);
  if (kept.length === 0)
    kept.push({ ts: { name: GENERAL_SECTION, emoji: "", habits: [] }, habits: [] });
  const { dayParts } = settings.value;
  const ops: Op[] = [put.page(page)];
  kept.forEach(({ ts, habits: list }, order) => {
    const fields = { pageId: page.id, name: ts.name, emoji: ts.emoji, order };
    const section = newSection(
      { ...fields, defaults: withKnownPart(ts.defaults ?? {}, dayParts) },
      now,
    );
    ops.push(put.section(section));
    list.forEach(({ plan, ...th }, i) => {
      const place = { pageId: page.id, sectionId: section.id, order: i, startDate: today.value };
      ops.push(put.habit(newHabit({ ...th, ...place }, now, withKnownPart(plan ?? {}, dayParts))));
    });
  });
  if (!(await commit(ops))) return null;
  selectedPageId.value = page.id;
  return page;
}

/** Keeps a page's sections and habits as a template, listed under Templates. */
export function savePageAsTemplate(page: Page): Promise<boolean> {
  const { templates, dayParts } = settings.value;
  const template = toTemplate(
    page,
    sectionsByPage.value.get(page.id) ?? [],
    [...habits.value].sort((a, b) => a.order - b.order),
    (h) => planOn(h, today.value),
    dayParts,
  );
  return commitWithUndo(
    [{ type: "settings", patch: { templates: [...templates, template] } }],
    `Saved “${page.name}” under Templates.`,
  );
}

export const deleteTemplate = (template: Template): Promise<boolean> =>
  commitWithUndo(
    [
      {
        type: "settings",
        patch: { templates: settings.value.templates.filter((t) => t.id !== template.id) },
      },
    ],
    `Deleted the “${template.name}” template.`,
  );

/** Delete a part of the day. Habits planned in it keep its hours. */
export function deletePart(part: DayPart): Promise<boolean> {
  const uses = (time?: HabitTime) => time?.kind === "part" && time.partId === part.id;
  const { newHabit } = settings.value;
  const hours: HabitTime = { kind: "window", start: part.start, end: part.end };
  const updatedAt = nowISO();
  return commitWithUndo(
    [
      ...habits.value
        .filter((h) => h.plan.some((v) => uses(v.time)))
        .map((h) =>
          put.habit({
            ...h,
            plan: h.plan.map((v) => (uses(v.time) ? { ...v, time: hours } : v)),
            updatedAt,
          }),
        ),
      ...sections.value
        .filter((s) => uses(s.defaults.time))
        .map((s) => put.section({ ...s, defaults: { ...s.defaults, time: hours }, updatedAt })),
      {
        type: "settings",
        patch: {
          dayParts: settings.value.dayParts.filter((p) => p.id !== part.id),
          ...(uses(newHabit.plan.time) && {
            newHabit: { ...newHabit, plan: { ...newHabit.plan, time: hours } },
          }),
        },
      },
    ],
    `Deleted “${part.name}”.`,
  );
}

// ---- notes -------------------------------------------------------------------------------

export const saveNote = (note: Note) => commit([{ type: "put", store: "notes", value: note }]);

export const deleteNote = (note: Note) =>
  commitWithUndo([{ type: "delete", store: "notes", key: note.id }], "Note deleted.");

// ---- one-day to-dos ------------------------------------------------------------------------

const putTodo = (value: Todo): Op => ({ type: "put", store: "todos", value });

export async function addTodo(date: ISODate, raw: string): Promise<boolean> {
  const text = cleanName(raw);
  if (!text) return false;
  const now = nowISO();
  const order = nextOrder(todos.value.filter((t) => t.date === date));
  const todo = { id: newId(), date, text, done: false, order, createdAt: now, updatedAt: now };
  return (await commit([putTodo(todo)])) !== null;
}

export async function updateTodo(todo: Todo, patch: Partial<Todo>): Promise<boolean> {
  const next = { ...todo, ...patch, updatedAt: nowISO() };
  next.text = cleanName(next.text) || todo.text;
  return (await commit([putTodo(next)])) !== null;
}

export const deleteTodo = (todo: Todo) =>
  commitWithUndo([{ type: "delete", store: "todos", key: todo.id }], `Deleted “${todo.text}”.`);

/** To-dos of earlier days that are still open and were not left behind on purpose. */
export const openFromBefore = (): Todo[] =>
  todos.value
    .filter((t) => !t.done && t.date < today.value && t.date >= (meta.value.todosFrom ?? ""))
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

export function bringTodosToToday(): Promise<boolean> {
  const now = nowISO();
  const list = openFromBefore();
  const first = nextOrder(todos.value.filter((t) => t.date === today.value));
  return commitWithUndo(
    list.map((t, i) => putTodo({ ...t, date: today.value, order: first + i, updatedAt: now })),
    `Moved ${list.length} to-do${list.length === 1 ? "" : "s"} to today.`,
  );
}

/** Keep them on their old days and stop asking. */
export const leaveOldTodos = () => updateMeta({ todosFrom: today.value });

// ---- comparisons -------------------------------------------------------------------------

export const saveCompare = (compare: Omit<SavedCompare, "id">) =>
  commitWithUndo(
    [
      {
        type: "settings",
        patch: { compares: [...settings.value.compares, { ...compare, id: newId() }] },
      },
    ],
    `Kept “${compare.name}”.`,
  );

export const deleteCompare = ({ id, name }: SavedCompare) =>
  commitWithUndo(
    [
      {
        type: "settings",
        patch: { compares: settings.value.compares.filter((c) => c.id !== id) },
      },
    ],
    `Removed “${name}”.`,
  );
