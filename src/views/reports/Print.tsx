import "../../styles/charts.css";
import "../../styles/print.css";
import { Fragment } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { type GridScope, go, printHash } from "../../app/router";
import {
  formatDay,
  periodDates,
  periodLabel,
  periodOf,
  relativePeriod,
  shiftPeriod,
  weekday,
} from "../../domain/dates";
import { GENERAL_SECTION } from "../../domain/factory";
import { doneOver, targetOver } from "../../domain/goals";
import { fitPaper, paperCell } from "../../domain/paper";
import { DAY_NAMES, isActiveOn, planOn } from "../../domain/plan";
import { timeLabel } from "../../domain/times";
import type { Habit, ISODate, Note, Page } from "../../domain/types";
import {
  currentPageId,
  getEntry,
  habitsBySection,
  notes,
  pagesFrom,
  sectionsByPage,
  settings,
  today,
} from "../../state/app";
import { score } from "../../state/scores";
import { Icon } from "../../ui/Icon";
import { SubPage } from "../../ui/SubPage";

/** The printed width of the sheets in CSS pixels: A4 less 10 mm on each side. */
const WIDTH = { month: (277 / 25.4) * 96, week: (190 / 25.4) * 96 };
/** Empty lines fill a blank sheet up to this many, for habits written in by hand. */
const LINES = { month: 14, week: 24 };

export interface PrintOptions {
  scope: GridScope;
  periodKey: string | null;
  /** A page's id, or "all". */
  page: string | null;
  blank: boolean;
}

/** A month or week on paper, filled in or blank (PRODUCT §18). */
export default function Print(props: PrintOptions) {
  const { scope, blank } = props;
  const now = today.value;
  const key = props.periodKey ?? periodOf(scope, now);
  const choices = pagesFrom(periodDates(scope, key)[0] ?? now, "all");
  const wanted = props.page ?? currentPageId.value;
  const page = wanted === "all" || choices.some((p) => p.id === wanted) ? wanted : choices[0]?.id;
  const shown: (Page | null)[] = choices.filter((p) => page === "all" || p.id === page);
  const label = periodLabel(scope, key);
  const show = (patch: Partial<PrintOptions>) =>
    go(printHash({ scope, periodKey: key, page: page ?? null, blank, ...patch }), true);

  // The browser offers the title as the name of the PDF.
  useEffect(() => {
    const before = document.title;
    document.title = `Habits ${label}${blank ? ", blank" : ""}`;
    return () => {
      document.title = before;
    };
  }, [label, blank]);

  return (
    <SubPage title="Print a sheet">
      <style>{`@page { size: A4 ${scope === "month" ? "landscape" : "portrait"}; margin: 10mm }`}</style>
      <section class="card menu-card print-options" aria-label="What to print">
        <div class="range-bar">
          <button
            type="button"
            class="icon-btn"
            aria-label={`Previous ${scope}`}
            onClick={() => show({ periodKey: shiftPeriod(scope, key, -1) })}
          >
            <Icon name="left" />
          </button>
          <p class="day-title" aria-live="polite">
            <strong>{relativePeriod(scope, key, now) ?? label}</strong>
            <small>{label}</small>
          </p>
          <button
            type="button"
            class="icon-btn"
            aria-label={`Next ${scope}`}
            onClick={() => show({ periodKey: shiftPeriod(scope, key, 1) })}
          >
            <Icon name="right" />
          </button>
        </div>
        <div class="print-switches">
          <Two
            label="Sheet"
            value={scope}
            options={[
              ["month", "Month"],
              ["week", "Week"],
            ]}
            onChange={(to) =>
              show({
                scope: to,
                periodKey: periodOf(
                  to,
                  periodDates(scope, key).includes(now) ? now : (periodDates(scope, key)[0] ?? now),
                ),
              })
            }
          />
          <Two
            label="Content"
            value={blank ? "blank" : "data"}
            options={[
              ["data", "With my ticks"],
              ["blank", "Blank"],
            ]}
            onChange={(to) => show({ blank: to === "blank" })}
          />
        </div>
        {choices.length > 1 && (
          <label class="switch-line">
            <span>Page</span>
            <select value={page ?? "all"} onChange={(e) => show({ page: e.currentTarget.value })}>
              {choices.map((p) => (
                <option key={p.id} value={p.id}>
                  {`${p.emoji} ${p.name}`.trim()}
                </option>
              ))}
              <option value="all">All, each on its own sheet</option>
            </select>
          </label>
        )}
        <button type="button" class="btn btn-primary" onClick={() => window.print()}>
          <Icon name="print" size={18} /> Print or save as PDF
        </button>
        <p class="hint">A4, {scope === "month" ? "landscape" : "portrait"}.</p>
      </section>
      <Preview width={WIDTH[scope]}>
        {(shown.length > 0 ? shown : [null]).map((p) => (
          <Paper key={p?.id ?? ""} page={p} scope={scope} periodKey={key} blank={blank} />
        ))}
      </Preview>
    </SubPage>
  );
}

