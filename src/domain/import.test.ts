import { describe, expect, it } from "vitest";
import { type AppData, buildFile, type FileContent, templateFileName } from "./backup";
import { newHabit, newPage, newSection } from "./factory";
import { importedSettings, mergeData, readFile } from "./import";
import { toTemplate } from "./pageTemplate";
import { SETTING_FIELDS } from "./settings";
import { TEMPLATES } from "./templates";
import { DEFAULT_SETTINGS, type Entry, type Habit } from "./types";

const T1 = "2026-12-01T08:00:00.000Z";
const T2 = "2026-12-05T08:00:00.000Z";

const page = { ...newPage({ name: "Daily", emoji: "📄", color: "green", order: 0 }, T1), id: "p" };
const section = {
  ...newSection({ pageId: "p", name: "सुबह", emoji: "☀️", order: 0 }, T1),
  id: "s",
  defaults: { days: [0, 1], time: { kind: "part", partId: "morning" } },
} as ReturnType<typeof newSection>;
const habit: Habit = {
  ...newHabit(
    {
      pageId: "p",
      sectionId: "s",
      name: "Metformin",
      emoji: "💊",
      color: "blue",
      order: 0,
      startDate: "2026-11-01",
    },
    T1,
    { doses: 2, doseTimes: ["08:00", "20:00"], goal: { period: "week", target: 5 }, points: 3 },
  ),
  id: "h",
  archivedAt: "2026-12-06",
  archivedWithPage: true,
};
habit.plan.push({ ...(habit.plan[0] as Habit["plan"][0]), from: "2026-12-01", days: [] });
const entry: Entry = {
  habitId: "h",
  date: "2026-12-01",
  count: 2,
  skipped: false,
  doneAt: [T1, null],
  updatedAt: T1,
};
const data: AppData = {
  pages: [page],
  sections: [section],
  habits: [habit],
  entries: [entry, { ...entry, date: "2026-12-02", count: 0, skipped: true, doneAt: [] }],
  notes: [
    { id: "n", scope: "week", key: "2026-W49", text: "Hi\nthere", createdAt: T1, updatedAt: T1 },
  ],
  todos: [
    {
      id: "t",
      date: "2026-12-01",
      text: "Milk",
      done: true,
      order: 2,
      createdAt: T1,
      updatedAt: T1,
    },
  ],
};
const full = (patch: Partial<Extract<FileContent, { kind: "full" }>> = {}): FileContent => ({
  kind: "full",
  settings: DEFAULT_SETTINGS,
  ...data,
  ...patch,
});
const file = (content: FileContent) => JSON.stringify(buildFile(content, "0.5.0", new Date(T2)));
/** Reads a file whose records are not what the types promise. */
const tampered = (patch: object) =>
  readFile(JSON.stringify({ ...JSON.parse(file(full())), ...patch }));

