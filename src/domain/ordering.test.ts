import { describe, expect, it } from "vitest";
import { newHabit, newPage, newSection } from "./factory";
import {
  dissolveSection,
  habitsIn,
  insertSection,
  placeHabit,
  placeSection,
  type StructureChange,
  sectionsIn,
  splitSection,
  stepHabit,
  stepPage,
  stepSection,
} from "./ordering";
import type { Habit, Section } from "./types";

const NOW = "2026-12-07T06:00:00.000Z";

/** "am:wake,coffee pm:read" on page `p`: sections and habits named by their ids. */
function build(text: string, pageId = "p") {
  const sections: Section[] = [];
  const habits: Habit[] = [];
  for (const [order, part] of text.split(" ").entries()) {
    const [id = "", list = ""] = part.split(":");
    sections.push({ ...newSection({ pageId, name: id, emoji: "", order }, NOW), id });
    for (const [i, h] of list.split(",").filter(Boolean).entries()) {
      const fields = { pageId, sectionId: id, name: h, emoji: "", color: "green", order: i };
      habits.push({ ...newHabit({ ...fields, startDate: "2026-12-01" }, NOW), id: h });
    }
  }
  return { sections, habits };
}

const patch = <T extends { id: string }>(all: T[], changed: T[]) => [
  ...all.filter((a) => !changed.some((c) => c.id === a.id)),
  ...changed,
];

/** The page as text again, after `change`. */
function show(
  s: { sections: Section[]; habits: Habit[] },
  change: Partial<StructureChange> = {},
  pageId = "p",
) {
  const sections = patch(s.sections, change.sections ?? []).filter(
    (x) => x.id !== change.removedSectionId,
  );
  const habits = patch(s.habits, change.habits ?? []);
  return sectionsIn(sections, pageId)
    .map((x) => {
      const inside = habitsIn(habits, x.id);
      expect(inside.every((h) => h.pageId === pageId)).toBe(true);
      return `${x.id}:${inside.map((h) => h.id)}`;
    })
    .join(" ");
}

const section = (s: { sections: Section[] }, id: string) => {
  const found = s.sections.find((x) => x.id === id);
  if (!found) throw new Error(id);
  return found;
};

describe("moving habits", () => {
  it("reorders inside a section", () => {
    const s = build("am:a,b,c");
    const am = section(s, "am");
    expect(show(s, { habits: placeHabit(s.habits, "c", am, "a", NOW) })).toBe("am:c,a,b");
    expect(show(s, { habits: placeHabit(s.habits, "a", am, null, NOW) })).toBe("am:b,c,a");
    expect(placeHabit(s.habits, "a", am, "a", NOW)).toEqual([]);
    expect(placeHabit(s.habits, "c", am, null, NOW)).toEqual([]); // already last
  });

  it("makes a habit belong to the section, and page, it is dropped in", () => {
    const s = build("am:a,b pm:c");
    const other = build("gym:x", "q");
    expect(show(s, { habits: placeHabit(s.habits, "a", section(s, "pm"), "c", NOW) })).toBe(
      "am:b pm:a,c",
    );
    const both = {
      sections: [...s.sections, ...other.sections],
      habits: [...s.habits, ...other.habits],
    };
    const habits = placeHabit(both.habits, "a", section(both, "gym"), null, NOW);
    expect(show(both, { habits }, "q")).toBe("gym:x,a");
    expect(show(both, { habits })).toBe("am:b pm:c");
  });

  it("steps across section edges and stops at the ends of the page", () => {
    const s = build("am:a,b empty: pm:c");
    const step = (id: string, d: -1 | 1) =>
      show(s, { habits: stepHabit(s.habits, s.sections, id, d, NOW) });
    expect(step("a", 1)).toBe("am:b,a empty: pm:c");
    expect(step("b", -1)).toBe("am:b,a empty: pm:c");
    expect(step("b", 1)).toBe("am:a empty:b pm:c");
    expect(step("c", -1)).toBe("am:a,b empty:c pm:");
    expect(stepHabit(s.habits, s.sections, "a", -1, NOW)).toEqual([]);
    expect(stepHabit(s.habits, s.sections, "c", 1, NOW)).toEqual([]);
  });

  it("steps over archived habits, which cannot be seen", () => {
    const s = build("am:a,hidden,b");
    s.habits = s.habits.map((h) => (h.id === "hidden" ? { ...h, archivedAt: "2026-12-05" } : h));
    const next = patch(s.habits, stepHabit(s.habits, s.sections, "b", -1, NOW));
    expect(
      habitsIn(next, "am")
        .filter((h) => !h.archivedAt)
        .map((h) => h.id),
    ).toEqual(["b", "a"]);
  });
});

