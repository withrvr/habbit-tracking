import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readFile } from "../src/domain/import.ts";
import { showcaseData } from "./showcase-data.ts";

describe("the two years of example data", () => {
  const read = readFile(readFileSync("examples/two-years.json", "utf8"));
  if (!read.ok || read.content.kind !== "full")
    throw new Error("examples/two-years.json cannot be read");
  const { habits, pages, sections, entries, notes, todos } = read.content;

  it("imports without a single problem", () => {
    expect(read.problems).toEqual([]);
    expect([pages.length, habits.length]).toEqual([4, 15]);
    expect(entries.length).toBeGreaterThan(4000);
    expect(todos.length).toBeGreaterThan(0);
  });

  it("goes back two whole years", () => {
    const dates = entries.map((e) => e.date).sort();
    expect(dates.at(-1)).toBe("2026-12-31");
    expect(dates[0]?.slice(0, 7)).toBe("2025-01");
    const months = new Set(dates.map((d) => d.slice(0, 7)));
    expect(months.size).toBe(24);
  });

  it("belongs together: every tick has a habit, every habit a section and a page", () => {
    const ids = (list: { id: string }[]) => new Set(list.map((x) => x.id));
    const [h, s, p] = [ids(habits), ids(sections), ids(pages)];
    expect(entries.filter((e) => !h.has(e.habitId))).toEqual([]);
    expect(habits.filter((x) => !s.has(x.sectionId))).toEqual([]);
    expect(sections.filter((x) => !p.has(x.pageId))).toEqual([]);
  });

  it("never says the same thing twice in its notes", () => {
    expect(new Set(notes.map((n) => n.text)).size).toBe(notes.length);
  });

  it("is made the same way every time, for any day", () => {
    expect(showcaseData("2026-12-31")).toEqual(showcaseData("2026-12-31"));
    expect(showcaseData("2027-03-01").entries.some((e) => e.date === "2027-03-01")).toBe(true);
  });
});