describe("reading a file", () => {
  it("gives back exactly what was exported", () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      theme: "dark" as const,
      weekStart: "sun" as const,
      templates: TEMPLATES.slice(0, 1),
    };
    const read = readFile(file(full({ settings })));
    if (!read.ok) throw new Error(read.error);
    expect(read.problems).toEqual([]);
    expect(read.exportedAt).toBe(T2);
    const { templates, ...rest } = settings;
    expect(read.content).toMatchObject({ kind: "full", settings: rest, ...data });
    expect(read.content).toEqual({
      kind: "full",
      settings: { ...rest, templates: expect.any(Array) },
      ...data,
    });
    expect(templates[0]?.name).toBe("Full day routine");
  });

  it("reads a file from 0.1.0, which has no to-dos and few settings", () => {
    const { todos: _, ...old } = JSON.parse(file(full()));
    const read = readFile(
      JSON.stringify({ ...old, schemaVersion: 1, settings: { theme: "dark" } }),
    );
    expect(read).toMatchObject({
      ok: true,
      problems: [],
      content: { settings: { theme: "dark" }, todos: [], habits: data.habits },
    });
  });

  it("reads the accent of a file from before 0.11.0 as the colour of both themes", () => {
    const old = (settings: object) => {
      const read = readFile(
        JSON.stringify({ ...JSON.parse(file(full())), schemaVersion: 2, settings }),
      );
      if (!read.ok || read.content.kind !== "full") throw new Error("not read");
      return { settings: read.content.settings, problems: read.problems };
    };
    expect(old({ accent: "teal", look: "simple" })).toEqual({
      settings: { lightAccent: "#0f766e", darkAccent: "#4fd6c4" },
      problems: [],
    });
    expect(old({ accent: "indigo" }).settings).toEqual({});
    // A colour is six digits, and nothing that could carry a style along.
    const odd = old({ lightAccent: "#ABCDEF", darkAccent: "red;x:url(a)" });
    expect(odd.settings).toEqual({ lightAccent: "#abcdef" });
    expect(odd.problems).toHaveLength(1);
  });

  it("says plainly why a file cannot be used", () => {
    const error = (json: string) => {
      const read = readFile(json);
      return read.ok ? null : read.error;
    };
    expect(error("not json")).toMatch(/could not be read/);
    expect(error("[]")).toMatch(/not made by Habit Tracker/);
    expect(error('{"app":"other"}')).toMatch(/not made by Habit Tracker/);
    expect(error('{"app":"habit-tracker"}')).toMatch(/version is missing/);
    expect(error('{"app":"habit-tracker","schemaVersion":99}')).toMatch(/newer version/);
    expect(error('{"app":"habit-tracker","schemaVersion":2,"kind":"full"}')).toMatch(/habits are/);
    expect(error('{"app":"habit-tracker","schemaVersion":2,"kind":"template"}')).toMatch(/empty/);
  });

  it("leaves out what cannot be used, and counts it", () => {
    const read = tampered({
      sections: [section, { ...section, id: "s2", pageId: "gone" }],
      habits: [habit, { ...habit, id: "h2", sectionId: "s2" }, { ...habit, id: "h3", plan: [] }],
      entries: [
        entry,
        { ...entry, count: 1, doneAt: [T1] },
        { ...entry, habitId: "h2" },
        { ...entry, date: "2026-02-30" },
        null,
      ],
      settings: { theme: "neon", holdMs: 450 },
    });
    if (!read.ok) throw new Error(read.error);
    expect(read.problems).toEqual([
      "1 × section belongs to a page that is not in the file: is left out.",
      "1 × habit could not be read: is left out.",
      "1 × habit belongs to a section that is not in the file: is left out.",
      "2 × tick could not be read: is left out.",
      "1 × tick is in the file twice: is left out.",
      "1 × tick belongs to a habit that is not in the file: is left out.",
      "1 × setting has a value this version does not know: keeps its default.",
    ]);
    expect(read.content).toMatchObject({ habits: [{ id: "h" }], entries: [{ count: 1 }] });
    expect(read.content).toHaveProperty("settings", { holdMs: 450 });
  });

  it("says so when a value inside a record cannot be used", () => {
    const plan = habit.plan[0] as Habit["plan"][0];
    const read = tampered({
      habits: [
        { ...habit, plan: [{ ...plan, time: { kind: "at", time: "25:00" } }] },
        { ...habit, id: "h2", plan: [plan, { from: "soon" }] },
        { ...habit, id: "h3", plan: [{ ...plan, doseTimes: ["08:00", "late"] }] },
      ],
      notes: [{ ...data.notes[0], text: "x".repeat(150_000) }],
      settings: {
        dayParts: [{ id: "tea", name: "Tea", emoji: "", start: "16:00" }],
        templates: [{ name: "Mine", sections: [{ name: "A", habits: [{ name: 7 }] }] }],
        newHabit: { emoji: "", color: "beige", plan },
      },
    });
    const changed = "has something this app cannot use: that part is changed or left out.";
    expect(read).toMatchObject({
      problems: [
        `3 × habit ${changed}`,
        "1 × part of the day could not be read: is left out.",
        `1 × starting values for new habits ${changed}`,
        `1 × template ${changed}`,
        `1 × note ${changed}`,
      ],
    });
    const template = { name: "T", sections: [{ name: "A" }, { habits: [] }] };
    expect(
      readFile(JSON.stringify({ ...JSON.parse(file(full())), kind: "template", template })),
    ).toMatchObject({ ok: true, problems: [`1 × template ${changed}`] });
  });

  it("lets nothing strange through", () => {
    const read = tampered({
      pages: [
        { ...page, color: "url(//evil)", extra: { a: 1 }, order: "9", name: "x".repeat(999) },
      ],
      habits: [
        {
          ...habit,
          plan: [
            {
              from: "2026-11-01",
              days: [0, 9, "1"],
              doses: 1e9,
              points: -4,
              goal: { period: "week", target: 70 },
              time: { kind: "at", time: "25:00" },
            },
          ],
        },
      ],
    });
    if (!read.ok || read.content.kind !== "full") throw new Error("unreadable");
    const [p] = read.content.pages;
    expect(p).toMatchObject({ color: "green", order: 0 });
    expect(p).not.toHaveProperty("extra");
    expect(p?.name).toHaveLength(200);
    expect(read.content.habits[0]?.plan).toEqual([
      {
        from: "2026-11-01",
        days: [0],
        time: { kind: "anytime" },
        doses: 12,
        goal: { period: "week", target: 7 },
        points: 1,
      },
    ]);
  });
});