function Two<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class="segmented">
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

/** The sheets at their printed size, made smaller to fit the screen. */
function Preview(props: { width: number; children: preact.ComponentChildren }) {
  const box = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setRoom(el.clientWidth);
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  return (
    <section class="paper-preview" aria-label="Preview" ref={box}>
      <div
        class="papers"
        style={{ "--w": `${props.width}px`, "--fit": Math.min(1, room / props.width) || 1 }}
      >
        {props.children}
      </div>
    </section>
  );
}

interface PaperProps {
  /** Null when there are no pages yet: a sheet to write everything on. */
  page: Page | null;
  scope: GridScope;
  periodKey: string;
  blank: boolean;
}

const noEntry = () => undefined;

function Paper({ page, scope, periodKey, blank }: PaperProps) {
  const now = today.value;
  const dates = periodDates(scope, periodKey);
  const data = blank ? null : { today: now, getEntry };
  const groups = (page ? (sectionsByPage.value.get(page.id) ?? []) : [])
    .map((section) => ({
      section,
      habits: (habitsBySection.value.get(section.id) ?? []).filter((h) =>
        dates.some((d) => isActiveOn(h, d)),
      ),
    }))
    .filter((g) => g.habits.length > 0);
  const list = groups.flatMap((g) => g.habits);
  const named = groups.length > 1 || groups.some((g) => g.section.name !== GENERAL_SECTION);
  const lines = list.length + (named ? groups.length : 0);
  const empty = blank ? Math.max(0, LINES[scope] - lines) : 0;
  const texts = blank ? [] : notesFor(dates, scope, periodKey);
  const fit = fitPaper(scope, lines + empty, texts.length > 0 ? heightOf(texts, scope) : null);
  const total = score(
    list,
    dates.filter((d) => d <= now),
  );
  const week = scope === "week";
  const columns = dates.length + (week ? 4 : 3);
  return (
    <article class={`paper is-${scope}`} style={{ "--row": `${fit.row}mm` }}>
      <table>
        <colgroup>
          <col class="paper-name" />
          {week && <col class="paper-time" />}
          <col span={dates.length} />
          <col class="paper-total" span={2} />
        </colgroup>
        {/* The browser repeats all of this on every sheet of a long list. */}
        <thead>
          <tr class="paper-head">
            <td colSpan={columns}>
              <div>
                <h2>{periodLabel(scope, periodKey)}</h2>
                {page && (
                  <p dir="auto">
                    {page.emoji} {page.name}
                  </p>
                )}
                {!blank && total.percent !== null && (
                  <strong>
                    {total.done}/{total.planned} done, {total.percent}%
                  </strong>
                )}
              </div>
            </td>
          </tr>
          <tr class="paper-days">
            <th scope="col" class="paper-name">
              Habit
            </th>
            {week && (
              <th scope="col" class="paper-time">
                Time
              </th>
            )}
            {dates.map((d) => (
              <th key={d} scope="col" class={weekday(d) > 4 ? "is-weekend" : ""}>
                <small>{week ? DAY_NAMES[weekday(d)] : DAY_NAMES[weekday(d)]?.[0]}</small>
                {Number(d.slice(8))}
              </th>
            ))}
            <th scope="col" class="paper-total">
              Goal
            </th>
            <th scope="col" class="paper-total">
              Done
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map(({ section, habits }) => (
            <Fragment key={section.id}>
              {named && (
                <tr class="paper-section">
                  <th scope="rowgroup" colSpan={columns} dir="auto">
                    {section.emoji} {section.name}
                  </th>
                </tr>
              )}
              {habits.map((h) => (
                <Row key={h.id} habit={h} dates={dates} data={data} week={week} />
              ))}
            </Fragment>
          ))}
          {Array.from({ length: empty }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: columns }, (_, j) => (
                <td key={j} />
              ))}
            </tr>
          ))}
          <ScoreRows list={list} dates={dates} blank={blank} week={week} />
          <tr class="paper-notes">
            <td colSpan={columns}>
              <h3>Notes</h3>
              {texts.map((n) => (
                <p key={n.id} dir="auto">
                  {n.scope === "day" && <strong>{formatDay(n.key)}: </strong>}
                  {n.text}
                </p>
              ))}
              {Array.from({ length: fit.lines }, (_, i) => (
                <hr key={i} />
              ))}
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}

