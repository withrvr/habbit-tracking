import { groupBy } from "../../domain/group";
import "../../styles/charts.css";
import { useState } from "preact/hooks";
import { compareHash, dayHash, go, habitHash, statsHash, summaryHash } from "../../app/router";
import { type Change, change, inScope, type Pick } from "../../domain/analysis";
import { addDays, later } from "../../domain/dates";
import { type DateRange, datesIn, type RangeKey, shiftRange } from "../../domain/ranges";
import type { Streak } from "../../domain/streaks";
import type { Habit, ISODate, Page } from "../../domain/types";
import { habits, pages, sectionsByPage, today } from "../../state/app";
import { figures, pastDays } from "../../state/figures";
import { goodDays, score, streak } from "../../state/scores";
import { Bars } from "../../ui/charts/Bars";
import { ChartCard } from "../../ui/charts/ChartCard";
import { Heatmap } from "../../ui/charts/Heatmap";
import { Icon } from "../../ui/Icon";
import { FirstStart } from "../today/FirstStart";
import { ChangeMark } from "./ChangeMark";
import { PeriodBars, ScoreChart, Switcher, WeekdayBars } from "./charts";
import { RangeBar, rangeOr, ScopeButton } from "./Filters";
import { BigBar, type Tile, Tiles } from "./Tiles";
import { type Column, STREAK_COLUMN, Tree } from "./Tree";
import { pct } from "./words";

/** How the day goes over time (PRODUCT §13). */
export default function Stats(props: { range: string; picks: Pick[] }) {
  const { picks } = props;
  const { key, range } = rangeOr(props.range, "30d");
  if (habits.value.length === 0) return <FirstStart />;
  const list = inScope(habits.value, picks);
  const now = today.value;
  const show = (nextRange: RangeKey, nextPicks: Pick[]) =>
    go(statsHash(nextRange, nextPicks), true);
  const past = pastDays(key, list);
  const before = pastDays(shiftRange(key, -1), list);
  const first = list.map((h) => h.startDate).sort()[0] ?? now;
  // A chart starts with the first habit, and shows the plan up to the end of the range.
  const charted = datesIn({ from: later(range.from, first), to: range.to });

  return (
    <div class="stats-view">
      <header class="sub-head">
        <h1 class="page-heading">Stats</h1>
        <a class="icon-btn" aria-label="Share a picture" href={summaryHash(key, picks)}>
          <Icon name="share" />
        </a>
        <a class="btn btn-small" href={compareHash("week", "week-1", picks)}>
          <Icon name="compare" size={16} /> Compare
        </a>
      </header>
      <div class="filters">
        <RangeBar label="Range" value={key} onChange={(k) => show(k, picks)} />
        <ScopeButton picks={picks} onChange={(p) => show(key, p)} />
      </div>
      {past.length === 0 ? (
        <p class="empty muted">
          Nothing was tracked {picks.length > 0 ? "here " : ""}in {range.dates}.
        </p>
      ) : (
        <>
          <Dashboard list={list} past={past} before={before} range={range} />
          <ScoreChart habits={list} dates={charted} name={range.name.toLowerCase()} />
          <SideBySide list={list} past={past} range={key} />
          <Breakdown list={list} past={past} before={before} range={key} />
          <PeriodBars habits={list} end={past.at(-1) ?? now} />
          <WeekdayBars habits={list} dates={past} />
          <YearMap habits={list} end={past.at(-1) ?? now} onPick={(d) => go(dayHash(d, now))} />
        </>
      )}
    </div>
  );
}

interface Spans {
  list: Habit[];
  past: ISODate[];
  before: ISODate[];
}

/** "▲ 9 pp vs last week". */
const since = (c: Change, than: string, pp = true) =>
  c.way === "none" ? null : (
    <>
      <ChangeMark change={c} pp={pp} short /> vs {than}
    </>
  );

function Dashboard({ list, past, before, range }: Spans & { range: DateRange }) {
  const now = today.value;
  const at = (key: RangeKey) => score(list, pastDays(key, list)).percent;
  const day = (d: ISODate) => score(list, [d]).percent;
  const streakNow = goodDays(now, list);
  const mine = figures(list, past);
  const was = figures(list, before);
  // Days are counted against as many days of the range before.
  const wasPerfect = figures(list, before.slice(0, past.length)).perfect;
  // The week and the month are there already when one of them is the range.
  const bars: [string, number | null, Change, string][] = [
    ["This week", at("week"), change(at("week"), at("week-1")), "last week"],
    ["This month", at("month"), change(at("month"), at("month-1")), "last month"],
  ];
  if (!bars.some(([name]) => name === range.name))
    bars.push([
      range.name,
      mine.score.percent,
      change(mine.score.percent, was.score.percent),
      "the time before",
    ]);
  const tiles: Tile[] = [
    {
      name: "Today",
      value: pct(day(now)),
      note: since(change(day(now), day(addDays(now, -1))), "yesterday"),
    },
    {
      name: "Good days in a row",
      value: `🔥 ${streakNow}`,
      note: streakNow === 0 ? "Starts with the next good day" : null,
    },
    {
      name: "Perfect days",
      value: `${mine.perfect} of ${past.length}`,
      note: before.length > 0 && since(change(mine.perfect, wasPerfect), "the time before", false),
    },
    {
      name: "On time",
      value: pct(mine.onTime.percent),
      note:
        mine.onTime.percent === null
          ? "Counts habits with a time"
          : since(change(mine.onTime.percent, was.onTime.percent), "the time before"),
    },
  ];
  return (
    <>
      <div class="big-bars">
        {bars.map(([name, percent, diff, than]) => (
          <BigBar key={name} percent={percent}>
            <strong>{name}</strong> {since(diff, than)}
          </BigBar>
        ))}
      </div>
      <Tiles list={tiles} />
    </>
  );
}