describe("merging", () => {
  const { dayParts } = DEFAULT_SETTINGS;
  const mine = { ...data, settings: { dayParts, templates: TEMPLATES.slice(0, 1), compares: [] } };
  const same = {
    settings: mine.settings,
    pages: [],
    sections: [],
    habits: [],
    entries: [],
    notes: [],
    todos: [],
  };

  it("changes nothing when the file holds what is here already", () => {
    expect(mergeData(mine, { ...data, settings: DEFAULT_SETTINGS })).toEqual({
      changes: same,
      added: 0,
      updated: 0,
    });
  });

  it("adds what is missing and takes the newer one of each pair", () => {
    const theirs = {
      ...mine,
      pages: [
        { ...page, name: "Newer", updatedAt: T2 },
        { ...page, id: "p2" },
      ],
      habits: [{ ...habit, name: "Older", updatedAt: "2020-01-01T00:00:00.000Z" }],
      entries: [{ ...entry, count: 1, updatedAt: T2 }],
    };
    const { changes, added, updated } = mergeData(mine, theirs);
    expect([added, updated]).toEqual([1, 2]);
    expect(changes.pages.map((p) => p.name)).toEqual(["Newer", "Daily"]);
    expect(changes.habits).toEqual([]);
    expect(changes.entries).toMatchObject([{ count: 1 }]);
  });

  it("keeps a habit on its section's page when the section moved", () => {
    const theirs = {
      ...mine,
      pages: [page, { ...page, id: "p2" }],
      sections: [{ ...section, pageId: "p2", updatedAt: T2 }],
    };
    const { changes } = mergeData(mine, theirs);
    expect(changes.habits).toMatchObject([{ id: "h", pageId: "p2" }]);
    // The page it left still has a place for a habit.
    expect(changes.sections).toMatchObject([
      { id: section.id, pageId: "p2" },
      { pageId: page.id, name: "General" },
    ]);
    const after = {
      ...mine,
      pages: theirs.pages,
      sections: changes.sections,
      habits: changes.habits,
    };
    expect(mergeData(after, theirs).changes).toEqual(same);
  });
});

it("merging: habits that come to an archived page are archived with it", () => {
  const settings = { dayParts: [], templates: [], compares: [] };
  const mine = { ...data, settings, pages: [{ ...page, archivedAt: "2026-12-08", updatedAt: T2 }] };
  const open = { ...habit, archivedAt: null, updatedAt: T2 };
  expect(mergeData(mine, { ...data, settings, habits: [open] }).changes.habits).toMatchObject([
    { id: "h", archivedAt: "2026-12-08", archivedWithPage: true },
  ]);
});