describe("steps on a day when some habits rest", () => {
  const resting =
    (...ids: string[]) =>
    (h: Habit) =>
      !ids.includes(h.id);

  it("passes over habits and sections that are not on screen", () => {
    const s = build("am:a,x,b mid:y pm:c");
    const step = (id: string, d: -1 | 1) =>
      show(s, { habits: stepHabit(s.habits, s.sections, id, d, NOW, resting("x", "y")) });
    expect(step("b", -1)).toBe("am:b,a,x mid:y pm:c");
    expect(step("b", 1)).toBe("am:a,x mid:y pm:b,c");
    const moved = stepSection(s.sections, s.habits, "pm", -1, NOW, resting("x", "y"));
    expect(show(s, { sections: moved, habits: [] })).toBe("pm:c am:a,x,b mid:y");
  });
});

describe("moving sections", () => {
  it("moves a section with its habits", () => {
    const s = build("am:a noon:b pm:c");
    expect(show(s, placeSection(s.sections, s.habits, "pm", "p", "am", NOW))).toBe(
      "pm:c am:a noon:b",
    );
    expect(show(s, { sections: stepSection(s.sections, s.habits, "am", 1, NOW) })).toBe(
      "noon:b am:a pm:c",
    );
    expect(show(s, { sections: stepSection(s.sections, s.habits, "pm", -1, NOW) })).toBe(
      "am:a pm:c noon:b",
    );
    expect(stepSection(s.sections, s.habits, "am", -1, NOW)).toEqual([]);
  });

  it("takes its habits to another page, but never a page's last section", () => {
    const a = build("am:a pm:b");
    const b = build("gym:x", "q");
    const all = { sections: [...a.sections, ...b.sections], habits: [...a.habits, ...b.habits] };
    const change = placeSection(all.sections, all.habits, "am", "q", "gym", NOW);
    expect(show(all, change, "q")).toBe("am:a gym:x");
    expect(show(all, change)).toBe("pm:b");
    expect(placeSection(all.sections, all.habits, "gym", "p", null, NOW)).toEqual({
      sections: [],
      habits: [],
    });
  });
});

describe("dividing and deleting sections", () => {
  const created = {
    ...newSection({ pageId: "p", name: "new", emoji: "", order: 0 }, NOW),
    id: "new",
  };

  it("starts a new section at a habit", () => {
    const s = build("am:a,b,c pm:d");
    expect(show(s, splitSection(s.sections, s.habits, "b", created, NOW))).toBe(
      "am:a new:b,c pm:d",
    );
    expect(show(s, splitSection(s.sections, s.habits, "a", created, NOW))).toBe(
      "am: new:a,b,c pm:d",
    );
  });

  it("adds a section below another one, or at the end", () => {
    const s = build("am:a pm:d");
    expect(show(s, { sections: insertSection(s.sections, created, "am", NOW) })).toBe(
      "am:a new: pm:d",
    );
    expect(show(s, { sections: insertSection(s.sections, created, null, NOW) })).toBe(
      "am:a pm:d new:",
    );
  });

  it("moves the habits up, or down from the first section, when deleting", () => {
    const s = build("am:a,b pm:c,d");
    const del = (id: string) => dissolveSection(s.sections, s.habits, id, NOW) ?? {};
    expect(show(s, del("pm"))).toBe("am:a,b,c,d");
    expect(show(s, del("am"))).toBe("pm:a,b,c,d");
    const only = build("am:a");
    expect(dissolveSection(only.sections, only.habits, "am", NOW)).toBeNull();
  });
});

describe("ordering pages", () => {
  it("steps over archived pages", () => {
    const page = (id: string, order: number, archivedAt: string | null = null) => ({
      ...newPage({ name: id, emoji: "", color: "green", order }, NOW),
      id,
      archivedAt,
    });
    const pages = [page("a", 0), page("old", 1, "2026-12-01"), page("b", 2)];
    const order = (changed: typeof pages) =>
      patch(pages, changed)
        .filter((p) => !p.archivedAt)
        .sort((x, y) => x.order - y.order)
        .map((p) => p.id);
    expect(order(stepPage(pages, "b", -1, NOW))).toEqual(["b", "a"]);
    expect(order(stepPage(pages, "a", 1, NOW))).toEqual(["b", "a"]);
    expect(stepPage(pages, "a", -1, NOW)).toEqual([]);
  });
});
