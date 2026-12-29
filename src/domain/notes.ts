import { periodStart, type Scope } from "./dates";
import type { Note } from "./types";

/** Devanagari letters such as ढ़ can be typed as one character or two: compare one form. */
const plain = (text: string) => text.normalize("NFC").toLocaleLowerCase();

/** Notes that match the scope and every word typed, newest period first. */
export function findNotes(notes: Note[], scope: Scope | "all", query: string): Note[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return notes
    .filter((n) => scope === "all" || n.scope === scope)
    .filter((n) => {
      const text = plain(n.text);
      return words.every((w) => text.includes(w));
    })
    .sort(
      (a, b) =>
        periodStart(b.scope, b.key).localeCompare(periodStart(a.scope, a.key)) ||
        b.createdAt.localeCompare(a.createdAt),
    );
}
