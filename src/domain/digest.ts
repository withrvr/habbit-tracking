import type { Change } from "./analysis";

/** The words of a notification. The numbers come from the same functions as every screen. */

export interface Words {
  title: string;
  body: string;
}

interface Result {
  done: number;
  planned: number;
  percent: number | null;
}

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const arrow = { up: "▲", down: "▼", same: "=", none: "" };

/** "15/21 (71%) ▲ 8 pp vs Tue". */
function result(r: Result, change: Change, than: string): string {
  if (r.percent === null) return "nothing planned";
  const by = Math.abs(change.by);
  const more =
    change.way === "none"
      ? ""
      : change.way === "same"
        ? `, the same as ${than}`
        : ` ${arrow[change.way]} ${by} pp vs ${than}`;
  return `${r.done}/${r.planned} (${r.percent}%)${more}`;
}

const names = (list: string[], most: number) =>
  list.length > most
    ? `${list.slice(0, most).join(", ")} and ${list.length - most} more`
    : list.join(", ");

export function morningWords(d: {
  planned: number;
  pages: number;
  /** "Wake 06:00". */
  first: string | null;
  todos: number;
  yesterday: Result;
  change: Change;
  than: string;
  /** "Gym 12". */
  streaks: string[];
}): Words {
  return {
    title: "☀️ Good morning",
    body: [
      d.planned === 0
        ? "Today: nothing planned."
        : `Today: ${many(d.planned, "habit")}${d.pages > 1 ? ` on ${d.pages} pages` : ""}${d.first ? `, first: ${d.first}` : ""}.`,
      d.todos > 0 && `${many(d.todos, "to-do")}.`,
      d.yesterday.planned > 0 && `Yesterday: ${result(d.yesterday, d.change, d.than)}.`,
      d.streaks.length > 0 && `🔥 ${names(d.streaks, 2)}`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export function eveningWords(d: {
  today: Result;
  change: Change;
  than: string;
  open: string[];
  /** "Gym (12)". */
  atRisk: string[];
}): Words {
  return {
    title: "🌙 Your day",
    body: [
      `Today: ${result(d.today, d.change, d.than)}.`,
      d.today.planned > 0 &&
        (d.open.length > 0 ? `Open: ${names(d.open, 3)}.` : "Everything done."),
      d.atRisk.length > 0 && `🔥 at risk: ${names(d.atRisk, 2)}`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}
