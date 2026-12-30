import { type Change, change, goalHits, inScope, type Pick } from "../domain/analysis";
import { addDays, formatShort } from "../domain/dates";
import { datesIn, type RangeKey, resolveRange, shiftRange } from "../domain/ranges";
import { bestIn, streakWords } from "../domain/streaks";
import type { Habit, ISODate } from "../domain/types";
import { allInOrder, getEntry, habits, pages, today } from "./app";
import { figures, pastDays, sidesOf } from "./figures";
import { score, streak } from "./scores";

/** What stands on a picture to share (PRODUCT §18). `ui/drawCard.ts` only draws it. */
export interface Card {
  title: string;
  /** The dates, and which pages when not all of them. */
  sub: string;
  hero:
    | { kind: "ring"; percent: number | null; text: string; change: Change }
    | { kind: "versus"; now: Side; was: Side; change: Change }
    | { kind: "streak"; emoji: string; count: number; text: string };
  facts: { name: string; value: string }[];
  /** A square for each day; null when nothing was planned, undefined for days to come. */
  days?: { date: ISODate; percent: number | null | undefined }[];
  rows: { title: string; list: { name: string; now: number; was?: number | null }[] } | null;
}

interface Side {
  name: string;
  /** Empty when the name says it already. */
  dates: string;
  percent: number | null;
}

/** Whose names may be read by others: with `false`, pages take the place of habits. */
export interface CardOptions {
  picks: Pick[];
  scope: string;
  habitNames: boolean;
}

interface Group {
  name: string;
  list: Habit[];
}

function groupsOf(list: Habit[], habitNames: boolean): Group[] {
  const inside = new Set(list);
  if (habitNames)
    return allInOrder.value
      .filter((h) => inside.has(h))
      .map((h) => ({ name: `${h.emoji} ${h.name}`.trim(), list: [h] }));
  return pages.value
    .toSorted((a, b) => a.order - b.order)
    .map((p) => ({
      name: `${p.emoji} ${p.name}`.trim(),
      list: list.filter((h) => h.pageId === p.id),
    }))
    .filter((g) => g.list.length > 0);
}

const joined = (...parts: string[]) => parts.filter(Boolean).join(" · ");

/** How a week, a month or any range went. */
export function summaryCard(key: RangeKey, { picks, scope, habitNames }: CardOptions): Card | null {
  const range = resolveRange(key, today.value);
  if (!range) return null;
  const list = inScope(habits.value, picks);
  const past = pastDays(key, list);
  const mine = figures(list, past);
  const was = score(list, pastDays(shiftRange(key, -1), list));
  const [first, end] = [past[0], past.at(-1)];
  if (!first || !end) return null;
  const DAYS = { day: 1, week: 7, month: 30 };
  const run = list
    .map((h) => bestIn(h, first, end, today.value, getEntry))
    .reduce((a, b) => (b.best * DAYS[b.unit] > a.best * DAYS[a.unit] ? b : a));
  const known = new Set(past);
  const rows = groupsOf(list, habitNames)
    .flatMap((g) => {
      const { percent } = score(g.list, past);
      return percent === null ? [] : [{ name: g.name, now: percent }];
    })
    .sort((a, b) => b.now - a.now);
  return {
    // "This month" means nothing to whoever gets the picture next year.
    title: range.dates,
    sub: scope,
    hero: {
      kind: "ring",
      percent: mine.score.percent,
      text: `${mine.score.done} of ${mine.score.planned}`,
      change: change(mine.score.percent, was.percent),
    },
    facts: [
      { name: "Perfect days", value: `${mine.perfect} of ${past.length}` },
      ...(mine.onTime.percent === null
        ? []
        : [{ name: "On time", value: `${mine.onTime.percent}%` }]),
      ...(run.best > 1
        ? [{ name: "Longest streak", value: `🔥 ${streakWords(run.best, run.unit)}` }]
        : []),
    ],
    days: datesIn(range).map((date) => ({
      date,
      percent: known.has(date) ? score(list, [date]).percent : undefined,
    })),
    rows: rows.length > 0 ? { title: habitNames ? "Habits" : "Pages", list: rows } : null,
  };
}

