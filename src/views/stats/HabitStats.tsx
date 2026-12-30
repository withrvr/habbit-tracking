import "../../styles/charts.css";
import { useState } from "preact/hooks";
import { back, dayHash, go, habitHash, statsHash, streakHash } from "../../app/router";
import { change, goalHits } from "../../domain/analysis";
import { formatLong, later } from "../../domain/dates";
import { daysLabel, dayValue, isPlannedOn, planOn } from "../../domain/plan";
import { datesIn, shiftRange } from "../../domain/ranges";
import { streakWords } from "../../domain/streaks";
import { clockText, timeLabel } from "../../domain/times";
import type { Habit, ISODate } from "../../domain/types";
import { toggleHabit } from "../../state/actions";
import { getEntry, habits, sections, settings, today } from "../../state/app";
import { figures, pastDays } from "../../state/figures";
import { score, streak } from "../../state/scores";
import { openSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";
import { StreakRuns } from "../../ui/StreakRuns";
import { Onboarding } from "../today/Onboarding";
import { ChangeMark } from "./ChangeMark";
import { PeriodBars, ScoreChart, WeekdayBars } from "./charts";
import { RangeBar, rangeOr } from "./Filters";
import { YearMap } from "./Stats";
import { Tiles } from "./Tiles";

/** Everything about one habit (PRODUCT §13.4). */
export default function HabitStats(props: { id: string; range: string }) {
  if (habits.value.length === 0) return <Onboarding />;
  const habit = habits.value.find((h) => h.id === props.id);
  const { key, range } = rangeOr(props.range, "30d");
  const now = today.value;
  const head = (title: string) => (
    <header class="sub-head">
      <button
        type="button"
        class="icon-btn"
        aria-label="Back"
        onClick={() => back(statsHash(key, []))}
      >
        <Icon name="back" />
      </button>
      <h1 class="page-heading" dir="auto">
        {title}
      </h1>
      {habit && (
        <a class="icon-btn" aria-label="Share the streak" href={streakHash(habit.id)}>
          <Icon name="share" />
        </a>
      )}
      {habit && (
        <button
          type="button"
          class="btn btn-small"
          onClick={() => openSheet({ kind: "edit-habit", id: habit.id })}
        >
          <Icon name="edit" size={16} /> Edit
        </button>
      )}
    </header>
  );
  if (!habit)
    return (
      <div class="stats-view">
        {head("Habit")}
        <p class="empty muted">This habit is not here any more.</p>
      </div>
    );
  const plan = planOn(habit, now);
  const section = sections.value.find((s) => s.id === habit.sectionId);
  const past = pastDays(key, [habit]);
  const before = pastDays(shiftRange(key, -1), [habit]);
  const run = streak(habit, now);
  const mine = figures([habit], past);
  const was = figures([habit], before);
  const hits = goalHits(habit, past, now, getEntry);
  const from = later(range.from, habit.startDate);
  const rate = change(mine.score.percent, was.score.percent);
  return (
    <div class="stats-view">
      {head(`${habit.emoji} ${habit.name}`.trim())}
      <p class="muted sheet-sub">
        {[
          section && `${section.emoji} ${section.name}`.trim(),
          daysLabel(plan.days),
          timeLabel(plan, settings.value),
          plan.goal.period !== "day" && `${plan.goal.target} a ${plan.goal.period}`,
          habit.archivedAt && "archived",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div class="filters">
        <RangeBar label="Range" value={key} onChange={(k) => go(habitHash(habit.id, k), true)} />
      </div>
      {past.length === 0 ? (
        <p class="empty muted">
          This habit started on {formatLong(habit.startDate)}: nothing in {range.dates}.
        </p>
      ) : (
        <>
          <Tiles
            list={[
              {
                name: "Streak",
                value: `🔥 ${run.current}`,
                note: `${streakWords(run.current, run.unit)}, best ${run.best}`,
              },
              {
                name: "Done",
                value: mine.score.percent === null ? "–" : `${mine.score.percent}%`,
                note: rate.way !== "none" && (
                  <>
                    <ChangeMark change={rate} pp short /> vs the time before
                  </>
                ),
              },
              {
                name: "Goal reached",
                value: `${hits.met} of ${hits.total}`,
                note: `${hits.unit}s${hits.total > 0 ? ` (${Math.round((hits.met / hits.total) * 100)}%)` : ""}`,
              },
              {
                name: "On time",
                value: mine.onTime.percent === null ? "–" : `${mine.onTime.percent}%`,
                note:
                  mine.onTime.percent === null
                    ? "Counts ticks with a time"
                    : `${mine.onTime.onTime} of ${mine.onTime.timed}`,
              },
            ]}
          />
          <ScoreChart
            habits={[habit]}
            dates={datesIn({ from, to: range.to })}
            name={range.name.toLowerCase()}
          />
          <YearMap habits={[habit]} end={past.at(-1) ?? now} onPick={(d) => go(dayHash(d, now))} />
          <WeekdayBars habits={[habit]} dates={past} />
          <PeriodBars habits={[habit]} end={past.at(-1) ?? now} />
          {run.runs.length > 0 && (
            <section class="card chart-card" aria-label="Streaks">
              <header class="chart-head">
                <h2>Streaks</h2>
              </header>
              <StreakRuns streak={run} limit={8} />
            </section>
          )}
          <TickList habit={habit} dates={past} />
        </>
      )}
    </div>
  );
}

const PAGE = 14;

/** The days of the range, newest first, to mend a wrong tick in place. */
function TickList({ habit, dates }: { habit: Habit; dates: ISODate[] }) {
  const [shown, setShown] = useState(PAGE);
  const days = dates.filter((d) => isPlannedOn(habit, d) || getEntry(habit.id, d)).toReversed();
  const { percent } = score([habit], dates);
  return (
    <section class="card chart-card" aria-label="Ticks">
      <header class="chart-head">
        <h2>Ticks</h2>
        <small class="muted">
          {days.length} day{days.length === 1 ? "" : "s"}
          {percent !== null && `, ${percent}%`}
        </small>
      </header>
      <ul class="tick-list">
        {days.slice(0, shown).map((d) => {
          const plan = planOn(habit, d);
          const entry = getEntry(habit.id, d);
          const count = entry?.count ?? 0;
          const value = dayValue(entry, plan);
          const times = (entry?.doneAt ?? []).flatMap((t) => {
            if (!t) return [];
            const at = new Date(t);
            const two = (n: number) => String(n).padStart(2, "0");
            return clockText(`${two(at.getHours())}:${two(at.getMinutes())}`, settings.value.clock);
          });
          const words = [
            value === null
              ? "skipped"
              : value === 1
                ? "done"
                : count > 0
                  ? "partly done"
                  : "not done",
            plan.doses > 1 && `${Math.min(count, plan.doses)} of ${plan.doses}`,
            times.join(", "),
          ].filter(Boolean);
          return (
            <li key={d}>
              <button
                type="button"
                class={`tick-line c-${habit.color} ${value === 1 ? "is-done" : ""}`}
                aria-pressed={value === 1}
                onClick={() => void toggleHabit(habit, d)}
              >
                <span>
                  {formatLong(d)}
                  <small class="muted">{words.join(" · ")}</small>
                </span>
                <span class="tick" aria-hidden="true" style={`--part:${(value ?? 0) * 100}%`}>
                  {value === 1 ? (
                    <Icon name="check" size={20} />
                  ) : (
                    count > 0 && `${count}/${plan.doses}`
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {days.length > shown && (
        <button type="button" class="link-btn" onClick={() => setShown(shown + 3 * PAGE)}>
          Show more
        </button>
      )}
    </section>
  );
}
