import { batch, computed, signal } from "@preact/signals";
import { type Meta, type Op, openStore, type Store } from "../db/store";
import { todayISO } from "../domain/dates";
import { cleanName, GENERAL_SECTION, newHabit, newPage, newSection } from "../domain/factory";
import type { Template } from "../domain/templates";
import {
  DEFAULT_SETTINGS,
  type Entry,
  entryKey,
  type Habit,
  type ISODate,
  type Page,
  type Section,
  type Settings,
} from "../domain/types";
import { showToast } from "../ui/toast";

// ---- state ---------------------------------------------------------------------------

export const ready = signal(false);
export const fatalError = signal<string | null>(null);
export const pages = signal<Page[]>([]);
export const sections = signal<Section[]>([]);
export const habits = signal<Habit[]>([]);
export const entries = signal<Map<string, Entry>>(new Map());
export const settings = signal<Settings>(DEFAULT_SETTINGS);
export const meta = signal<Meta>({});
/** The real today; refreshed when the app comes back to the foreground. */
export const today = signal<ISODate>(todayISO());
/** The page shown in Today; "all" shows every page. Defaults to the first page. */
export const selectedPageId = signal<string | "all" | null>(null);

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

export const activePages = computed(() =>
  pages.value.filter((p) => p.archivedAt === null).sort(byOrder),
);

export const sectionsByPage = computed(() => {
  const map = new Map<string, Section[]>();
  for (const s of [...sections.value].sort(byOrder)) {
    const list = map.get(s.pageId) ?? [];
    list.push(s);
    map.set(s.pageId, list);
  }
  return map;
});

export const habitsBySection = computed(() => {
  const map = new Map<string, Habit[]>();
  for (const h of [...habits.value].sort(byOrder)) {
    if (h.archivedAt !== null) continue;
    const list = map.get(h.sectionId) ?? [];
    list.push(h);
    map.set(h.sectionId, list);
  }
  return map;
});

export const currentPageId = computed(() => {
  const sel = selectedPageId.value;
  const list = activePages.value;
  if (sel === "all") return "all";
  if (sel && list.some((p) => p.id === sel)) return sel;
  return list[0]?.id ?? null;
});

export const getEntry = (habitId: string, date: ISODate) =>
  entries.value.get(entryKey(habitId, date));

// ---- persistence ---------------------------------------------------------------------

let store: Store | null = null;
const channel =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("habit-tracker") : null;

const nowISO = () => new Date().toISOString();

export async function init(s?: Store): Promise<void> {
  try {
    store = s ?? (await openStore());
    await reload();
    ready.value = true;
    if (channel) channel.onmessage = () => void reload();
  } catch (err) {
    console.error(err);
    fatalError.value =
      "This browser would not open the app's storage (IndexedDB). Private or incognito windows " +
      "and some privacy settings block it. Open the app in a normal window to keep your habits.";
  }
}

/** Counts local commits, so a reload that overlaps one is not used: it would hide that change. */
let commits = 0;

async function reload(): Promise<void> {
  if (!store) return;
  let seen: number;
  let snap: Awaited<ReturnType<Store["load"]>>;
  do {
    seen = commits;
    snap = await store.load();
  } while (seen !== commits);
  batch(() => {
    pages.value = snap.pages;
    sections.value = snap.sections;
    habits.value = snap.habits;
    entries.value = new Map(snap.entries.map((e) => [entryKey(e.habitId, e.date), e]));
    settings.value = { ...DEFAULT_SETTINGS, ...snap.settings };
    meta.value = snap.meta;
  });
}

/** Update memory first (instant UI), then write one transaction. */
async function commit(ops: Op[], mutate: () => void): Promise<boolean> {
  commits += 1;
  batch(mutate);
  try {
    if (!store) throw new Error("Storage is not open");
    await store.apply(ops);
    channel?.postMessage("changed");
    return true;
  } catch (err) {
    console.error(err);
    showToast({
      kind: "error",
      text: "Could not save that change. Your storage may be full or blocked; the last change was undone.",
    });
    await reload();
    return false;
  }
}

