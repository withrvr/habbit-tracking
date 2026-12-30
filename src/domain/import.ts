import { APP_ID, type AppData, type FileContent, SCHEMA_VERSION } from "./backup";
import { carryOldAccent, isHex } from "./colors";
import { isISODate, isPeriodKey, type Scope } from "./dates";
import { GENERAL_SECTION, newSection } from "./factory";
import { archiveHabit } from "./plan";
import { resolveRange } from "./ranges";
import { SETTING_FIELDS } from "./settings";
import {
  ALL_WEEKDAYS,
  type DayPart,
  type Entry,
  entryKey,
  type Goal,
  HABIT_COLORS,
  type Habit,
  type HabitColor,
  type HabitDefaults,
  type HabitTime,
  type HHMM,
  type Note,
  type Page,
  type PlanVersion,
  type Reminder,
  type SavedCompare,
  type Section,
  type Settings,
  type Template,
  type TemplateHabit,
  type TemplateSection,
  type Todo,
  type Weekday,
} from "./types";

/**
 * Reading a file someone chose. Nothing in it is trusted: every record is rebuilt field by
 * field, and whatever cannot be used is counted in `problems`, in plain words.
 */

/** What may be missing after reading. Any other field always gets a value. */
const OPTIONAL = new Set(["doseTimes", "customTime", "days", "time", "start", "end", "partId"]);

/** Whether reading changed something the file did say. What it left out is no problem. */
function altered(was: unknown, now: unknown): boolean {
  if (was === undefined) return false;
  if (Array.isArray(now))
    return (
      !Array.isArray(was) || was.length !== now.length || now.some((x, i) => altered(was[i], x))
    );
  if (!isRaw(now)) return was !== now;
  return (
    !isRaw(was) ||
    Object.entries(now).some(([key, x]) => altered(was[key], x)) ||
    Object.keys(was).some((key) => OPTIONAL.has(key) && !(key in now))
  );
}

export type ReadResult =
  | { ok: true; content: FileContent; exportedAt: string | null; problems: string[] }
  | { ok: false; error: string };

type Raw = Record<string, unknown>;

const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max = 200): string => (typeof v === "string" ? v.slice(0, max) : "");
const id = (v: unknown): string => (typeof v === "string" && v.length <= 100 ? v : "");
const whole = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback;
const date = (v: unknown): string | null => (typeof v === "string" && isISODate(v) ? v : null);
const stamp = (v: unknown): string =>
  typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : "1970-01-01T00:00:00.000Z";
const time = (v: unknown): HHMM | null =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null;
const color = (v: unknown): HabitColor => HABIT_COLORS.find((c) => c === v) ?? "green";
const order = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const stamps = (r: Raw) => ({ createdAt: stamp(r.createdAt), updatedAt: stamp(r.updatedAt) });

const days = (v: unknown): Weekday[] | null =>
  Array.isArray(v) ? ALL_WEEKDAYS.filter((d) => v.includes(d)) : null;

function habitTime(v: unknown): HabitTime {
  if (isRaw(v)) {
    const [at, start, end] = [time(v.time), time(v.start), time(v.end)];
    if (v.kind === "at" && at) return { kind: "at", time: at };
    if (v.kind === "window" && start && end) return { kind: "window", start, end };
    if (v.kind === "part" && id(v.partId)) return { kind: "part", partId: id(v.partId) };
  }
  return { kind: "anytime" };
}

function goal(v: unknown): Goal {
  const period = isRaw(v) ? (["week", "month"] as const).find((p) => p === v.period) : undefined;
  if (!period) return { period: "day", target: 1 };
  return { period, target: whole((v as Raw).target, 1, period === "week" ? 7 : 31, 1) };
}

function terms(r: Raw): Omit<PlanVersion, "from"> {
  const doses = whole(r.doses, 1, 12, 1);
  const doseTimes = list(r.doseTimes).map(time);
  return {
    days: days(r.days) ?? [...ALL_WEEKDAYS],
    time: habitTime(r.time),
    doses,
    ...(doseTimes.length === doses && doseTimes.every((t) => t !== null) ? { doseTimes } : {}),
    goal: goal(r.goal),
    points: whole(r.points, 1, 10, 1),
  };
}

