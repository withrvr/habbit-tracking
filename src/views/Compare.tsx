import "../styles/charts.css";
import { useState } from "preact/hooks";
import { back, compareHash, go, periodHash, statsHash } from "../app/router";
import { type Change, change, inScope, type Pick } from "../domain/analysis";
import { formatLong, periodOf } from "../domain/dates";
import { datesIn, type RangeKey, resolveRange } from "../domain/ranges";
import type { Streak } from "../domain/streaks";
import type { Habit, ISODate } from "../domain/types";
import { deleteCompare, saveCompare } from "../state/actions";
import { habits, pages, selectedPageId, settings, today } from "../state/app";
import { figures } from "../state/figures";
import { score, streak } from "../state/scores";
import { Bars } from "../ui/charts/Bars";
import { ChartCard, type LegendItem } from "../ui/charts/ChartCard";
import { LineChart } from "../ui/charts/LineChart";
import { Icon } from "../ui/Icon";
import { Onboarding } from "./Onboarding";
import { ChangeMark } from "./stats/ChangeMark";
import { picksLabel, RangeBar, rangeOr, ScopeButton } from "./stats/Filters";
import { type Column, STREAK_COLUMN, Tree } from "./stats/Tree";
import { MAX_DAYS, pct } from "./stats/words";

const PRESETS: [string, RangeKey, RangeKey][] = [
  ["Weeks", "week", "week-1"],
  ["Months", "month", "month-1"],
  ["Years", "year", "year-1"],
  ["7 days", "7d", "7d-1"],
  ["30 days", "30d", "30d-1"],
  ["Month, a year ago", "month", "month-12"],
];

const round = (n: number) => Math.round(n * 10) / 10;

/** Two stretches of time side by side (PRODUCT §13.5). */
export default function Compare(props: { a: string; b: string; picks: Pick[] }) {
  const { picks } = props;
  const a = rangeOr(props.a, "week");
  const b = rangeOr(props.b, "week-1");
  const [sameDays, setSameDays] = useState(false);
  if (habits.value.length === 0) return <Onboarding />;
  const now = today.value;
  const show = (x: RangeKey, y: RangeKey, p = picks) => go(compareHash(x, y, p), true);
  const list = inScope(habits.value, picks);

  const past = (r: typeof a) => datesIn(r.range).filter((d) => d <= now);
  let [mine, theirs] = [past(a), past(b)];
  // While one side is still running, its first days can be set against the other's.
  const running = [a, b].some((r) => r.range.to > now && r.range.from <= now);
  if (running && sameDays) {
    const n = Math.min(mine.length, theirs.length);
    [mine, theirs] = [mine.slice(0, n), theirs.slice(0, n)];
  }
  const names: [string, string] = [a.range.name, b.range.name];
  if (names[0] === names[1]) names[1] = `${names[1]} (again)`;
  const saved = settings.value.compares.find(
    (c) => c.a === a.key && c.b === b.key && c.picks.join() === picks.join(),
  );
  const title = `${a.range.name} vs ${b.range.name}${picks.length > 0 ? `, ${picksLabel(picks)}` : ""}`;

  return (
    <div class="stats-view">
      <header class="sub-head">
        <button
          type="button"
          class="icon-btn"
          aria-label="Back"
          onClick={() => back(statsHash("30d", picks))}
        >
          <Icon name="back" />
        </button>
        <h1 class="page-heading">Compare</h1>
        <button
          type="button"
          class={`icon-btn fav ${saved ? "is-on" : ""}`}
          aria-pressed={!!saved}
          aria-label="Keep this comparison"
          onClick={() =>
            void (saved
              ? deleteCompare(saved)
              : saveCompare({ name: title, a: a.key, b: b.key, picks }))
          }
        >
          <Icon name="star" />
        </button>
      </header>
      <nav class="presets" aria-label="Comparisons">
        {settings.value.compares.map((c) => (
          <a
            key={c.id}
            class={`chip chip-small ${c === saved ? "is-on" : ""}`}
            aria-current={c === saved ? "true" : undefined}
            href={compareHash(c.a, c.b, c.picks)}
          >
            ★ {c.name}
          </a>
        ))}
        {PRESETS.map(([name, x, y]) => {
          const on = a.key === x && b.key === y;
          return (
            <button
              key={name}
              type="button"
              class={`chip chip-small ${on && !saved ? "is-on" : ""}`}
              aria-pressed={on}
              onClick={() => show(x, y)}
            >
              {name}
            </button>
          );
        })}
      </nav>
      <div class="filters is-compare">
        <RangeBar label="First side" value={a.key} onChange={(k) => show(k, b.key)} />
        <button
          type="button"
          class="icon-btn"
          aria-label="Swap the two sides"
          onClick={() => show(b.key, a.key)}
        >
          <Icon name="compare" />
        </button>
        <RangeBar label="Second side" value={b.key} onChange={(k) => show(a.key, k)} />
      </div>
      <div class="filters">
        <ScopeButton picks={picks} onChange={(p) => show(a.key, b.key, p)} />
        {running && mine.length > 0 && theirs.length > 0 && (
          <label class="plan-switch">
            <input
              type="checkbox"
              role="switch"
              aria-checked={sameDays}
              checked={sameDays}
              onChange={() => setSameDays(!sameDays)}
            />
            Same number of days
          </label>
        )}
      </div>
      <Summary list={list} mine={mine} theirs={theirs} names={names} />
      <Tables list={list} mine={mine} theirs={theirs} names={names} at={a.key} />
      <PageBars list={list} mine={mine} theirs={theirs} names={names} />
      <Lines list={list} mine={mine} theirs={theirs} names={names} />
    </div>
  );
}

