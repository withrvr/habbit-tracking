import { useState } from "preact/hooks";
import {
  byWeekday,
  groupDates,
  type PlanPoint,
  planSeries,
  projection,
  runningTotal,
} from "../../domain/analysis";
import {
  addDays,
  earlier,
  formatDay,
  formatLong,
  monthName,
  periodDates,
  periodLabel,
  periodOf,
  type Scope,
  weekOrder,
} from "../../domain/dates";
import { DAY_NAMES } from "../../domain/plan";
import type { Habit, ISODate } from "../../domain/types";
import { getEntry, saveSettings, settings, today } from "../../state/app";
import { score, sharesOf } from "../../state/scores";
import { ChartCard, type LegendItem } from "../../ui/charts/ChartCard";
import { Columns } from "../../ui/charts/Columns";
import { LineChart } from "../../ui/charts/LineChart";
import { niceMax } from "../../ui/charts/plot";
import { MAX_DAYS } from "./words";

const DONE: LegendItem = { name: "Done", tone: "tone-done", mark: "line" };
const PLAN: LegendItem = { name: "Plan", tone: "tone-plan", mark: "line" };

const points = (n: number) => String(Math.round(n * 10) / 10);
const percent = (n: number) => `${Math.round(n)}%`;

/** "Points", "%"… side by side. */
export function Switcher<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class="segmented chart-switch">
      <legend class="visually-hidden">{props.label}</legend>
      {props.options.map(([value, text]) => (
        <button
          key={value}
          type="button"
          class={value === props.value ? "is-on" : ""}
          aria-pressed={value === props.value}
          onClick={() => props.onChange(value)}
        >
          {text}
        </button>
      ))}
    </fieldset>
  );
}

const PlanSwitch = () => (
  <label class="plan-switch">
    <input
      type="checkbox"
      role="switch"
      aria-checked={settings.value.planLine}
      checked={settings.value.planLine}
      onChange={() => void saveSettings({ planLine: !settings.value.planLine })}
    />
    Plan
  </label>
);

type View = "percent" | "daily" | "total";

/** Plan against actual: the score, points a day, or the running total (PRODUCT §13.2). */
export function ScoreChart(props: { habits: Habit[]; dates: readonly ISODate[]; name: string }) {
  const { habits, dates } = props;
  const [view, setView] = useState<View>("percent");
  const now = today.value;
  const weekly = dates.length > MAX_DAYS;
  const groups = groupDates(dates, weekly ? "week" : "day");
  const daily = planSeries(habits, dates, now, getEntry);
  const at = new Map(daily.map((p) => [p.date, p]));
  const grouped = groups.map(({ dates: list }): PlanPoint => {
    const all = list.flatMap((d) => at.get(d) ?? []);
    const past = all.filter((p) => p.actual !== null);
    return {
      date: list[0] ?? now,
      plan: all.reduce((n, p) => n + p.plan, 0),
      actual: past.length > 0 ? past.reduce((n, p) => n + (p.actual ?? 0), 0) : null,
    };
  });
  const total = runningTotal(daily);
  // A running total is read at the end of its week.
  const totals = groups.flatMap(({ dates: list }) => {
    const last = list.findLast((d) => d <= now) ?? list.at(-1);
    return total.find((p) => p.date === last) ?? [];
  });
  const shares = groups.map(({ dates: list }): PlanPoint => {
    const past = list.filter((d) => d <= now);
    const planned = list.some((d) => (at.get(d)?.plan ?? 0) > 0);
    return {
      date: list[0] ?? now,
      plan: planned ? 100 : Number.NaN,
      actual: past.length > 0 ? score(habits, past).percent : null,
    };
  });
  const series = { percent: shares, daily: grouped, total: totals }[view];
  const showPlan = settings.value.planLine;
  const plan = series.map((p) => (Number.isNaN(p.plan) ? null : p.plan));
  const actual = series.map((p) => p.actual);
  const pace = view === "total" ? projection(total) : null;
  const highest = Math.max(
    0,
    ...actual.map((v) => v ?? 0),
    ...(showPlan ? plan.map((v) => v ?? 0) : []),
    pace?.points ?? 0,
  );
  const nowAt = actual.findLastIndex((v) => v !== null);
  const format = view === "percent" ? percent : points;
  const names = groups.map(({ key }) => (weekly ? periodLabel("week", key) : formatLong(key)));
  return (
    <ChartCard
      title="Plan and done"
      hint={
        pace
          ? `At this pace: ${pace.percent}% of the plan for ${props.name}.`
          : view === "daily"
            ? `Points ${weekly ? "a week" : "a day"}. A week or month goal is spread evenly over its days.`
            : undefined
      }
      legend={showPlan ? [DONE, PLAN] : []}
      controls={
        <>
          <Switcher
            label="Show"
            value={view}
            options={[
              ["percent", "%"],
              ["daily", weekly ? "Weekly" : "Daily"],
              ["total", "Total"],
            ]}
            onChange={setView}
          />
          <PlanSwitch />
        </>
      }
      table={{
        head: [weekly ? "Week" : "Day", "Done", "Plan"],
        rows: series.map((p, i) => [
          names[i] ?? p.date,
          p.actual === null ? "–" : format(p.actual),
          Number.isNaN(p.plan) ? "–" : format(p.plan),
        ]),
      }}
    >
      <LineChart
        label={`${view === "percent" ? "Score" : view === "daily" ? "Points" : "Total points"}, ${props.name}`}
        ticks={series.map((p) => formatDay(p.date))}
        names={names}
        series={[
          { name: "done", tone: DONE.tone, values: actual },
          ...(showPlan ? [{ name: "planned", tone: PLAN.tone, values: plan }] : []),
        ]}
        max={view === "percent" ? 100 : niceMax(highest)}
        format={format}
        gap={showPlan}
        dotted={
          pace && nowAt >= 0 && nowAt < series.length - 1
            ? {
                tone: DONE.tone,
                from: [nowAt, actual[nowAt] ?? 0],
                to: [series.length - 1, pace.points],
              }
            : null
        }
      />
    </ChartCard>
  );
}

