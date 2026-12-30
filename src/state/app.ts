import { batch, computed, effect, type Signal, signal } from "@preact/signals";
import { type Meta, type Op, openStore, type Store } from "../db/store";
import type { AppData } from "../domain/backup";
import { minutesNow, setWeekStart, todayISO } from "../domain/dates";
import {
  DEFAULT_SETTINGS,
  type Entry,
  type Habit,
  type ISODate,
  type Note,
  type Page,
  type Section,
  type Settings,
  type Todo,
} from "../domain/types";
import { showToast } from "../ui/toast";

// ---- state ---------------------------------------------------------------------------

export const ready = signal(false);
export const fatalError = signal<string | null>(null);
export const pages = signal<Page[]>([]);
export const sections = signal<Section[]>([]);
export const habits = signal<Habit[]>([]);
/** Every habit's ticks by date. A change makes a new map for that habit only. */
export const ticksBy = signal<ReadonlyMap<string, ReadonlyMap<ISODate, Entry>>>(new Map());
export const allEntries = () => [...ticksBy.value.values()].flatMap((m) => [...m.values()]);
export const notes = signal<Note[]>([]);
export const todos = signal<Todo[]>([]);
export const settings = signal<Settings>(DEFAULT_SETTINGS);
export const meta = signal<Meta>({});
/** The real today; refreshed when the app comes back to the foreground. */
export const today = signal<ISODate>(todayISO());
/** Minutes since midnight on the wall clock, for "due now". */
export const minutes = signal(minutesNow());
/** Days that can be ticked: up to today, unless the settings allow the future too. */
export const canTick = (date: ISODate) => date <= today.value || settings.value.futureTicks;

// Weeks are worked out all over; the whole app follows this one switch.
effect(() => setWeekStart(settings.value.weekStart));

/** The page shown in Today; "all" shows every page. Defaults to the first page. */
export const selectedPageId = signal<string | "all" | null>(null);

/** The signals that hold plain lists, by store. Ticks are a map instead, for fast lookups. */
const lists = { pages, sections, habits, notes, todos };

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

/** Every habit by section, archived ones included: they still show on their past days. */
export const habitsBySection = computed(() => {
  const map = new Map<string, Habit[]>();
  for (const h of [...habits.value].sort(byOrder)) {
    const list = map.get(h.sectionId) ?? [];
    list.push(h);
    map.set(h.sectionId, list);
  }
  return map;
});

/** Every habit in the order it shows, those of archived pages included: they had their days. */
export const allInOrder = computed(() =>
  [...pages.value]
    .sort(byOrder)
    .flatMap((p) =>
      (sectionsByPage.value.get(p.id) ?? []).flatMap((s) => habitsBySection.value.get(s.id) ?? []),
    ),
);

/** The habits of the pages in use, in the order they show. */
export const habitsInOrder = computed(() => {
  const inUse = new Set(activePages.value.map((p) => p.id));
  return allInOrder.value.filter((h) => inUse.has(h.pageId));
});

export const currentPageId = computed(() => {
  const sel = selectedPageId.value;
  const list = activePages.value;
  if (sel === "all") return "all";
  if (sel && list.some((p) => p.id === sel)) return sel;
  // With every page archived, their days can still be looked at.
  return list[0]?.id ?? (pages.value.length > 0 ? "all" : null);
});

/** The pages to show from `from` on. An archived page still shows on the days it was in use. */
export const pagesFrom = (from: ISODate, id = currentPageId.value) =>
  pages.value
    .filter((p) => (id === "all" ? !p.archivedAt || from < p.archivedAt : p.id === id))
    .sort(byOrder);

/** Where a new habit goes unless told otherwise: the page being shown, or the first one. */
export const defaultSectionId = (end: "first" | "last" = "first"): string | null => {
  const page = activePages.value.find((p) => p.id === currentPageId.value) ?? activePages.value[0];
  const list = page ? (sectionsByPage.value.get(page.id) ?? []) : [];
  return (end === "first" ? list[0] : list.at(-1))?.id ?? null;
};

export const getEntry = (habitId: string, date: ISODate) => ticksBy.value.get(habitId)?.get(date);

// ---- persistence ---------------------------------------------------------------------

let store: Store | null = null;
const channel =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("habit-tracker") : null;

export const nowISO = () => new Date().toISOString();

export async function init(s?: Store): Promise<void> {
  try {
    store = s ?? (await openStore(undefined, () => location.reload()));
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
    const ticks = new Map<string, Map<ISODate, Entry>>();
    for (const e of snap.entries) {
      const own = ticks.get(e.habitId);
      if (own) own.set(e.date, e);
      else ticks.set(e.habitId, new Map([[e.date, e]]));
    }
    ticksBy.value = ticks;
    notes.value = snap.notes;
    todos.value = snap.todos;
    settings.value = withDefaults(snap.settings);
    meta.value = snap.meta;
  });
}

// ---- writing ---------------------------------------------------------------------------

