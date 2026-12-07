import { describe, expect, it } from "vitest";
import { cleanName, lastGrapheme, newHabit } from "./factory";
import { habitCount, TEMPLATES } from "./templates";

describe("factory", () => {
  it("keeps one whole emoji or Devanagari letter, the last one typed", () => {
    expect(lastGrapheme("🙂🏋️‍♀️")).toBe("🏋️‍♀️"); // a new emoji replaces the old one
    expect(lastGrapheme("👨‍👩‍👧")).toBe("👨‍👩‍👧");
    expect(lastGrapheme("क्ष")).toBe("क्ष"); // the conjunct stays whole
    expect(lastGrapheme("  ")).toBe("");
  });

  it("cleans names without touching their script", () => {
    expect(cleanName("  Book   reading ")).toBe("Book reading");
    expect(cleanName("पानी  पीना")).toBe("पानी पीना");
  });

  it("creates a habit planned every day from its start date", () => {
    const h = newHabit(
      {
        pageId: "p",
        sectionId: "s",
        name: "Walk",
        emoji: "🚶",
        color: "green",
        order: 0,
        startDate: "2026-12-07",
      },
      "2026-12-07T06:00:00.000Z",
    );
    expect(h.plan).toHaveLength(1);
    expect(h.plan[0]?.from).toBe("2026-12-07");
    expect(h.plan[0]?.days).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(h.archivedAt).toBeNull();
  });
});

describe("templates", () => {
  it("have unique ids and at least one section each", () => {
    const ids = TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TEMPLATES) expect(t.sections.length).toBeGreaterThan(0);
  });

  it("include the full day routine with 20 habits", () => {
    const full = TEMPLATES.find((t) => t.id === "full-day");
    expect(full && habitCount(full)).toBe(20);
  });
});