interface Sides {
  list: Habit[];
  mine: ISODate[];
  theirs: ISODate[];
  names: [string, string];
}

function Summary({ list, mine, theirs, names }: Sides) {
  const [x, y] = [figures(list, mine), figures(list, theirs)];
  // Days before the first habit are no chance to be perfect.
  const first = list.map((h) => h.startDate).sort()[0] ?? today.value;
  const perfect = (n: number, dates: ISODate[]) => {
    const total = dates.filter((d) => d >= first).length;
    return total === 0 ? "–" : `${n} of ${total}`;
  };
  const rows: [string, string, string, Change, boolean][] = [
    [
      "Overall",
      pct(x.score.percent),
      pct(y.score.percent),
      change(x.score.percent, y.score.percent),
      true,
    ],
    [
      "Points",
      String(round(x.score.donePoints)),
      String(round(y.score.donePoints)),
      change(round(x.score.donePoints), round(y.score.donePoints)),
      false,
    ],
    [
      "Perfect days",
      perfect(x.perfect, mine),
      perfect(y.perfect, theirs),
      change(x.perfect, y.perfect),
      false,
    ],
    [
      "On time",
      pct(x.onTime.percent),
      pct(y.onTime.percent),
      change(x.onTime.percent, y.onTime.percent),
      true,
    ],
  ];
  return (
    <section class="card chart-card" aria-label="Summary">
      <div class="table-scroll">
        <table class="data-table compare-table">
          <thead>
            <tr>
              <th scope="col">
                <span class="visually-hidden">Figure</span>
              </th>
              <th scope="col">{names[0]}</th>
              <th scope="col">{names[1]}</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, now, was, diff, pp]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>
                  <strong>{now}</strong>
                </td>
                <td>{was}</td>
                <td>
                  <ChangeMark change={diff} pp={pp} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface Row {
  now: number | null;
  was: number | null;
  change: Change;
  streak: Streak | null;
}

function Tables({ list, mine, theirs, names, at }: Sides & { at: RangeKey }) {
  const columns: Column<Row>[] = [
    { title: names[0], cell: (r) => <strong>{pct(r.now)}</strong>, value: (r) => r.now },
    { title: names[1], cell: (r) => pct(r.was), value: (r) => r.was },
    {
      title: "Change",
      cell: (r) => <ChangeMark change={r.change} pp short />,
      value: (r) => (r.change.way === "none" ? null : r.change.by),
    },
    STREAK_COLUMN,
  ];
  // A habit opens its grid of the first side, to mend a wrong tick.
  const range = resolveRange(at, today.value);
  const scope = mine.length > 7 ? "month" : "week";
  const day = mine.at(-1) ?? range?.from ?? today.value;
  const grid = periodHash(scope, periodOf(scope, day), today.value);
  return (
    <Tree
      title="Page by page"
      habits={list}
      columns={columns}
      habitHref={() => grid}
      onHabit={(h) => {
        const page = pages.value.find((p) => p.id === h.pageId);
        if (page && !page.archivedAt) selectedPageId.value = page.id;
      }}
      measure={(some, habit) => {
        const [x, y] = [score(some, mine), score(some, theirs)];
        if (x.planned + x.done + x.bonus + y.planned + y.done + y.bonus === 0) return null;
        return {
          now: x.percent,
          was: y.percent,
          change: change(x.percent, y.percent),
          streak: habit ? streak(habit, day) : null,
        };
      }}
    />
  );
}

const legendOf = (names: [string, string], mark: LegendItem["mark"]): LegendItem[] => [
  { name: names[0], tone: "tone-done", mark },
  { name: names[1], tone: "tone-was", mark },
];

function PageBars({ list, mine, theirs, names }: Sides) {
  const rows = pages.value
    .toSorted((p, q) => p.order - q.order)
    .flatMap((p) => {
      const some = list.filter((h) => h.pageId === p.id);
      const [now, was] = [score(some, mine).percent, score(some, theirs).percent];
      return now === null && was === null
        ? []
        : [{ id: p.id, name: `${p.emoji} ${p.name}`.trim(), now, was }];
    });
  if (rows.length === 0) return null;
  return (
    <ChartCard
      title="Pages side by side"
      legend={legendOf(names, "box")}
      table={{ head: ["Page", ...names], rows: rows.map((r) => [r.name, pct(r.now), pct(r.was)]) }}
    >
      <Bars rows={rows} tones={["tone-done", "tone-was"]} />
    </ChartCard>
  );
}

function Lines({ list, mine, theirs, names }: Sides) {
  const count = Math.max(mine.length, theirs.length);
  if (count < 2) return null;
  // Long stretches go week by week, or the lines would be a hedge.
  const step = count > MAX_DAYS ? 7 : 1;
  const slots = Array.from({ length: Math.ceil(count / step) }, (_, i) => i * step);
  const value = (dates: ISODate[], i: number) =>
    dates[i] === undefined ? null : score(list, dates.slice(i, i + step)).percent;
  const values = [mine, theirs].map((dates) => slots.map((i) => value(dates, i)));
  const label = (i: number) => (step === 7 ? `Week ${i / 7 + 1}` : `Day ${i + 1}`);
  const spans = slots.map((i) => {
    const days = [mine[i], theirs[i]].flatMap((d) => (d ? formatLong(d) : []));
    return `${label(i)}: ${days.join(" and ")}`;
  });
  return (
    <ChartCard
      title={step === 7 ? "Week by week" : "Day by day"}
      legend={legendOf(names, "line")}
      table={{
        head: [step === 7 ? "Week" : "Day", ...names],
        rows: slots.map((i, n) => [
          label(i),
          pct(values[0]?.[n] ?? null),
          pct(values[1]?.[n] ?? null),
        ]),
      }}
    >
      <LineChart
        label="Score of both sides"
        ticks={slots.map((i) => String(i / step + 1))}
        names={spans}
        series={[
          { name: names[0], tone: "tone-done", values: values[0] ?? [] },
          { name: names[1], tone: "tone-was", values: values[1] ?? [] },
        ]}
        max={100}
        format={(n) => `${Math.round(n)}%`}
      />
    </ChartCard>
  );
}
