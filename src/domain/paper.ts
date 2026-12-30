import { cellState } from "./cells";
import type { GetEntry } from "./goals";
import { isPlannedOn, planOn } from "./plan";
import type { Habit, ISODate } from "./types";

/** Millimetres of A4 inside its margins, and what is on every sheet besides the rows. */
const SHEET = {
  month: { height: 189, fixed: 9 + 8 + 24.5 },
  week: { height: 276, fixed: 9 + 8 },
};
const ROW = { full: 6.4, least: 4.6 };
const NOTES = { title: 9, line: 7, most: 5 };

/**
 * How high the rows are, and how many lines there are to write notes on, so that a list of
 * ordinary length stays on one sheet. `text` is the height of the notes there are already.
 */
export function fitPaper(
  scope: "month" | "week",
  rows: number,
  text: number | null,
): { row: number; lines: number } {
  const { height, fixed } = SHEET[scope];
  const free = height - fixed;
  const notes = NOTES.title + (text ?? NOTES.line);
  // One more for the score of each day.
  const needed = (free - notes) / (rows + 1);
  // Too long for one sheet: it goes on over the page at its full height.
  if (needed < ROW.least) return { row: ROW.full, lines: text === null ? NOTES.most : 0 };
  const row = Math.min(ROW.full, Math.floor(needed * 100) / 100);
  if (text !== null) return { row, lines: 0 };
  const left = free - row * (rows + 1) - NOTES.title;
  return { row, lines: Math.min(NOTES.most, Math.floor(left / NOTES.line)) };
}

/** What stands in a square of a printed sheet (PRODUCT §18). */
export interface PaperCell {
  /** Nothing to do there: printed grey. */
  off: boolean;
  /** "✓", "1/2", "–" or nothing. */
  mark: string;
}

/** A square with what was done, or an empty one to fill in by hand. */
export function paperCell(
  habit: Habit,
  date: ISODate,
  data: { today: ISODate; getEntry: GetEntry } | null,
): PaperCell {
  if (!data) return { off: !isPlannedOn(habit, date), mark: "" };
  const state = cellState(habit, date, data.today, data.getEntry);
  const off = state === "none" || state === "rest";
  if (state === "done" || state === "extra") return { off, mark: "✓" };
  if (state === "skipped") return { off, mark: "–" };
  if (state === "part") {
    const count = data.getEntry(habit.id, date)?.count ?? 0;
    return { off, mark: `${count}/${planOn(habit, date).doses}` };
  }
  return { off, mark: "" };
}