// ---- actions -------------------------------------------------------------------------

/** Tick, untick, or add a dose. Ticking today records the time (for "on time" later). */
export function toggleHabit(habit: Habit, date: ISODate, doses = 1): Promise<boolean> {
  const key = entryKey(habit.id, date);
  const current = entries.value.get(key);
  const count = current?.count ?? 0;
  const nextCount = count >= doses ? 0 : count + 1;
  const now = nowISO();
  if (nextCount === 0) {
    return commit([{ type: "delete", store: "entries", key: [habit.id, date] }], () => {
      const m = new Map(entries.value);
      m.delete(key);
      entries.value = m;
    });
  }
  const doneAt = [...(current?.doneAt ?? []), date === today.value ? now : null];
  const entry: Entry = {
    habitId: habit.id,
    date,
    count: nextCount,
    skipped: false,
    doneAt,
    updatedAt: now,
  };
  return commit([{ type: "put", store: "entries", value: entry }], () => {
    entries.value = new Map(entries.value).set(key, entry);
  });
}

const nextOrder = (items: { order: number }[]) =>
  items.reduce((max, i) => Math.max(max, i.order), -1) + 1;

export interface HabitInput {
  name: string;
  emoji: string;
  color: string;
  sectionId: string | null;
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
  const newPages: Page[] = [];
  const newSections: Section[] = [];
  let section = sections.value.find((s) => s.id === input.sectionId);
  if (!section) {
    let page = activePages.value[0];
    if (!page) {
      page = newPage({ name: "Daily", emoji: "📄", color: "green", order: 0 }, now);
      newPages.push(page);
      ops.push({ type: "put", store: "pages", value: page });
    }
    section = sectionsByPage.value.get(page.id)?.[0];
    if (!section) {
      section = newSection({ pageId: page.id, name: GENERAL_SECTION, emoji: "", order: 0 }, now);
      newSections.push(section);
      ops.push({ type: "put", store: "sections", value: section });
    }
  }
  const siblings = habits.value.filter((h) => h.sectionId === section.id);
  const habit = newHabit(
    {
      pageId: section.pageId,
      sectionId: section.id,
      name,
      emoji: input.emoji,
      color: input.color,
      order: nextOrder(siblings),
      startDate: fromDate < today.value ? fromDate : today.value,
    },
    now,
  );
  ops.push({ type: "put", store: "habits", value: habit });
  const ok = await commit(ops, () => {
    if (newPages.length) pages.value = [...pages.value, ...newPages];
    if (newSections.length) sections.value = [...sections.value, ...newSections];
    habits.value = [...habits.value, habit];
  });
  return ok ? habit : null;
}

export function updateHabit(
  habit: Habit,
  patch: Partial<Pick<Habit, "name" | "emoji" | "color" | "sectionId" | "startDate">>,
): Promise<boolean> {
  const next: Habit = { ...habit, ...patch, updatedAt: nowISO() };
  if (patch.name !== undefined) next.name = cleanName(patch.name) || habit.name;
  if (patch.sectionId && patch.sectionId !== habit.sectionId) {
    const target = sections.value.find((s) => s.id === patch.sectionId);
    if (target) {
      next.pageId = target.pageId;
      next.order = nextOrder(habits.value.filter((h) => h.sectionId === target.id));
    }
  }
  if (patch.startDate && next.plan[0] && patch.startDate < next.plan[0].from) {
    // Starting earlier: the first plan version must cover the new start date.
    next.plan = [{ ...next.plan[0], from: patch.startDate }, ...next.plan.slice(1)];
  }
  return commit([{ type: "put", store: "habits", value: next }], () => {
    habits.value = habits.value.map((h) => (h.id === habit.id ? next : h));
  });
}

