import "../styles/charts.css";
import { compareHash, dayHash, go, habitHash, statsHash } from "../app/router";
import { type Change, change, inScope, type Pick } from "../domain/analysis";
import { addDays, earlier, later } from "../domain/dates";
import { datesIn, type RangeKey, resolveRange, shiftRange } from "../domain/ranges";
import type { Streak } from "../domain/streaks";
import type { Habit, ISODate, Page } from "../domain/types";
import { habits, pages, sectionsByPage, today } from "../state/app";
import { figures } from "../state/figures";
import { goodDays, score, streak } from "../state/scores";
import { Bars } from "../ui/charts/Bars";
import { ChartCard } from "../ui/charts/ChartCard";
import { Heatmap } from "../ui/charts/Heatmap";
import { Icon } from "../ui/Icon";
import { Onboarding } from "./Onboarding";
import { ChangeMark } from "./stats/ChangeMark";
import { PeriodBars, ScoreChart, WeekdayBars } from "./stats/charts";
import { RangeBar, rangeOr, ScopeButton } from "./stats/Filters";
import { type Tile, Tiles } from "./stats/Tiles";
import { type Column, STREAK_COLUMN, Tree } from "./stats/Tree";
import { pct } from "./stats/words";

/** The days of a range that have been, from the first day anything was tracked. */
export function pastDays(key: RangeKey, list: readonly Habit[]): ISODate[] {
  const range = resolveRange(key, today.value);
  const first = list.map((h) => h.startDate).sort()[0];
  if (!range || !first) return [];
  return datesIn({
    from: later(range.from, first),
    to: earlier(range.to, today.value),
  });
}

/** How the day goes over time (PRODUCT §13). */
export default function Stats(props: { range: string; picks: Pick[] }) {
  const { picks } = props;
  const { key, range } = rangeOr(props.range, "30d");
  if (habits.value.length === 0) return <Onboarding />;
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
          <Dashboard list={list} past={past} before={before} />
          <ScoreChart habits={list} dates={charted} name={range.name.toLowerCase()} />
          <Breakdown list={list} past={past} before={before} range={key} />
          <PeriodBars habits={list} end={past.at(-1) ?? now} />
          <PageBars list={list} past={past} />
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

function Dashboard({ list, past, before }: Spans) {
  const now = today.value;
  const at = (key: RangeKey) => score(list, pastDays(key, list)).percent;
  const day = (d: ISODate) => score(list, [d]).percent;
  const streakNow = goodDays(now, list);
  const mine = figures(list, past);
  const was = figures(list, before);
  // Days are counted against as many days of the range before.
  const wasPerfect = figures(list, before.slice(0, past.length)).perfect;
  const tiles: Tile[] = [
    {
      name: "Today",
      value: pct(day(now)),
      note: since(change(day(now), day(addDays(now, -1))), "yesterday"),
    },
    {
      name: "This week",
      value: pct(at("week")),
      note: since(change(at("week"), at("week-1")), "last week"),
    },
    {
      name: "This month",
      value: pct(at("month")),
      note: since(change(at("month"), at("month-1")), "last month"),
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
  return <Tiles list={tiles} />;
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

/** One bar for each page, or for each section when a single page is left. */
function PageBars({ list, past }: Omit<Spans, "before">) {
  const ofPage = (p: Page) => list.filter((h) => h.pageId === p.id);
  const shown = pages.value
    .filter((p) => score(ofPage(p), past).percent !== null)
    .sort((p, q) => p.order - q.order);
  const [only] = shown;
  const groups =
    shown.length === 1 && only
      ? (sectionsByPage.value.get(only.id) ?? []).map((s) => ({
          item: s,
          habits: list.filter((h) => h.sectionId === s.id),
        }))
      : shown.map((p) => ({ item: p, habits: ofPage(p) }));
  const rows = groups
    .map(({ item, habits }) => ({
      id: item.id,
      name: `${item.emoji} ${item.name}`.trim(),
      now: score(habits, past).percent,
    }))
    .filter((r) => r.now !== null);
  if (rows.length < 2) return null;
  return (
    <ChartCard
      title={shown.length === 1 ? "Sections side by side" : "Pages side by side"}
      table={{
        head: [shown.length === 1 ? "Section" : "Page", "Done"],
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
  const months = Map.groupBy(dates, (d) => d.slice(0, 7));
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