const page = (r: Raw): Page | null =>
  id(r.id) && text(r.name)
    ? {
        id: id(r.id),
        name: text(r.name),
        emoji: text(r.emoji, 20),
        color: color(r.color),
        order: order(r.order),
        archivedAt: date(r.archivedAt),
        ...(r.muted === true ? { muted: true as const } : {}),
        ...stamps(r),
      }
    : null;

function defaults(v: unknown): Section["defaults"] {
  if (!isRaw(v)) return {};
  const on = days(v.days);
  return { ...(on?.length ? { days: on } : {}), ...(v.time ? { time: habitTime(v.time) } : {}) };
}

const section = (r: Raw): Section | null =>
  id(r.id) && text(r.name)
    ? {
        id: id(r.id),
        pageId: id(r.pageId),
        name: text(r.name),
        emoji: text(r.emoji, 20),
        order: order(r.order),
        collapsed: r.collapsed === true,
        defaults: defaults(r.defaults),
        ...stamps(r),
      }
    : null;

function reminder(v: unknown): Reminder {
  const r = isRaw(v) ? v : {};
  const customTime = time(r.customTime);
  return {
    enabled: r.enabled === true,
    at: r.at === "custom" && customTime ? "custom" : "start",
    ...(customTime ? { customTime } : {}),
    nagAtEnd: r.nagAtEnd === true,
  };
}

function habit(r: Raw): Habit | null {
  const plan = list(r.plan)
    .filter(isRaw)
    .flatMap((v) => (date(v.from) ? [{ from: date(v.from) as string, ...terms(v) }] : []))
    .sort((a, b) => (a.from < b.from ? -1 : 1));
  const startDate = date(r.startDate) ?? plan[0]?.from;
  if (!id(r.id) || !text(r.name) || !startDate || plan.length === 0) return null;
  return {
    id: id(r.id),
    pageId: id(r.pageId),
    sectionId: id(r.sectionId),
    name: text(r.name),
    emoji: text(r.emoji, 20),
    color: color(r.color),
    order: order(r.order),
    plan,
    reminder: reminder(r.reminder),
    startDate,
    archivedAt: date(r.archivedAt),
    ...(r.archivedWithPage === true ? { archivedWithPage: true as const } : {}),
    ...stamps(r),
  };
}

function entry(r: Raw): Entry | null {
  const day = date(r.date);
  const count = whole(r.count, 0, 99, 0);
  if (!id(r.habitId) || !day || (count === 0 && r.skipped !== true)) return null;
  return {
    habitId: id(r.habitId),
    date: day,
    count,
    skipped: r.skipped === true,
    doneAt: list(r.doneAt)
      .slice(0, count)
      .map((t) => (typeof t === "string" && !Number.isNaN(Date.parse(t)) ? t : null)),
    updatedAt: stamp(r.updatedAt),
  };
}

function note(r: Raw): Note | null {
  const scope = (["day", "week", "month"] as Scope[]).find((s) => s === r.scope);
  const key = text(r.key);
  const body = text(r.text, 100_000);
  if (!id(r.id) || !scope || !isPeriodKey(scope, key) || !body) return null;
  return { id: id(r.id), scope, key, text: body, ...stamps(r) };
}

function todo(r: Raw): Todo | null {
  const day = date(r.date);
  if (!id(r.id) || !day || !text(r.text)) return null;
  return {
    id: id(r.id),
    date: day,
    text: text(r.text),
    done: r.done === true,
    order: order(r.order),
    ...stamps(r),
  };
}

