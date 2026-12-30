import { computed, signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { formatLong } from "../../domain/dates";
import { GENERAL_SECTION } from "../../domain/factory";
import { isNeededOn } from "../../domain/goals";
import { daysLabel, dayValue, isActiveOn, isPlannedOn, planOn } from "../../domain/plan";
import { isAtRisk, streakWords } from "../../domain/streaks";
import { timeLabel } from "../../domain/times";
import type { Habit, ISODate, Page, Section } from "../../domain/types";
import { nudgeHabit, nudgeSection, toggleHabit, updateSection } from "../../state/actions";
import {
  getEntry,
  habits,
  habitsBySection,
  minutes,
  sectionsByPage,
  settings,
  today,
} from "../../state/app";
import { timingOf } from "../../state/live";
import { score, streak } from "../../state/scores";
import { openMenu, openSheet } from "../../state/sheet";
import { Grip, MoreButton, moveByKeys } from "../../ui/drag/moving";
import { dragging, type Sortable } from "../../ui/drag/sortable";
import { Icon } from "../../ui/Icon";
import { StreakBadge } from "../../ui/StreakBadge";
import { Tick } from "../../ui/Tick";
import { TwoColumns } from "../../ui/TwoColumns";
import { factsOf } from "./facts";

/** Pages folded in the All view. Kept until the app closes. */
const foldedPages = signal<ReadonlySet<string>>(new Set());
export function unfoldPage(id: string) {
  if (foldedPages.value.has(id))
    foldedPages.value = new Set([...foldedPages.value].filter((x) => x !== id));
}
const draggingHabit = computed(() => dragging.value?.item.kind === "habit");

interface DayProps {
  date: ISODate;
  disabled: boolean;
  sortable: Sortable;
}

export function DayPage(props: DayProps & { page: Page; showTitle: boolean }) {
  const { page, date, showTitle, ...rest } = props;
  const sections = sectionsByPage.value.get(page.id) ?? [];
  const showHeaders = sections.length > 1 || sections.some((s) => s.name !== GENERAL_SECTION);
  const active = (s: Section) =>
    (habitsBySection.value.get(s.id) ?? []).filter((h) => isActiveOn(h, date));
  const plannedIn = (s: Section) => active(s).filter((h) => isPlannedOn(h, date));
  const rests = (s: Section) =>
    habitsBySection.value.get(s.id)?.some((h) => !h.archivedAt || isActiveOn(h, date)) === true;
  const everyone = sections.flatMap(active);
  const others = everyone.filter((h) => !isPlannedOn(h, date));
  const folded = showTitle && foldedPages.value.has(page.id);
  const last = sections.at(-1);
  const open = page.archivedAt === null;

  function toggleFold() {
    const next = new Set(foldedPages.value);
    if (!next.delete(page.id)) next.add(page.id);
    foldedPages.value = next;
  }

  return (
    <section class="page-block" aria-label={page.name}>
      {showTitle ? (
        <h2 class="page-title">
          <button type="button" aria-expanded={!folded} onClick={toggleFold}>
            <span>
              {page.emoji} {page.name}
            </span>
            <Score list={everyone} date={date} />
            <Icon name="chevron" size={18} />
          </button>
        </h2>
      ) : (
        <h2 class="visually-hidden">{page.name}</h2>
      )}
      {!folded && (
        <>
          <TwoColumns
            items={sections}
            size={(s) => {
              const { length } = plannedIn(s);
              // One that only rests today takes no room, also while a drag brings it out.
              return length > 0 || !rests(s) ? 1.5 + length : 0;
            }}
          >
            {(section) => {
              const planned = plannedIn(section);
              // Shown when it has something to do, or when it is empty and waiting for habits.
              // One that only rests today comes out while a habit is dragged, to drop into.
              const resting = rests(section);
              if (planned.length === 0 && (!open || (resting && !draggingHabit.value))) return null;
              return (
                <DaySection
                  key={section.id}
                  section={section}
                  list={planned}
                  rests={resting}
                  showHeader={showHeaders}
                  open={open}
                  date={date}
                  {...rest}
                />
              );
            }}
          </TwoColumns>
          {others.length > 0 && <NotToday list={others} date={date} open={open} {...rest} />}
          {everyone.length === 0 &&
            habits.value.some((h) => h.pageId === page.id && !h.archivedAt) && (
              <p class="empty muted">
                No habits were tracked yet on this day. Hold a habit on a later day, choose Edit,
                and set an earlier “Tracked from” date.
              </p>
            )}
          {open && (
            <button
              type="button"
              class="add-row"
              onClick={() => openSheet({ kind: "new-habit", date, sectionId: last?.id ?? null })}
            >
              <Icon name="plus" size={18} /> New habit
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Score({ list, date }: { list: Habit[]; date: ISODate }) {
  const s = score(list, [date]);
  return (
    <span class="count">
      {s.done}/{s.planned}
    </span>
  );
}

function DaySection(
  props: DayProps & {
    section: Section;
    list: Habit[];
    rests: boolean;
    showHeader: boolean;
    open: boolean;
  },
) {
  const { section, list, sortable, showHeader, date } = props;
  const collapsed = showHeader && section.collapsed;
  const item = { kind: "section", id: section.id, fixed: !props.open } as const;
  // Nothing can be dropped on an archived page.
  const dropId = props.open ? section.id : undefined;
  if (!showHeader && list.length === 0) {
    return (
      <div class="section-block" data-sort-section={dropId} data-sort-page={section.pageId}>
        <p class="empty muted">No habits on this page yet.</p>
      </div>
    );
  }
  return (
    <div
      class="section-block"
      data-sort-source
      data-sort-section={dropId}
      data-sort-page={section.pageId}
    >
      {showHeader && (
        <h3 class="section-head" data-sort-end={collapsed || list.length === 0 ? "" : undefined}>
          <Grip label={section.name} fixed={item.fixed} {...sortable.grab(item)} />
          <button
            type="button"
            class="section-toggle"
            aria-expanded={!collapsed}
            onKeyDown={moveByKeys(section.name, (step) =>
              nudgeSection(section.id, step, (h) => isPlannedOn(h, date)),
            )}
            {...sortable.press(item, () => {
              void updateSection(section, { collapsed: !section.collapsed });
            })}
          >
            <span class="section-name">
              {section.emoji} {section.name}
            </span>
            {section.defaults.time && (
              <span class="section-time">
                {timeLabel({ time: section.defaults.time }, settings.value)}
              </span>
            )}
            <Score list={list} date={date} />
            <Icon name="chevron" size={18} />
          </button>
          <MoreButton label={section.name} onClick={() => openMenu(item, date)} />
        </h3>
      )}
      {!collapsed &&
        (list.length > 0 ? (
          <ul class="habit-list">
            {list.map((h) => (
              <HabitRow key={h.id} habit={h} {...props} />
            ))}
          </ul>
        ) : (
          <button
            type="button"
            class="empty-section muted"
            onClick={() => openSheet({ kind: "new-habit", date, sectionId: section.id })}
          >
            {props.rests ? "Nothing planned today." : "Empty. Tap to add a habit."}
          </button>
        ))}
    </div>
  );
}

/** Habits that rest on this weekday. They can still be ticked, as an extra. */
function NotToday({ list, ...rest }: DayProps & { list: Habit[]; open: boolean }) {
  const [unfolded, setUnfolded] = useState(false);
  return (
    <div class="section-block not-today" data-sort-none>
      <h3 class="section-head">
        <button
          type="button"
          class="section-toggle"
          aria-expanded={unfolded}
          onClick={() => setUnfolded(!unfolded)}
        >
          <span class="section-name">Not today</span>
          <span class="count">{list.length}</span>
          <Icon name="chevron" size={18} />
        </button>
      </h3>
      {unfolded && (
        <ul class="habit-list">
          {list.map((h) => (
            <HabitRow key={h.id} habit={h} {...rest} />
          ))}
        </ul>
      )}
    </div>
  );
}

function HabitRow(props: DayProps & { habit: Habit; open: boolean }) {
  const { habit, date, sortable, disabled } = props;
  const plan = planOn(habit, date);
  const value = dayValue(getEntry(habit.id, date), plan);
  const done = value === 1;
  const skipped = value === null;
  const planned = isPlannedOn(habit, date);
  const item = { kind: "habit", id: habit.id, date, fixed: !props.open } as const;
  const count = getEntry(habit.id, date)?.count ?? 0;
  const timing = timingOf(habit, date);
  const run = streak(habit, date);
  const atRisk =
    date === today.value &&
    !skipped &&
    isAtRisk(isNeededOn(habit, date, getEntry), done, timing, minutes.value);
  // Read by eye beside and below the name, and by a screen reader after it.
  const { time, rest } = factsOf(habit, date);
  const label = [
    habit.name,
    formatLong(date),
    done ? "done" : skipped ? "skipped" : "not done",
    !planned && `not planned (${daysLabel(plan.days)})`,
    time,
    ...rest.filter((f) => f !== "skipped"),
    run.current > 0 && `streak ${streakWords(run.current, run.unit)}`,
    run.current > 0 && atRisk && "ends today if not done",
  ];
  return (
    <li class="habit-item" data-sort-source data-sort-habit={habit.id}>
      <Grip label={habit.name} fixed={item.fixed} {...sortable.grab(item)} />
      <button
        type="button"
        data-row
        class={`habit-row c-${habit.color} is-${timing} ${done ? "is-done" : ""}`}
        aria-pressed={done}
        aria-disabled={disabled}
        onKeyDown={moveByKeys(habit.name, (step) =>
          nudgeHabit(habit.id, step, (h) => isPlannedOn(h, date)),
        )}
        {...sortable.press(item, () => {
          if (!disabled) void toggleHabit(habit, date);
        })}
      >
        <span class="visually-hidden">{label.filter(Boolean).join(", ")}</span>
        <span class="habit-emoji" aria-hidden="true">
          {habit.emoji}
        </span>
        <span class="habit-text" aria-hidden="true">
          <span class="habit-name" dir="auto">
            {habit.name}
          </span>
          {(rest.length > 0 || run.current > 0) && (
            <span class="habit-facts">
              <StreakBadge streak={run} atRisk={atRisk} />
              <span>{rest.join(" · ")}</span>
            </span>
          )}
        </span>
        {time && (
          <span class="habit-time" aria-hidden="true">
            {time}
          </span>
        )}
        <Tick done={done} count={count} doses={plan.doses} />
      </button>
      <MoreButton label={habit.name} onClick={() => openMenu(item, date)} />
    </li>
  );
}
