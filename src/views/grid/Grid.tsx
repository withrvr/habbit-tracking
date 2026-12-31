import "../../styles/grid.css";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { dayHash, type GridScope, periodHash, printHash, summaryHash } from "../../app/router";
import { CELL_WORDS, cellState } from "../../domain/cells";
import {
  formatLong,
  periodDates,
  periodLabel,
  periodOf,
  relativePeriod,
  shiftPeriod,
  weekday,
} from "../../domain/dates";
import { GENERAL_SECTION } from "../../domain/factory";
import { doneOver, targetOver } from "../../domain/goals";
import { isActiveOn } from "../../domain/plan";
import { streakWords } from "../../domain/streaks";
import type { Habit, ISODate, Page, Section } from "../../domain/types";
import { drop, nudgeHabit, nudgeSection, toggleHabit, updateSection } from "../../state/actions";
import {
  activePages,
  canTick,
  currentPageId,
  getEntry,
  habits,
  habitsBySection,
  notes,
  pagesFrom,
  sectionsByPage,
  today,
} from "../../state/app";
import { score, streak } from "../../state/scores";
import { openMenu } from "../../state/sheet";
import { DropLine } from "../../ui/drag/DropLine";
import { Grip, MoreButton, moveByKeys } from "../../ui/drag/moving";
import { type Sortable, useSortable } from "../../ui/drag/sortable";
import { Icon } from "../../ui/Icon";
import { BackToNow, PeriodHeader } from "../../ui/PeriodHeader";
import { StreakBadge } from "../../ui/StreakBadge";
import { NotesCard } from "../notes/NotesCard";
import { ScoreChart } from "../stats/charts";
import { FirstStart } from "../today/FirstStart";
import { PageChips } from "../today/PageChips";
import { MonthDays, WeekDays } from "./Days";

/** Tracked on at least one of the days. */
const inPeriod = (dates: readonly ISODate[]) => (h: Habit) => dates.some((d) => isActiveOn(h, d));

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

interface GridParts {
  dates: readonly ISODate[];
  labels: string[];
  names: Sortable;
  cells: Sortable;
}

/** Habits by day for a week or a month (PRODUCT §9). */
export default function Grid({ scope, periodKey }: { scope: GridScope; periodKey: string | null }) {
  const now = today.value;
  const key = periodKey ?? periodOf(scope, now);
  const dates = periodDates(scope, key);
  const past = dates.filter((d) => d <= now);
  const pageId = currentPageId.value;
  const names = useSortable({
    onMenu: openMenu,
    onDrop: drop,
  });
  const cells = useSortable({
    onMenu: openMenu,
  });
  const parts: GridParts = { dates, labels: dates.map((d) => formatLong(d)), names, cells };
  const total = score(habits.value, past);
  const before = score(
    habits.value,
    periodDates(scope, shiftPeriod(scope, key, -1)).filter((d) => d <= now),
  ).percent;
  const shown = pagesFrom(dates[0] ?? now);
  if (activePages.value.length === 0 && shown.length === 0)
    return <FirstStart period={{ scope, periodKey: key }} />;
  const noted = new Set(notes.value.filter((n) => n.scope === "day").map((n) => n.key));
  const inView = habits.value.filter((h) => pageId === "all" || h.pageId === pageId);

  return (
    <div class={`grid-view is-${scope}`}>
      <PeriodHeader
        scope={scope}
        periodKey={key}
        title={
          total.percent === null
            ? undefined
            : `${total.percent}% ${relativePeriod(scope, key, now)?.toLowerCase() ?? `that ${scope}`}`
        }
        sub={before !== null && ` · ${before}% before`}
      />
      <div class="grid-tools">
        <div class="segmented scope-switch">
          {(["week", "month"] as const).map((s) => (
            <a
              key={s}
              class={s === scope ? "is-on" : ""}
              aria-current={s === scope ? "true" : undefined}
              href={periodHash(s, periodOf(s, dates.includes(now) ? now : (dates[0] ?? now)), now)}
            >
              {s === "week" ? "Week" : "Month"}
            </a>
          ))}
        </div>
        <BackToNow scope={scope} periodKey={key} />
        <a
          class="icon-btn"
          aria-label="Print"
          title="Print"
          href={printHash({ scope, periodKey: key, page: pageId })}
        >
          <Icon name="print" />
        </a>
        <a
          class="icon-btn"
          aria-label="Share a picture"
          title="Share a picture"
          href={summaryHash(key)}
        >
          <Icon name="share" />
        </a>
      </div>
      {scope === "week" ? (
        <WeekDays dates={dates} noted={noted} />
      ) : (
        <MonthDays dates={dates} noted={noted} />
      )}
      <section class="grid-sum" aria-label="Progress">
        <h2>Habits</h2>
        <p class="muted">
          {total.done} of {total.planned} done
          {total.bonus > 0 && ` · +${total.bonus} extra`}
        </p>
      </section>
      <PageChips dates={past} />
      <div ref={names.ref}>
        <GridTable focus={dates.includes(now) ? now : null} scrollKey={`${scope}${key}`}>
          <thead>
            <tr>
              <th scope="col" class="grid-corner">
                <span class="visually-hidden">Habit</span>
              </th>
              {dates.map((d, i) => (
                <th
                  key={d}
                  scope="col"
                  class={`grid-day ${d === now ? "is-today" : ""} ${weekday(d) > 4 ? "is-weekend" : ""}`}
                  data-date={d}
                >
                  <a
                    href={dayHash(d, now)}
                    aria-current={d === now ? "date" : undefined}
                    class={noted.has(d) ? "has-note" : ""}
                  >
                    <span class="visually-hidden">
                      {parts.labels[i]}
                      {noted.has(d) && ", has a note"}
                    </span>
                    <small aria-hidden="true">{LETTERS[weekday(d)]}</small>
                    <span class="grid-date" aria-hidden="true">
                      {Number(d.slice(8))}
                    </span>
                  </a>
                </th>
              ))}
              {["Goal", "Done", "🔥"].map((title) => (
                <th key={title} scope="col" class="grid-total">
                  {title}
                  {title === "🔥" && <span class="visually-hidden"> Streak</span>}
                </th>
              ))}
            </tr>
          </thead>
          {shown.map((page) => (
            <PageRows key={page.id} page={page} showTitle={pageId === "all"} {...parts} />
          ))}
          {scope === "month" && <ScoreRow list={inView} dates={dates} />}
        </GridTable>
      </div>
      <DropLine />
      <p class="hint grid-hint">
        Tap a square to tick it. Hold it to skip the day or add a note. Hold a name to edit or move
        the habit.
      </p>
      {past.length > 1 && inView.length > 0 && (
        <ScoreChart habits={inView} dates={dates} name={periodLabel(scope, key)} />
      )}
      <NotesCard scope={scope} periodKey={key} />
    </div>
  );
}