function template(v: unknown): Template | null {
  if (!isRaw(v) || !text(v.name)) return null;
  const sections = list(v.sections)
    .filter(isRaw)
    .filter((s) => text(s.name))
    .map(
      (s): TemplateSection => ({
        name: text(s.name),
        emoji: text(s.emoji, 20),
        defaults: defaults(s.defaults),
        habits: list(s.habits)
          .filter(isRaw)
          .filter((h) => text(h.name))
          .map(
            (h): TemplateHabit => ({
              name: text(h.name),
              emoji: text(h.emoji, 20),
              color: color(h.color),
              plan: terms(isRaw(h.plan) ? h.plan : {}),
            }),
          ),
      }),
    );
  if (sections.length === 0) return null;
  return {
    id: id(v.id) || crypto.randomUUID(),
    name: text(v.name),
    emoji: text(v.emoji, 20),
    color: color(v.color),
    description: text(v.description, 500),
    sections,
  };
}

function dayPart(v: unknown): DayPart | null {
  if (!isRaw(v)) return null;
  const [start, end] = [time(v.start), time(v.end)];
  if (!id(v.id) || !start || !end) return null;
  return { id: id(v.id), name: text(v.name), emoji: text(v.emoji, 20), start, end };
}

function newHabit(v: unknown): HabitDefaults | null {
  if (!isRaw(v) || !isRaw(v.plan)) return null;
  const plan = terms(v.plan);
  if (plan.days.length === 0) plan.days = [...ALL_WEEKDAYS];
  return {
    emoji: text(v.emoji, 20),
    color: color(v.color),
    plan,
    ...(isRaw(v.reminder) && { reminder: reminder(v.reminder) }),
  };
}

function compare(v: unknown): SavedCompare | null {
  if (!isRaw(v) || !id(v.id) || !text(v.name)) return null;
  const [a, b] = [text(v.a), text(v.b)];
  // Any day will do: it only has to be a range at all.
  if (!resolveRange(a, "2026-01-01") || !resolveRange(b, "2026-01-01")) return null;
  const picks = list(v.picks).filter((p) => typeof p === "string");
  return {
    id: id(v.id),
    name: text(v.name),
    a,
    b,
    picks,
    ...(v.sameDays === true && { sameDays: true }),
  };
}

const present = <T>(items: (T | null)[]): T[] => items.filter((x) => x !== null);

/** Only known settings with values the app offers; the rest keeps its default. */
function readSettings(raw: unknown, problems: Problems): Partial<Settings> {
  if (!isRaw(raw)) return {};
  const out: Raw = carryOldAccent(raw);
  for (const field of SETTING_FIELDS) {
    const value = raw[field.key];
    if (value === undefined) continue;
    const allowed =
      field.kind === "toggle"
        ? typeof value === "boolean"
        : field.kind === "color"
          ? isHex(value)
          : field.kind === "time"
            ? time(value) !== null
            : field.options.some(([v]) => v === value);
    if (allowed) out[field.key] = field.kind === "color" ? String(value).toLowerCase() : value;
    else problems.add(1, "setting has a value this version does not know", "keeps its default");
  }
  const read = <T>(name: string, value: unknown, by: (v: unknown) => T | null): T | null => {
    const item = by(value);
    problems.check(name, value, item);
    return item;
  };
  if (Array.isArray(raw.dayParts))
    out.dayParts = present(raw.dayParts.map((v) => read("part of the day", v, dayPart)));
  if (raw.newHabit !== undefined) {
    const start = read("starting values for new habits", raw.newHabit, newHabit);
    if (start) out.newHabit = start;
  }
  if (Array.isArray(raw.compares))
    out.compares = present(raw.compares.map((v) => read("comparison", v, compare)));
  if (Array.isArray(raw.templates))
    out.templates = present(raw.templates.map((v) => read("template", v, template)));
  return out as Partial<Settings>;
}

class Problems {
  private counts = new Map<string, number>();
  add(n: number, what: string, result = "is left out") {
    const key = `${what}|${result}`;
    if (n > 0) this.counts.set(key, (this.counts.get(key) ?? 0) + n);
  }
  /** Counts a record that could not be read, or not as it was written. */
  check(name: string, was: unknown, now: unknown) {
    if (now === null) this.add(1, `${name} could not be read`);
    else if (altered(was, now))
      this.add(1, `${name} has something this app cannot use`, "that part is changed or left out");
  }
  list(): string[] {
    return [...this.counts].map(([key, n]) => {
      const [what, result] = key.split("|");
      return `${n} × ${what}: ${result}.`;
    });
  }
}