it("kept comparisons are read, checked and merged", () => {
  const one = { id: "c1", name: "Weeks", a: "week", b: "week-1", picks: ["p.x"], sameDays: true };
  const bad = [
    { ...one, id: "c2", a: "9999d-999" },
    { ...one, id: "c3", b: "soon" },
    { ...one, id: "c4", name: "" },
  ];
  const read = tampered({ settings: { compares: [one, ...bad] } });
  if (!read.ok || read.content.kind !== "full") throw new Error("not read");
  expect(read.content.settings.compares).toEqual([one]);
  expect(read.problems).toEqual(["3 × comparison could not be read: is left out."]);

  const own = { ...one, id: "mine", name: "Months", a: "month", b: "month-1" };
  const settings = { dayParts: [], templates: [], compares: [own] };
  const merged = mergeData(
    { ...data, settings },
    { ...data, settings: { ...settings, compares: [one, own] } },
  );
  expect(merged.changes.settings.compares).toEqual([own, one]);
});

it("importing settings keeps your own templates and parts of the day", () => {
  const [a, b] = TEMPLATES;
  if (!a || !b) throw new Error("no templates");
  const lunch = { id: "lunch", name: "Lunch", emoji: "", start: "12:00", end: "13:00" };
  const morning = { id: "morning", name: "Early", emoji: "", start: "05:00", end: "08:00" };
  const own = {
    ...DEFAULT_SETTINGS,
    dayParts: [lunch, { ...morning, name: "Mine" }],
    templates: [a],
  };
  const patch = importedSettings(own, { theme: "dark", dayParts: [morning], templates: [b] });
  expect(patch).toEqual({ theme: "dark", dayParts: [morning, lunch], templates: [b, a] });
  expect(importedSettings(own, { theme: "dark" })).toEqual({ theme: "dark" });
});

describe("a page as a template", () => {
  it("keeps sections, plans and hours, without archived habits", () => {
    const open: Habit = {
      ...habit,
      id: "h2",
      archivedAt: null,
      plan: [{ ...(habit.plan[0] as Habit["plan"][0]), time: { kind: "part", partId: "mine" } }],
    };
    const parts = [{ id: "mine", name: "Tea", emoji: "", start: "16:00", end: "17:00" }];
    const t = toTemplate(
      page,
      [section],
      [habit, open],
      (h) => h.plan[0] as Habit["plan"][0],
      parts,
    );
    expect(t.sections[0]).toMatchObject({
      name: "सुबह",
      defaults: { time: { kind: "part", partId: "morning" } },
      habits: [
        {
          name: "Metformin",
          plan: { time: { kind: "window", start: "16:00", end: "17:00" }, points: 3 },
        },
      ],
    });
    const read = readFile(file({ kind: "template", template: t }));
    expect(read).toMatchObject({ ok: true, content: { template: { name: "Daily" } } });
  });

  it("names its file in any script", () => {
    expect(templateFileName("Gym & cardio")).toBe("habits-template-gym-cardio.json");
    expect(templateFileName("दिनचर्या")).toBe("habits-template-दिनचर्या.json");
    expect(templateFileName("🏋️")).toBe("habits-template-page.json");
  });
});

it("every setting's default is one of the values it offers", () => {
  for (const f of SETTING_FIELDS)
    if (f.kind === "choice" || f.kind === "number")
      expect(f.options.map(([v]) => v)).toContain(DEFAULT_SETTINGS[f.key]);
  const described = new Set<string>([
    ...SETTING_FIELDS.map((f) => f.key),
    ...["dayParts", "newHabit", "templates", "compares"],
  ]);
  expect(described).toEqual(new Set(Object.keys(DEFAULT_SETTINGS)));
});