/** Delete a habit and its ticks. Returns how many ticks went, and an undo function. */
export async function deleteHabit(
  habit: Habit,
): Promise<{ ticks: number; undo: () => void } | null> {
  const removed = [...entries.value.values()].filter((e) => e.habitId === habit.id);
  const ops: Op[] = [
    { type: "delete", store: "habits", key: habit.id },
    ...removed.map((e) => ({ type: "delete", store: "entries", key: [e.habitId, e.date] }) as Op),
  ];
  const ok = await commit(ops, () => {
    habits.value = habits.value.filter((h) => h.id !== habit.id);
    const m = new Map(entries.value);
    for (const e of removed) m.delete(entryKey(e.habitId, e.date));
    entries.value = m;
  });
  if (!ok) return null;
  const undo = () => {
    void commit(
      [
        { type: "put", store: "habits", value: habit },
        ...removed.map((value) => ({ type: "put", store: "entries", value }) as Op),
      ],
      () => {
        habits.value = [...habits.value, habit];
        const m = new Map(entries.value);
        for (const e of removed) m.set(entryKey(e.habitId, e.date), e);
        entries.value = m;
      },
    );
  };
  return { ticks: removed.length, undo };
}

/**
 * Create a page from a template with only the habits the user kept
 * (keys "sectionIndex:habitIndex"). Sections left empty are kept only when the
 * template has no habits at all (e.g. Medicine).
 */
export async function applyTemplate(template: Template, keep: Set<string>): Promise<Page | null> {
  const now = nowISO();
  const page = newPage(
    {
      name: template.name,
      emoji: template.emoji,
      color: template.color,
      order: nextOrder(pages.value),
    },
    now,
  );
  const ops: Op[] = [{ type: "put", store: "pages", value: page }];
  const newSections: Section[] = [];
  const newHabits: Habit[] = [];
  const templateIsEmpty = template.sections.every((s) => s.habits.length === 0);
  template.sections.forEach((ts, si) => {
    const kept = ts.habits.filter((_, hi) => keep.has(`${si}:${hi}`));
    if (kept.length === 0 && !templateIsEmpty) return;
    const section = newSection(
      { pageId: page.id, name: ts.name, emoji: ts.emoji, order: newSections.length },
      now,
    );
    newSections.push(section);
    kept.forEach((th, order) => {
      newHabits.push(
        newHabit(
          {
            pageId: page.id,
            sectionId: section.id,
            name: th.name,
            emoji: th.emoji,
            color: th.color,
            order,
            startDate: today.value,
          },
          now,
        ),
      );
    });
  });
  if (newSections.length === 0) {
    newSections.push(
      newSection({ pageId: page.id, name: GENERAL_SECTION, emoji: "", order: 0 }, now),
    );
  }
  for (const value of newSections) ops.push({ type: "put", store: "sections", value });
  for (const value of newHabits) ops.push({ type: "put", store: "habits", value });
  const ok = await commit(ops, () => {
    pages.value = [...pages.value, page];
    sections.value = [...sections.value, ...newSections];
    habits.value = [...habits.value, ...newHabits];
  });
  if (ok) selectedPageId.value = page.id;
  return ok ? page : null;
}

export function setTheme(theme: Settings["theme"]): Promise<boolean> {
  return commit([{ type: "settings", patch: { theme } }], () => {
    settings.value = { ...settings.value, theme };
  });
}

export function updateMeta(patch: Partial<Meta>): Promise<boolean> {
  return commit([{ type: "meta", patch }], () => {
    meta.value = { ...meta.value, ...patch };
  });
}

export function installId(): Promise<string> {
  if (!store) throw new Error("Storage is not open");
  return store.installId();
}

/** Keep `today` right when the app stays open past midnight or comes back later. */
export function watchToday(): void {
  const refresh = () => {
    const t = todayISO();
    if (t !== today.value) today.value = t;
  };
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, 60_000);
}
