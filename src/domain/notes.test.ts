import { expect, it } from "vitest";
import { findNotes } from "./notes";
import type { Note } from "./types";

const note = (scope: Note["scope"], key: string, text: string, createdAt = "1"): Note => ({
  id: `${key}${text}`,
  scope,
  key,
  text,
  createdAt,
  updatedAt: createdAt,
});

const NOTES = [
  note("month", "2026-12", "Sleep by 23:00"),
  note("day", "2026-12-09", "Late coffee", "1"),
  note("day", "2026-12-09", "चलना अच्छा रहा", "2"),
  note("week", "2026-W50", "Four gym days"),
];
const texts = (list: Note[]) => list.map((n) => n.text);

it("lists the newest period first, whatever its kind", () => {
  expect(texts(findNotes(NOTES, "all", ""))).toEqual([
    "चलना अच्छा रहा",
    "Late coffee",
    "Four gym days",
    "Sleep by 23:00",
  ]);
});

it("matches every word in any order and script", () => {
  expect(texts(findNotes(NOTES, "all", "DAYS four"))).toEqual(["Four gym days"]);
  expect(texts(findNotes(NOTES, "day", "अच्छा"))).toEqual(["चलना अच्छा रहा"]);
  const typed = [note("day", "2026-12-09", "\u092a\u0922\u093c\u0928\u093e")]; // ढ with a separate dot
  expect(findNotes(typed, "all", "\u092a\u095d\u0928\u093e")).toHaveLength(1);
  expect(findNotes(NOTES, "month", "coffee")).toEqual([]);
});