/** The scrolling table. It opens with today in the middle, and arrow keys walk the squares. */
function GridTable(props: {
  focus: ISODate | null;
  scrollKey: string;
  children: ComponentChildren;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const column = box?.querySelector<HTMLElement>(`th[data-date="${props.focus}"]`);
    if (!box) return;
    box.scrollLeft = column ? column.offsetLeft - (box.clientWidth - column.offsetWidth) / 2 : 0;
  }, [props.scrollKey]);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: keys move between the buttons inside.
    <div class="grid-scroll" ref={ref} onKeyDown={walk}>
      <table class="grid">{props.children}</table>
    </div>
  );
}

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
};

function walk(e: KeyboardEvent) {
  const step = STEPS[e.key];
  const cell = (e.target as HTMLElement).closest("td");
  if (!step || !cell || e.altKey) return;
  const rows = [...(cell.closest("table")?.querySelectorAll("tr[data-sort-habit]") ?? [])];
  const row = cell.parentElement as HTMLTableRowElement;
  let at = rows.indexOf(row);
  let column = cell.cellIndex;
  let next: HTMLElement | null | undefined;
  do {
    at += step[0];
    column += step[1];
    if (column < 1) return; // The name; the arrows stay on the squares.
    const td = (rows[at] as HTMLTableRowElement | undefined)?.cells[column];
    if (!td) return;
    next = td.querySelector<HTMLElement>("button");
  } while (!next);
  e.preventDefault();
  next.focus();
  next.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function PageRows(props: GridParts & { page: Page; showTitle: boolean }) {
  const { page, dates, showTitle, ...rest } = props;
  const list = sectionsByPage.value.get(page.id) ?? [];
  const showHeaders = list.length > 1 || list.some((s) => s.name !== GENERAL_SECTION);
  return (
    <>
      {showTitle && (
        <tbody>
          <tr class="grid-page">
            <th scope="rowgroup" colSpan={dates.length + 4}>
              <span>
                {page.emoji} {page.name}
              </span>
            </th>
          </tr>
        </tbody>
      )}
      {list.map((s) => (
        <SectionRows
          key={s.id}
          section={s}
          open={!page.archivedAt}
          showHeader={showHeaders}
          dates={dates}
          {...rest}
        />
      ))}
    </>
  );
}

function SectionRows(props: GridParts & { section: Section; showHeader: boolean; open: boolean }) {
  const { section, showHeader, dates, labels, names, cells } = props;
  const list = (habitsBySection.value.get(section.id) ?? []).filter(inPeriod(dates));
  const collapsed = showHeader && section.collapsed;
  const sum = sumOver(list, dates);
  const item = { kind: "section", id: section.id, fixed: !props.open } as const;
  return (
    <tbody data-sort-section={props.open ? section.id : undefined} data-sort-page={section.pageId}>
      {showHeader && (
        <tr class="grid-section" data-sort-end={collapsed || list.length === 0 ? "" : undefined}>
          <th scope="rowgroup" colSpan={dates.length + 1}>
            <div class="grid-name" data-sort-source>
              <Grip label={section.name} fixed={item.fixed} {...names.grab(item)} />
              <button
                type="button"
                class="section-toggle"
                aria-expanded={!collapsed}
                onKeyDown={moveByKeys(section.name, (step) =>
                  nudgeSection(section.id, step, inPeriod(dates)),
                )}
                {...names.press(item, () => {
                  void updateSection(section, { collapsed: !section.collapsed });
                })}
              >
                <span class="section-name">
                  {section.emoji} {section.name}
                </span>
                <span class="grid-sub score">
                  {sum.achieved}/{sum.goal}
                </span>
                <Icon name="chevron" size={16} />
              </button>
            </div>
          </th>
          <Totals {...sum} />
        </tr>
      )}
      {!collapsed &&
        list.map((h) => (
          <HabitCells
            key={h.id}
            habit={h}
            open={props.open}
            dates={dates}
            labels={labels}
            names={names}
            cells={cells}
          />
        ))}
      {!showHeader && list.length === 0 && (
        <tr>
          <th scope="row" class="muted grid-empty" colSpan={dates.length + 4}>
            No habits here yet.
          </th>
        </tr>
      )}
    </tbody>
  );
}

function HabitCells(props: GridParts & { habit: Habit; open: boolean }) {
  const { habit, dates, labels, names, cells } = props;
  const item = { kind: "habit", id: habit.id, fixed: !props.open } as const;
  const now = today.value;
  // Tab enters a row at one square; the arrow keys do the rest.
  const usable = dates.filter((d) => canTick(d) && isActiveOn(habit, d));
  const tabStop = usable.includes(now) ? now : usable[0];
  const upTo = dates.findLast((d) => d <= now) ?? now;
  const run = streak(habit, upTo);
  const sum = sumOver([habit], dates);
  return (
    <tr class={`c-${habit.color}`} data-sort-habit={habit.id}>
      <th scope="row">
        <div class="grid-name" data-sort-source>
          <Grip label={habit.name} fixed={item.fixed} {...names.grab(item)} />
          <button
            type="button"
            data-row
            class="grid-habit"
            title={habit.name}
            onKeyDown={moveByKeys(habit.name, (step) =>
              nudgeHabit(habit.id, step, inPeriod(dates)),
            )}
            {...names.press(item, () => openMenu(item))}
          >
            <span class="habit-emoji" aria-hidden="true">
              {habit.emoji}
            </span>
            <span>
              <span class="habit-name" dir="auto">
                {habit.name}
              </span>
              <span class="grid-sub" aria-hidden="true">
                {sum.achieved}/{sum.goal} <StreakBadge streak={run} />
              </span>
            </span>
          </button>
          <MoreButton label={habit.name} onClick={() => openMenu(item)} />
        </div>
      </th>
      {dates.map((date, i) => {
        const state = cellState(habit, date, now, getEntry);
        const className = `cell is-${state} ${date === now ? "is-today" : ""} ${weekday(date) > 4 ? "is-weekend" : ""}`;
        if (state === "none" || !canTick(date))
          return (
            <td key={date} class={className}>
              <span class="cell-box" />
            </td>
          );
        return (
          <td key={date} class={className}>
            <button
              type="button"
              class="cell-box"
              data-sort-source
              tabIndex={date === tabStop ? 0 : -1}
              aria-pressed={state === "done" || state === "extra"}
              aria-label={`${habit.name}, ${labels[i]}, ${CELL_WORDS[state]}`}
              {...cells.press({ kind: "cell", id: habit.id, date }, () => {
                void toggleHabit(habit, date);
              })}
            >
              {(state === "done" || state === "extra") && <Icon name="check" size={14} />}
            </button>
          </td>
        );
      })}
      <Totals {...sum}>
        {run.current > 0 ? (
          <StreakBadge streak={run} />
        ) : (
          <span class="muted" aria-hidden="true">
            –
          </span>
        )}
        <span class="visually-hidden">
          {run.current > 0 ? streakWords(run.current, run.unit) : "none"}
        </span>
      </Totals>
    </tr>
  );
}

const sumOver = (list: Habit[], dates: readonly ISODate[]) => ({
  goal: list.reduce((n, h) => n + targetOver(h, dates, getEntry), 0),
  achieved: list.reduce((n, h) => n + doneOver(h, dates, getEntry), 0),
});

/** Goal, done (green once met), and the streak passed in. */
function Totals(props: { goal: number; achieved: number; children?: ComponentChildren }) {
  const { goal, achieved } = props;
  return (
    <>
      <td class="grid-total">{goal}</td>
      <td class={`grid-total ${goal > 0 && achieved >= goal ? "is-met" : ""}`}>{achieved}</td>
      <td class="grid-total">{props.children}</td>
    </>
  );
}

function ScoreRow({ list, dates }: { list: Habit[]; dates: readonly ISODate[] }) {
  const now = today.value;
  const total = score(
    list,
    dates.filter((d) => d <= now),
  );
  return (
    <tfoot>
      <tr>
        <th scope="row">Done %</th>
        {dates.map((d) => {
          const { percent } = score(list, d <= now ? [d] : []);
          return <td key={d}>{percent ?? ""}</td>;
        })}
        <td class="grid-total" colSpan={3}>
          {total.percent === null ? "" : `${total.percent}%`}
        </td>
      </tr>
    </tfoot>
  );
}