interface Row {
  planned: number;
  done: number;
  percent: number | null;
  change: Change;
  streak: Streak | null;
}

const COLUMNS: Column<Row>[] = [
  { title: "Done", cell: (r) => `${r.done}/${r.planned}`, value: (r) => r.done },
  { title: "%", name: "percent", cell: (r) => pct(r.percent), value: (r) => r.percent },
  {
    title: "Change",
    cell: (r) => <ChangeMark change={r.change} pp short />,
    value: (r) => (r.change.way === "none" ? null : r.change.by),
  },
  STREAK_COLUMN,
];

function Breakdown({ list, past, before, range }: Spans & { range: RangeKey }) {
  const end = past.at(-1) ?? today.value;
  return (
    <Tree
      title="Page by page"
      habits={list}
      columns={COLUMNS}
      habitHref={(h) => habitHash(h.id, range)}
      measure={(some, habit) => {
        const s = score(some, past);
        const old = score(some, before);
        if (s.planned + s.done + s.bonus + old.planned === 0) return null;
        return {
          planned: s.planned,
          done: s.done,
          percent: s.percent,
          change: change(s.percent, old.percent),
          streak: habit ? streak(habit, end) : null,
        };
      }}
    />
  );
}

type Group = "habits" | "pages";

/** The best first: every habit, or every page (the sections of the only one). */
function SideBySide({ list, past, range }: Omit<Spans, "before"> & { range: RangeKey }) {
  const [by, setBy] = useState<Group>("habits");
  const name = (x: { emoji: string; name: string }) => `${x.emoji} ${x.name}`.trim();
  const inPage = (p: Page) => list.filter((h) => h.pageId === p.id);
  const used = pages.value.filter((p) => inPage(p).length > 0).sort((p, q) => p.order - q.order);
  const [only] = used;
  const groups =
    by === "habits"
      ? list.map((h) => ({ id: h.id, name: name(h), habits: [h], href: habitHash(h.id, range) }))
      : used.length === 1 && only
        ? (sectionsByPage.value.get(only.id) ?? []).map((s) => ({
            id: s.id,
            name: name(s),
            habits: list.filter((h) => h.sectionId === s.id),
          }))
        : used.map((p) => ({ id: p.id, name: name(p), habits: inPage(p) }));
  const rows = groups
    .map((g) => ({ ...g, now: score(g.habits, past).percent }))
    .filter((g) => g.now !== null)
    .sort((a, b) => (by === "habits" ? (b.now ?? 0) - (a.now ?? 0) : 0));
  const pageWord = used.length === 1 ? "Sections" : "Pages";
  return (
    <ChartCard
      title="Side by side"
      controls={
        <Switcher
          label="Compare"
          value={by}
          options={[
            ["habits", "Habits"],
            ["pages", pageWord],
          ]}
          onChange={setBy}
        />
      }
      table={{
        head: [by === "habits" ? "Habit" : pageWord.slice(0, -1), "Done"],
        rows: rows.map((r) => [r.name, pct(r.now)]),
      }}
    >
      <Bars rows={rows} tones={["tone-done"]} />
    </ChartCard>
  );
}

/** The year up to `end`, a square for each day. */
export function YearMap(props: { habits: Habit[]; end: ISODate; onPick: (d: ISODate) => void }) {
  const { habits: list, end } = props;
  const dates = datesIn({ from: addDays(end, -364), to: end });
  const percent = (d: ISODate) => score(list, [d]).percent;
  const months = groupBy(dates, (d) => d.slice(0, 7));
  return (
    <ChartCard
      title="The year, day by day"
      table={{
        head: ["Month", "Done", "Days at 100%"],
        rows: [...months]
          .map(([month, days]) => [
            month,
            pct(score(list, days).percent),
            figures(list, days).perfect,
          ])
          .filter((row) => row[1] !== "–"),
      }}
    >
      <Heatmap label="Score of each day" dates={dates} percent={percent} onPick={props.onPick} />
    </ChartCard>
  );
}