/** Bring the signals in step with `ops`, exactly as the store will be. */
function applyToMemory(ops: Op[]): void {
  batch(() => {
    const changed = new Map<string, Map<ISODate, Entry>>();
    for (const op of ops) {
      if (op.type === "clear") {
        for (const list of Object.values(lists)) list.value = [];
        ticksBy.value = new Map();
        changed.clear();
        settings.value = DEFAULT_SETTINGS;
      } else if (op.type === "settings")
        settings.value = withDefaults({ ...settings.value, ...op.patch });
      else if (op.type === "meta") meta.value = { ...meta.value, ...op.patch };
      else if (op.store === "entries") {
        const [id, date] = op.type === "put" ? [op.value.habitId, op.value.date] : op.key;
        const own = changed.get(id) ?? new Map(ticksBy.value.get(id));
        changed.set(id, own);
        if (op.type === "put") own.set(date, op.value);
        else own.delete(date);
      } else {
        const list = lists[op.store] as Signal<{ id: string }[]>;
        const id = op.type === "put" ? op.value.id : op.key;
        const at = list.value.findIndex((x) => x.id === id);
        if (op.type === "delete") list.value = list.value.filter((x) => x.id !== id);
        else if (at < 0) list.value = [...list.value, op.value];
        else list.value = list.value.with(at, op.value);
      }
    }
    if (changed.size > 0) ticksBy.value = new Map([...ticksBy.value, ...changed]);
  });
}

/** A setting that was reset is undefined in a patch, and missing in the database. */
const withDefaults = (own: Partial<Settings>): Settings =>
  ({
    ...DEFAULT_SETTINGS,
    ...Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined)),
  }) as Settings;

/** The settings that differ from the defaults, so that the others follow a later version's. */
export const ownSettings = (all: Partial<Settings>): Partial<Settings> =>
  Object.fromEntries(
    Object.entries(all).filter(
      ([k, v]) => JSON.stringify(v) !== JSON.stringify(DEFAULT_SETTINGS[k as keyof Settings]),
    ),
  );

/** Everything the user has entered. */
export const allData = (): AppData => ({
  pages: pages.value,
  sections: sections.value,
  habits: habits.value,
  entries: allEntries(),
  notes: notes.value,
  todos: todos.value,
});

/** The operations that write all of `data`. */
export const puts = (data: AppData & { settings?: Partial<Settings> }): Op[] => [
  ...(data.settings ? [{ type: "settings", patch: data.settings } as const] : []),
  ...(["pages", "sections", "habits", "entries", "notes", "todos"] as const).flatMap((store) =>
    data[store].map((value) => ({ type: "put", store, value }) as Op),
  ),
];

/** The operations that put back what `ops` is about to change. Call before applying them. */
function inverse(ops: Op[]): Op[] {
  const back = ops.flatMap((op): Op[] => {
    if (op.type === "clear") return puts({ ...allData(), settings: ownSettings(settings.value) });
    if (op.type === "settings" || op.type === "meta") {
      const old: Record<string, unknown> =
        op.type === "settings" ? { ...settings.value } : { ...meta.value };
      const patch = Object.fromEntries(Object.keys(op.patch).map((k) => [k, old[k]]));
      return [{ type: op.type, patch } as Op];
    }
    if (op.store === "entries") {
      const key: [string, string] = op.type === "put" ? [op.value.habitId, op.value.date] : op.key;
      const old = getEntry(...key);
      if (old) return [{ type: "put", store: "entries", value: old }];
      return op.type === "put" ? [{ type: "delete", store: "entries", key }] : [];
    }
    const id = op.type === "put" ? op.value.id : op.key;
    const old = lists[op.store].value.find((x) => x.id === id);
    if (old) return [{ type: "put", store: op.store, value: old } as Op];
    return op.type === "put" ? [{ type: "delete", store: op.store, key: id }] : [];
  });
  return back.reverse();
}

/**
 * One user action: memory first (instant screen), then one transaction. Returns a function
 * that undoes it, or null when it could not be saved (memory then goes back too).
 */
export async function commit(ops: Op[]): Promise<(() => void) | null> {
  const back = inverse(ops);
  commits += 1;
  applyToMemory(ops);
  try {
    if (!store) throw new Error("Storage is not open");
    const joined = await store.apply(ops);
    if (joined.length > 0) {
      commits += 1;
      applyToMemory(joined.map((value) => ({ type: "put", store: "entries", value })));
    }
    channel?.postMessage("changed");
    return () => void commit(back);
  } catch (err) {
    console.error(err);
    showToast({
      kind: "error",
      text: "Could not save that change. Your storage may be full or blocked; the last change was undone.",
    });
    await reload();
    return null;
  }
}

/** Commit, then offer Undo in a toast. */
export async function commitWithUndo(ops: Op[], text: string): Promise<boolean> {
  const undo = await commit(ops);
  if (undo) showToast({ text, action: { label: "Undo", run: undo } }, 6000);
  return undo !== null;
}

const saved = async (ops: Op[]) => (await commit(ops)) !== null;

export const saveSettings = (patch: Partial<Settings>) => saved([{ type: "settings", patch }]);

export const updateMeta = (patch: Partial<Meta>) => saved([{ type: "meta", patch }]);

export function installId(): Promise<string> {
  if (!store) throw new Error("Storage is not open");
  return store.installId();
}

/** Keep `today` and the clock right when the app stays open past midnight or comes back later. */
export function watchToday(): void {
  const refresh = () => {
    const { dayStartHour } = settings.value;
    batch(() => {
      today.value = todayISO(new Date(), dayStartHour);
      minutes.value = minutesNow(new Date(), dayStartHour);
    });
  };
  effect(refresh);
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, 10_000);
}