/** How many weeks or months are shown. */
const BARS = 12;

/** The score of each of the last weeks or months. */
export function PeriodBars({ habits, end }: { habits: Habit[]; end: ISODate }) {
  const [by, setBy] = useState<Exclude<Scope, "day">>("week");
  const first = habits.map((h) => h.startDate).sort()[0] ?? end;
  const days: ISODate[] = [];
  // Each bar is a whole week or month, also the one in which the range ends.
  const last = earlier(periodDates(by, periodOf(by, end)).at(-1) ?? end, today.value);
  for (let d = addDays(last, by === "week" ? -7 * BARS : -365); d <= last; d = addDays(d, 1))
    if (d >= first) days.push(d);
  const groups = groupDates(days, by).slice(-BARS);
  const scores = groups.map((g) => score(habits, g.dates).percent);
  if (scores.every((s) => s === null)) return null;
  const names = groups.map((g) => periodLabel(by, g.key));
  const showPlan = settings.value.planLine;
  return (
    <ChartCard
      title={by === "week" ? "Week by week" : "Month by month"}
      controls={
        <Switcher
          label="Group by"
          value={by}
          options={[
            ["week", "Weeks"],
            ["month", "Months"],
          ]}
          onChange={setBy}
        />
      }
      legend={showPlan ? [{ ...DONE, mark: "box" }, PLAN] : []}
      table={{
        head: [by === "week" ? "Week" : "Month", "Done"],
        rows: scores.map((s, i) => [names[i] ?? "", s === null ? "–" : percent(s)]),
      }}
    >
      <Columns
        label={by === "week" ? "Score by week" : "Score by month"}
        ticks={groups.map((g) =>
          by === "week" ? formatDay(g.dates[0] ?? "") : monthName(g.dates[0] ?? ""),
        )}
        names={names}
        name="done"
        tone={DONE.tone}
        values={scores}
        max={100}
        format={percent}
        mark={showPlan ? { value: 100, tone: PLAN.tone } : undefined}
      />
    </ChartCard>
  );
}

const LONG = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];

export function WeekdayBars({ habits, dates }: { habits: Habit[]; dates: readonly ISODate[] }) {
  const order = weekOrder();
  const scores = byWeekday(habits.map(sharesOf), dates, order).map((s) => s.percent);
  const known = scores.filter((s) => s !== null);
  if (known.length < 2) return null;
  const best = Math.max(...known);
  const worst = Math.min(...known);
  const at = (value: number) => LONG[order[scores.indexOf(value)] ?? 0];
  return (
    <ChartCard
      title="By weekday"
      hint={
        best === worst
          ? undefined
          : `Best on ${at(best)} (${best}%), hardest on ${at(worst)} (${worst}%).`
      }
      table={{
        head: ["Day", "Done"],
        rows: scores.map((s, i) => [LONG[order[i] ?? 0] ?? "", s === null ? "–" : percent(s)]),
      }}
    >
      <Columns
        label="Score by weekday"
        ticks={order.map((d) => DAY_NAMES[d] ?? "")}
        names={order.map((d) => LONG[d] ?? "")}
        name="done"
        tone={DONE.tone}
        values={scores}
        max={100}
        format={percent}
      />
    </ChartCard>
  );
}