export function readFile(json: string): ReadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: "This is not a backup file: it could not be read as JSON." };
  }
  if (!isRaw(raw) || raw.app !== APP_ID)
    return { ok: false, error: "This file was not made by Habit Tracker." };
  const version = raw.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1)
    return { ok: false, error: "This file is damaged: its version is missing." };
  if (version > SCHEMA_VERSION)
    return {
      ok: false,
      error: "This file was made by a newer version of the app. Update the app, then try again.",
    };

  const problems = new Problems();
  const done = (content: FileContent): ReadResult => ({
    ok: true,
    content,
    exportedAt: typeof raw.exportedAt === "string" ? stamp(raw.exportedAt) : null,
    problems: problems.list(),
  });

  if (raw.kind === "settings")
    return done({ kind: "settings", settings: readSettings(raw.settings, problems) });
  if (raw.kind === "template") {
    const t = template(raw.template);
    if (t) problems.check("template", raw.template, t);
    return t
      ? done({ kind: "template", template: t })
      : { ok: false, error: "This template is empty or damaged." };
  }
  if (raw.kind !== "full" || !Array.isArray(raw.pages) || !Array.isArray(raw.habits))
    return { ok: false, error: "This file is damaged: the habits are missing." };

  /** Reads one kind of record; the last of two with the same key wins, as in the database. */
  function records<T>(
    name: string,
    source: unknown,
    read: (r: Raw) => T | null,
    keyOf: (item: T) => string,
  ): T[] {
    const items = list(source);
    const good = present(
      items.map((r) => {
        const item = isRaw(r) ? read(r) : null;
        problems.check(name, r, item);
        return item;
      }),
    );
    const byKey = new Map(good.map((item) => [keyOf(item), item]));
    problems.add(good.length - byKey.size, `${name} is in the file twice`);
    return [...byKey.values()];
  }
  function kept<T>(items: T[], fits: (item: T) => boolean, what: string): T[] {
    const good = items.filter(fits);
    problems.add(items.length - good.length, what);
    return good;
  }

  const byId = (x: { id: string }) => x.id;
  const pages = records("page", raw.pages, page, byId);
  const pageIds = new Set(pages.map(byId));
  const sections = kept(
    records("section", raw.sections, section, byId),
    (s) => pageIds.has(s.pageId),
    "section belongs to a page that is not in the file",
  );
  sections.push(...missingSections(pages, sections));
  const pageOf = new Map(sections.map((s) => [s.id, s.pageId]));
  const habits = kept(
    records("habit", raw.habits, habit, byId),
    (h) => pageOf.has(h.sectionId),
    "habit belongs to a section that is not in the file",
  ).map((h) => ({ ...h, pageId: pageOf.get(h.sectionId) ?? h.pageId }));
  const habitIds = new Set(habits.map(byId));
  const entries = kept(
    records("tick", raw.entries, entry, (e) => entryKey(e.habitId, e.date)),
    (e) => habitIds.has(e.habitId),
    "tick belongs to a habit that is not in the file",
  );
  return done({
    kind: "full",
    settings: readSettings(raw.settings, problems),
    pages,
    sections,
    habits,
    entries,
    notes: records("note", raw.notes, note, byId),
    todos: records("to-do", raw.todos, todo, byId),
  });
}

/** Everything in `first`, and what only `second` has. */
const joined = <T extends { id: string }>(first: T[], second: T[] = []): T[] => {
  const ids = new Set(first.map((x) => x.id));
  return [...first, ...second.filter((x) => !ids.has(x.id))];
};

/**
 * A page without any section has no place for a habit, so it gets one. Its id follows from the
 * page: reading the same file twice adds nothing new.
 */
const missingSections = (pages: Page[], sections: Section[]): Section[] => {
  const filled = new Set(sections.map((s) => s.pageId));
  return pages
    .filter((p) => !filled.has(p.id))
    .map((p) =>
      newSection(
        {
          id: `${p.id}.1`.slice(-100),
          pageId: p.id,
          name: GENERAL_SECTION,
          emoji: "",
          order: 0,
        },
        p.updatedAt,
      ),
    );
};

