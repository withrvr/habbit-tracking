import { computed, signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { formatLong } from "../domain/dates";
import { GENERAL_SECTION } from "../domain/factory";
import { daysLabel, dayValue, isActiveOn, isPlannedOn, planOn } from "../domain/plan";
import { dayScore } from "../domain/stats";
import type { Habit, ISODate, Page, Section } from "../domain/types";
import { nudgeHabit, nudgeSection, toggleHabit, updateSection } from "../state/actions";
import { getEntry, habits, habitsBySection, sectionsByPage } from "../state/app";
import { openMenu, openSheet } from "../state/sheet";
import { announce } from "../ui/announce";
import { Icon } from "../ui/Icon";
import { dragging, type Sortable } from "../ui/sortable";

/** Pages folded in the All view. Kept until the app closes. */
const foldedPages = signal<ReadonlySet<string>>(new Set());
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
      {showTitle && (
        <h2 class="page-title">
          <button type="button" aria-expanded={!folded} onClick={toggleFold}>
            <span>
              {page.emoji} {page.name}
            </span>
            <Score list={everyone} date={date} />
            <Icon name="chevron" size={18} />
          </button>
        </h2>
      )}
      {!folded && (
        <>
          {sections.map((section) => {
            const planned = active(section).filter((h) => isPlannedOn(h, date));
            // Shown when it has something to do, or when it is empty and waiting for habits.
            // One that only rests today comes out while a habit is dragged, to drop into.
            const rests = habitsBySection.value
              .get(section.id)
              ?.some((h) => !h.archivedAt || isActiveOn(h, date));
            if (planned.length === 0 && (!open || (rests && !draggingHabit.value))) return null;
            return (
              <DaySection
                key={section.id}
                section={section}
                list={planned}
                rests={rests === true}
                showHeader={showHeaders}
                open={open}
                date={date}
                {...rest}
              />
            );
          })}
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
  const s = dayScore(list, date, getEntry);
  return (
    <span class="muted small score">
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
      <div class="card section-card" data-sort-section={dropId} data-sort-page={section.pageId}>
        <p class="empty muted">No habits on this page yet.</p>
      </div>
    );
  }
  return (
    <div
      class="card section-card"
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
            onKeyDown={(e) => {
              const step = altArrow(e);
              if (step)
                void nudgeSection(section.id, step, (h) => isPlannedOn(h, date)).then((moved) =>
                  settle(e, section.name, moved && step),
                );
            }}
            {...sortable.press(item, () => {
              void updateSection(section, { collapsed: !section.collapsed });
            })}
          >
            <span class="section-name">
              {section.emoji} {section.name}
            </span>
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
    <div class="card section-card not-today" data-sort-none>
      <h3 class="section-head">
        <button
          type="button"
          class="section-toggle"
          aria-expanded={unfolded}
          onClick={() => setUnfolded(!unfolded)}
        >
          <span class="section-name">Not today</span>
          <span class="muted small score">{list.length}</span>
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
  const done = dayValue(getEntry(habit.id, date), plan) === 1;
  const planned = isPlannedOn(habit, date);
  const item = { kind: "habit", id: habit.id, fixed: !props.open } as const;
  const when = planned ? "" : `, not planned (${daysLabel(plan.days)})`;
  return (
    <li class="habit-item" data-sort-source data-sort-habit={habit.id}>
      <Grip label={habit.name} fixed={item.fixed} {...sortable.grab(item)} />
      <button
        type="button"
        class={`habit-row c-${habit.color} ${done ? "is-done" : ""}`}
        aria-pressed={done}
        aria-disabled={disabled}
        aria-label={`${habit.name}, ${formatLong(date)}, ${done ? "done" : "not done"}${when}`}
        onKeyDown={(e) => {
          const step = altArrow(e);
          if (step)
            void nudgeHabit(habit.id, step, (h) => isPlannedOn(h, date)).then((moved) =>
              settle(e, habit.name, moved && step),
            );
        }}
        {...sortable.press(item, () => {
          if (!disabled) void toggleHabit(habit, date, plan.doses);
        })}
      >
        <span class="habit-emoji" aria-hidden="true">
          {habit.emoji}
        </span>
        <span class="habit-name" dir="auto">
          {habit.name}
        </span>
        <span class="tick" aria-hidden="true">
          {done && <Icon name="check" size={22} />}
        </span>
      </button>
      <MoreButton label={habit.name} onClick={() => openMenu(item, date)} />
    </li>
  );
}

// ---- moving with a mouse or a keyboard ------------------------------------------------------

/** ⋮⋮: drags at once. Only shown with a mouse; the keyboard uses Alt+↑ and Alt+↓. */
const Grip = ({
  label,
  fixed,
  ...handlers
}: {
  label: string;
  fixed: boolean;
  onPointerDown: (e: PointerEvent) => void;
}) =>
  fixed ? (
    <span class="grip" />
  ) : (
    <span class="grip" title={`Drag to move ${label}`} aria-hidden="true" {...handlers}>
      <Icon name="grip" size={18} />
    </span>
  );

const MoreButton = (props: { label: string; onClick: () => void }) => (
  <button
    type="button"
    class="icon-btn more-btn"
    aria-label={`More for ${props.label}`}
    onClick={props.onClick}
  >
    <Icon name="more" size={20} />
  </button>
);

function altArrow(e: KeyboardEvent): -1 | 1 | null {
  if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return null;
  e.preventDefault();
  return e.key === "ArrowUp" ? -1 : 1;
}

/** Keep the keyboard on the row that moved: a new section means a new element. */
function settle(e: KeyboardEvent, name: string, step: -1 | 1 | false) {
  announce(step ? `${name} moved ${step === -1 ? "up" : "down"}` : `${name} cannot move further`);
  const row = (e.target as HTMLElement).closest<HTMLElement>("[data-sort-source]");
  const id = row?.dataset.sortHabit;
  if (!id) return (e.target as HTMLElement).focus();
  const again = document.querySelector<HTMLElement>(
    `[data-sort-habit="${CSS.escape(id)}"] .habit-row`,
  );
  // Moved into a folded section: its header is the closest place left.
  const sectionId = habits.value.find((h) => h.id === id)?.sectionId ?? "";
  const header = `[data-sort-section="${CSS.escape(sectionId)}"] .section-toggle`;
  (again ?? document.querySelector<HTMLElement>(header))?.focus();
}
