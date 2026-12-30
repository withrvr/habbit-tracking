import "../../styles/charts.css";
import { go } from "../../app/router";
import { addDays, formatLong } from "../../domain/dates";
import { streakWords } from "../../domain/streaks";
import { clockText, toTime } from "../../domain/times";
import type { Habit, ISODate } from "../../domain/types";
import { toggleHabit } from "../../state/actions";
import { canTick, settings, today } from "../../state/app";
import { evening, morning } from "../../state/reports";
import { DoseCount } from "../../ui/DoseCount";
import { ProgressRing } from "../../ui/ProgressRing";
import { SubPage } from "../../ui/SubPage";
import { NotesCard } from "../notes/NotesCard";
import { ChangeMark } from "../stats/ChangeMark";

/** The morning brief and the end-of-day report as a screen (PRODUCT §15). */
export default function Report({ kind, date }: { kind: "morning" | "eod"; date: ISODate }) {
  return (
    <SubPage title={kind === "morning" ? "Morning brief" : "End-of-day report"}>
      <p class="muted sheet-sub">{formatLong(date)}</p>
      {kind === "morning" ? <Morning date={date} /> : <Evening date={date} />}
    </SubPage>
  );
}

const name = (h: Habit) => `${h.emoji} ${h.name}`.trim();
const clock = (at: number) => clockText(toTime(at), settings.value.clock);

/** A day's score, against the same weekday a week before. */
function Result(props: { label: string; day: ReturnType<typeof evening>["today"] }) {
  const { score, change, than } = props.day;
  return (
    <section class="card summary" aria-label={props.label}>
      <ProgressRing percent={score.percent} />
      <div>
        <strong class="summary-big">
          {score.percent === null ? "Nothing planned" : `${score.done}/${score.planned} done`}
        </strong>
        <small class="muted">
          {props.label}
          {change.way !== "none" && (
            <>
              {" · "}
              <ChangeMark change={change} pp short /> vs {than}
            </>
          )}
        </small>
      </div>
    </section>
  );
}

const Card = (props: { title: string; empty?: string; lines: preact.ComponentChildren[] }) =>
  props.lines.length === 0 && !props.empty ? null : (
    <section class="card menu-card" aria-label={props.title}>
      <h2>{props.title}</h2>
      {props.lines.length === 0 ? (
        <p class="muted">{props.empty}</p>
      ) : (
        <ul class="report-list">{props.lines}</ul>
      )}
    </section>
  );

const Line = (props: { habit: Habit; note?: string }) => (
  <li>
    <span dir="auto">{name(props.habit)}</span>
    {props.note && <small class="muted">{props.note}</small>}
  </li>
);

function Morning({ date }: { date: ISODate }) {
  const m = morning(date);
  return (
    <>
      <section class="card menu-card" aria-label="Today">
        <h2>
          {m.planned.length === 0
            ? "Nothing is planned"
            : `${m.planned.length} habit${m.planned.length === 1 ? "" : "s"} planned`}
        </h2>
        {m.timed.length > 0 && (
          <ul class="report-list">
            {m.timed.map(({ habit, at }) => (
              <Line key={habit.id} habit={habit} note={clock(at)} />
            ))}
          </ul>
        )}
        {m.anytime.length > 0 && (
          <p class="report-any">
            <span class="muted">Anytime:</span> {m.anytime.map(name).join(", ")}
          </p>
        )}
        {m.canWait.length > 0 && (
          <p class="report-any">
            <span class="muted">Can wait:</span> {m.canWait.map(name).join(", ")}
          </p>
        )}
        <button
          type="button"
          class="btn btn-primary"
          onClick={() => go(date === today.value ? "#/today" : `#/day/${date}`)}
        >
          Open the day
        </button>
      </section>
      <Card
        title="To-dos"
        lines={m.todos.map((t) => (
          <li key={t.id}>
            <span dir="auto">{t.text}</span>
          </li>
        ))}
      />
      <Result label="Yesterday" day={m.yesterday} />
      <Card
        title="Streaks to keep"
        lines={m.streaks
          .slice(0, 5)
          .map(({ habit, run }) => (
            <Line key={habit.id} habit={habit} note={`🔥 ${streakWords(run.current, run.unit)}`} />
          ))}
      />
    </>
  );
}

function Evening({ date }: { date: ISODate }) {
  const e = evening(date);
  const tomorrow = morning(addDays(date, 1));
  const first = tomorrow.timed[0];
  const risk = new Map(e.atRisk.map((r) => [r.habit.id, r.run]));
  return (
    <>
      <Result label={date === today.value ? "Today" : "That day"} day={e.today} />
      <Card
        title="Still open"
        empty={e.today.score.planned > 0 ? "Everything is done. 🎉" : "Nothing was planned."}
        lines={e.open.map((h) => {
          const run = date === today.value && risk.get(h.id);
          return (
            <li key={h.id}>
              <span dir="auto">
                {name(h)}
                <DoseCount habit={h} date={date} />
                {run && (
                  <small class="muted"> 🔥 {streakWords(run.current, run.unit)}, ends today</small>
                )}
              </span>
              <button
                type="button"
                class="btn btn-small"
                aria-label={`Done: ${h.name}`}
                disabled={!canTick(date)}
                onClick={() => void toggleHabit(h, date)}
              >
                Done
              </button>
            </li>
          );
        })}
      />
      <Card title="Done" lines={e.done.map((h) => <Line key={h.id} habit={h} />)} />
      <NotesCard scope="day" periodKey={date} />
      <p class="muted sheet-sub">
        Tomorrow: {tomorrow.planned.length} habit{tomorrow.planned.length === 1 ? "" : "s"}
        {first && `, first ${name(first.habit)} at ${clock(first.at)}`}.
      </p>
    </>
  );
}