/** Settings from a file. Its parts, templates and comparisons join yours; they replace none. */
export const importedSettings = (own: Settings, file: Partial<Settings>): Partial<Settings> => ({
  ...file,
  ...(file.dayParts && { dayParts: joined(file.dayParts, own.dayParts) }),
  ...(file.templates && { templates: joined(file.templates, own.templates) }),
  ...(file.compares && { compares: joined(file.compares, own.compares) }),
});

// ---- merging -------------------------------------------------------------------------------

export interface Merged {
  /** Only what has to be written. */
  changes: AppData & { settings: Pick<Settings, "dayParts" | "templates" | "compares"> };
  added: number;
  updated: number;
}

type Everything<S> = AppData & { settings: S };

/**
 * Adds what is missing here, and takes the newer one of what is in both. Deletes nothing.
 * Settings stay as they are here, plus the file's parts of the day, templates and comparisons.
 */
export function mergeData(
  mine: Everything<Pick<Settings, "dayParts" | "templates" | "compares">>,
  theirs: Everything<Partial<Settings>>,
): Merged {
  let added = 0;
  let updated = 0;
  function newer<T extends { updatedAt: string }>(
    here: T[],
    there: T[],
    keyOf: (item: T) => string,
  ): T[] {
    const known = new Map(here.map((x) => [keyOf(x), x]));
    return there.filter((x) => {
      const old = known.get(keyOf(x));
      if (old && Date.parse(old.updatedAt) >= Date.parse(x.updatedAt)) return false;
      if (old) updated++;
      else added++;
      return true;
    });
  }
  const byId = (x: { id: string }) => x.id;
  const dayParts = joined(mine.settings.dayParts, theirs.settings.dayParts);
  const templates = joined(mine.settings.templates, theirs.settings.templates);
  const compares = joined(mine.settings.compares, theirs.settings.compares);
  added += compares.length - mine.settings.compares.length;
  added += dayParts.length - mine.settings.dayParts.length;
  added += templates.length - mine.settings.templates.length;
  const changes: Merged["changes"] = {
    settings: { dayParts, templates, compares },
    pages: newer(mine.pages, theirs.pages, byId),
    sections: newer(mine.sections, theirs.sections, byId),
    habits: newer(mine.habits, theirs.habits, byId),
    entries: newer(mine.entries, theirs.entries, (e) => entryKey(e.habitId, e.date)),
    notes: newer(mine.notes, theirs.notes, byId),
    todos: newer(mine.todos, theirs.todos, byId),
  };
  // All sections of a page may have moved to another one.
  changes.sections.push(
    ...missingSections(
      [...mine.pages.filter((p) => !changes.pages.some((c) => c.id === p.id)), ...changes.pages],
      joined(changes.sections, mine.sections),
    ),
  );
  // A habit's page is its section's page, also when only one of the two moved. On an archived
  // page it is archived too, or it would count in the score without being on any screen.
  const pageOf = new Map([...mine.sections, ...changes.sections].map((s) => [s.id, s.pageId]));
  const closedOn = new Map([...mine.pages, ...changes.pages].map((p) => [p.id, p.archivedAt]));
  const settled = (h: Habit): Habit => {
    const pageId = pageOf.get(h.sectionId) ?? h.pageId;
    const closed = closedOn.get(pageId);
    if (!closed || h.archivedAt) return { ...h, pageId };
    return { ...archiveHabit(h, closed), pageId, archivedWithPage: true };
  };
  const taken = new Set(changes.habits.map(byId));
  changes.habits = [...changes.habits, ...mine.habits.filter((h) => !taken.has(h.id))]
    .map((h) => ({ was: h, now: settled(h) }))
    .filter(
      ({ was, now }) =>
        taken.has(was.id) || was.pageId !== now.pageId || was.archivedAt !== now.archivedAt,
    )
    .map(({ now }) => now);
  return { changes, added, updated };
}