function Row(props: {
  habit: Habit;
  dates: readonly ISODate[];
  data: Parameters<typeof paperCell>[2];
  week: boolean;
}) {
  const { habit, dates, data, week } = props;
  const plan = planOn(habit, dates.at(-1) ?? "");
  const goal = targetOver(habit, dates, data?.getEntry ?? noEntry);
  const done = doneOver(habit, dates, data?.getEntry ?? noEntry);
  return (
    <tr class={`c-${habit.color}`}>
      <th scope="row" class="paper-name" dir="auto">
        <span class="paper-label">
          <span>
            {habit.emoji} {habit.name}
          </span>
          {plan.doses > 1 && <small>×{plan.doses}</small>}
        </span>
      </th>
      {week && <td class="paper-time">{timeLabel(plan, settings.value)}</td>}
      {dates.map((d) => {
        const { off, mark } = paperCell(habit, d, data);
        return (
          <td key={d} class={off ? "is-off" : ""}>
            {mark}
          </td>
        );
      })}
      <td class="paper-total">{goal}</td>
      <td class={`paper-total ${done >= goal && goal > 0 ? "is-met" : ""}`}>{data ? done : ""}</td>
    </tr>
  );
}

/** The score of each day, and over a month its line, to be drawn by hand on a blank sheet. */
function ScoreRows(props: {
  list: Habit[];
  dates: readonly ISODate[];
  blank: boolean;
  week: boolean;
}) {
  const { list, dates, blank, week } = props;
  const values = dates.map((d) => (blank || d > today.value ? null : score(list, [d]).percent));
  const line = values.flatMap((v, i) => (v === null ? [] : [`${i + 0.5},${100 - v}`]));
  return (
    <>
      <tr class="paper-score">
        <th scope="row" class="paper-name" colSpan={week ? 2 : 1}>
          Done %
        </th>
        {values.map((v, i) => (
          <td key={dates[i]}>{v ?? ""}</td>
        ))}
        <td colSpan={2} />
      </tr>
      {!week && (
        <tr class="paper-line">
          <th scope="row" class="paper-name">
            <span>100</span>
            <span>50</span>
            <span>0</span>
          </th>
          <td colSpan={dates.length}>
            <svg viewBox={`0 0 ${dates.length} 100`} preserveAspectRatio="none" aria-hidden="true">
              {dates.map((d, i) => (
                <path key={d} class="rule" d={`M${i + 1},0V100`} />
              ))}
              {[25, 50, 75].map((y) => (
                <path key={y} class="rule" d={`M0,${y}H${dates.length}`} />
              ))}
              {line.length > 1 && <polyline points={line.join(" ")} />}
            </svg>
          </td>
          <td colSpan={2} />
        </tr>
      )}
    </>
  );
}

/** The notes of the period, and of each day of a week. */
function notesFor(dates: readonly ISODate[], scope: GridScope, periodKey: string): Note[] {
  const own = notes.value.filter((n) => n.scope === scope && n.key === periodKey);
  const daily = notes.value.filter((n) => n.scope === "day" && dates.includes(n.key));
  return scope === "week" ? [...own, ...daily.sort((a, b) => a.key.localeCompare(b.key))] : own;
}

/** About how many millimetres they take. A wrong guess only moves them to the next sheet. */
const heightOf = (list: Note[], scope: GridScope) =>
  list
    .flatMap((n) => n.text.split("\n"))
    .reduce(
      (mm, line) => mm + 5.5 * Math.ceil((line.length + 1) / (scope === "month" ? 130 : 90)),
      0,
    );