/** Two stretches of time side by side, with what changed most. */
export function compareCard(
  a: RangeKey,
  b: RangeKey,
  sameDays: boolean,
  { picks, scope, habitNames }: CardOptions,
): Card | null {
  const sides = sidesOf(a, b, sameDays);
  if (!sides) return null;
  const { mine, theirs, names, dates, cut } = sides;
  const side = (i: 0 | 1) => ({ name: names[i], dates: dates[i] === names[i] ? "" : dates[i] });
  const list = inScope(habits.value, picks);
  if (list.length === 0) return null;
  const [x, y] = [figures(list, mine), figures(list, theirs)];
  const rows = groupsOf(list, habitNames)
    .flatMap((g) => {
      const [now, was] = [score(g.list, mine).percent, score(g.list, theirs).percent];
      return now === null ? [] : [{ name: g.name, now, was }];
    })
    .sort((p, q) => Math.abs(q.now - (q.was ?? q.now)) - Math.abs(p.now - (p.was ?? p.now)));
  return {
    title: `${names[0]} vs ${names[1]}`,
    sub: joined(cut ? "Same number of days" : "", scope),
    hero: {
      kind: "versus",
      now: { ...side(0), percent: x.score.percent },
      was: { ...side(1), percent: y.score.percent },
      change: change(x.score.percent, y.score.percent),
    },
    facts: [
      { name: "Done", value: `${x.score.done} vs ${y.score.done}` },
      { name: "Perfect days", value: `${x.perfect} vs ${y.perfect}` },
      ...(x.onTime.percent === null || y.onTime.percent === null
        ? []
        : [{ name: "On time", value: `${x.onTime.percent}% vs ${y.onTime.percent}%` }]),
    ],
    rows:
      rows.length > 0 ? { title: habitNames ? "What changed most" : "Pages", list: rows } : null,
  };
}

/** A habit's current run. */
export function streakCard(id: string, habitNames: boolean): Card | null {
  const habit = habits.value.find((h) => h.id === id);
  if (!habit) return null;
  const now = today.value;
  const run = streak(habit, now);
  const since = run.current > 0 ? run.runs.at(-1)?.start : undefined;
  const past = pastDays("365d", [habit]);
  const hits = goalHits(habit, past, now, getEntry);
  const last = datesIn({ from: addDays(now, -34), to: now });
  return {
    title: habitNames ? habit.name : "My streak",
    sub: since ? `Since ${formatShort(since)}` : "",
    hero: {
      kind: "streak",
      emoji: habitNames ? habit.emoji : "",
      count: run.current,
      text: `${streakWords(run.current, run.unit).replace(/^\d+ /, "")} in a row`,
    },
    facts: [
      { name: "Best", value: streakWords(run.best, run.unit) },
      {
        name: past.length < 365 ? "Goal reached" : "Last 365 days",
        value: `${hits.met} of ${hits.total}`,
      },
    ],
    days: last.map((date) => ({
      date,
      percent: date < habit.startDate ? undefined : score([habit], [date]).percent,
    })),
    rows: null,
  };
}

/** The same as the picture, for someone who cannot see it. */
export function cardText(card: Card): string {
  const { hero } = card;
  const say = (n: number | null) => (n === null ? "nothing planned" : `${n}%`);
  const main =
    hero.kind === "ring"
      ? `${say(hero.percent)}, ${hero.text} done`
      : hero.kind === "versus"
        ? `${hero.now.name} ${say(hero.now.percent)}, ${hero.was.name} ${say(hero.was.percent)}`
        : `${hero.count} ${hero.text}`;
  return [card.title, card.sub, main, ...card.facts.map((f) => `${f.name}: ${f.value}`)]
    .filter(Boolean)
    .join(". ");
}
