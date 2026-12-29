import { useRef, useState } from "preact/hooks";
import {
  autoBackup,
  chooseBackupFolder,
  dismissBackupNudge,
  resumeAutoBackup,
} from "../app/backup";
import { dayHash, go } from "../app/router";
import { effectiveTheme } from "../app/theme";
import { addDays, formatLong, relativeDay } from "../domain/dates";
import { GENERAL_SECTION } from "../domain/factory";
import { dayValue, isActiveOn, isPlannedOn, planOn } from "../domain/plan";
import { dayScore } from "../domain/stats";
import type { Habit, ISODate, Page, Section } from "../domain/types";
import {
  activePages,
  currentPageId,
  getEntry,
  habits,
  habitsBySection,
  meta,
  sectionsByPage,
  selectedPageId,
  setTheme,
  today,
  toggleHabit,
} from "../state/app";
import { Icon } from "../ui/Icon";
import { ProgressRing } from "../ui/ProgressRing";
import { useLongPress } from "../ui/useLongPress";
import { HabitSheet } from "./HabitSheet";
import { Onboarding } from "./Onboarding";

type SheetState = { mode: "add"; sectionId: string | null } | { mode: "edit"; habit: Habit } | null;

export function Today({ date: routeDate, openAdd }: { date: ISODate | null; openAdd: boolean }) {
  const date = routeDate ?? today.value;
  const [sheet, setSheet] = useState<SheetState>(openAdd ? { mode: "add", sectionId: null } : null);
  const dateInput = useRef<HTMLInputElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const pages = activePages.value;
  if (pages.length === 0 && !sheet) {
    return <Onboarding onAdd={() => setSheet({ mode: "add", sectionId: null })} />;
  }

  const pageId = currentPageId.value;
  const shownPages: Page[] = pageId === "all" ? pages : pages.filter((p) => p.id === pageId);
  const isFuture = date > today.value;
  const allHabits = habits.value.filter((h) => h.archivedAt === null);
  const scopeHabits = pageId === "all" ? allHabits : allHabits.filter((h) => h.pageId === pageId);
  const score = dayScore(scopeHabits, date, getEntry);
  const rel = relativeDay(date, today.value);
  const goTo = (d: ISODate) => go(dayHash(d, today.value));
  const sectionPageId = pageId && pageId !== "all" ? pageId : (pages[0]?.id ?? null);
  const firstSectionId = sectionPageId
    ? (sectionsByPage.value.get(sectionPageId)?.[0]?.id ?? null)
    : null;
  const closeSheet = () => {
    setSheet(null);
    if (openAdd) go("#/today", true);
  };
  const dark = effectiveTheme.value === "dark";

  return (
    <div class="today">
      <header class="day-head">
        <button
          type="button"
          class="icon-btn"
          aria-label="Previous day"
          onClick={() => goTo(addDays(date, -1))}
        >
          <Icon name="left" />
        </button>
        <button
          type="button"
          class="day-title"
          aria-label={`Choose a date. Showing ${formatLong(date)}`}
          onClick={() => {
            const el = dateInput.current;
            if (!el) return;
            try {
              el.showPicker();
            } catch {
              el.focus();
            }
          }}
        >
          <strong>{rel ?? formatLong(date).split(",")[0]}</strong>
          <small>{formatLong(date)}</small>
        </button>
        <input
          ref={dateInput}
          class="visually-hidden"
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={date}
          onChange={(e) => e.currentTarget.value && goTo(e.currentTarget.value)}
        />
        <button
          type="button"
          class="icon-btn"
          aria-label="Next day"
          onClick={() => goTo(addDays(date, 1))}
        >
          <Icon name="right" />
        </button>
        <button
          type="button"
          class={`icon-btn back-today ${date === today.value ? "is-hidden" : ""}`}
          aria-label="Back to today"
          title="Back to today"
          onClick={() => go("#/today")}
        >
          <Icon name="today" />
        </button>
        <button
          type="button"
          class="icon-btn"
          aria-label={dark ? "Use light theme" : "Use dark theme"}
          onClick={() => void setTheme(dark ? "light" : "dark")}
        >
          <Icon name={dark ? "sun" : "moon"} />
        </button>
      </header>

      <section class="card summary" aria-label="Progress">
        <ProgressRing percent={score.percent} />
        <div>
          <strong class="summary-big">
            {score.done}/{score.planned} done
          </strong>
          <small class="muted">
            {pageId === "all" ? "All pages" : (pages.find((p) => p.id === pageId)?.name ?? "")}
            {isFuture ? " · in the future" : ""}
          </small>
        </div>
      </section>

      {pages.length > 1 && (
        <nav class="chips" aria-label="Pages">
          {pages.map((p) => {
            const s = dayScore(
              allHabits.filter((h) => h.pageId === p.id),
              date,
              getEntry,
            );
            return (
              <button
                key={p.id}
                type="button"
                class={`chip ${pageId === p.id ? "is-on" : ""}`}
                aria-pressed={pageId === p.id}
                onClick={() => {
                  selectedPageId.value = p.id;
                }}
              >
                {p.emoji} {p.name}{" "}
                <span class="chip-count">
                  {s.done}/{s.planned}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            class={`chip ${pageId === "all" ? "is-on" : ""}`}
            aria-pressed={pageId === "all"}
            onClick={() => {
              selectedPageId.value = "all";
            }}
          >
            All
          </button>
        </nav>
      )}

      <BackupBanner hasHabits={allHabits.length > 0} />

      {isFuture && <p class="notice">This day is in the future. You can tick it when it comes.</p>}

      <div
        class="day-list"
        onPointerDown={(e) => {
          if (e.pointerType === "touch") swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy))
            goTo(addDays(date, dx < 0 ? 1 : -1));
        }}
      >
        {shownPages.map((page) => (
          <PageBlock
            key={page.id}
            page={page}
            date={date}
            disabled={isFuture}
            showTitle={pageId === "all"}
            onEdit={(habit) => setSheet({ mode: "edit", habit })}
          />
        ))}
      </div>

      <button
        type="button"
        class="fab"
        aria-label="New habit"
        onClick={() => setSheet({ mode: "add", sectionId: firstSectionId })}
      >
        <Icon name="plus" size={26} />
      </button>

      {sheet?.mode === "add" && (
        <HabitSheet
          mode="add"
          sectionId={sheet.sectionId ?? firstSectionId}
          date={date}
          onClose={closeSheet}
        />
      )}
      {sheet?.mode === "edit" && (
        <HabitSheet mode="edit" habit={sheet.habit} onClose={() => setSheet(null)} />
      )}
    </div>
  );
}

function PageBlock(props: {
  page: Page;
  date: ISODate;
  disabled: boolean;
  showTitle: boolean;
  onEdit: (h: Habit) => void;
}) {
  const sections = sectionsByPage.value.get(props.page.id) ?? [];
  const showHeaders = sections.length > 1 || sections.some((s) => s.name !== GENERAL_SECTION);
  const blocks = sections
    .map((section) => ({
      section,
      list: (habitsBySection.value.get(section.id) ?? []).filter((h) => isActiveOn(h, props.date)),
    }))
    .filter((b) => b.list.length > 0);
  const anyHabits = sections.some((s) => (habitsBySection.value.get(s.id) ?? []).length > 0);

  return (
    <section class="page-block" aria-label={props.page.name}>
      {props.showTitle && (
        <h2 class="page-title">
          {props.page.emoji} {props.page.name}
        </h2>
      )}
      {blocks.length === 0 && (
        <p class="empty muted">
          {anyHabits
            ? "No habits were tracked yet on this day. Long-press a habit on a later day to set an earlier start date."
            : "No habits on this page yet. Tap + to add one."}
        </p>
      )}
      {blocks.map(({ section, list }) => (
        <SectionBlock
          key={section.id}
          section={section}
          list={list}
          date={props.date}
          disabled={props.disabled}
          showHeader={showHeaders}
          onEdit={props.onEdit}
        />
      ))}
    </section>
  );
}

function SectionBlock(props: {
  section: Section;
  list: Habit[];
  date: ISODate;
  disabled: boolean;
  showHeader: boolean;
  onEdit: (h: Habit) => void;
}) {
  const score = dayScore(props.list, props.date, getEntry);
  return (
    <div class="card section-card">
      {props.showHeader && (
        <h3 class="section-head">
          <span>
            {props.section.emoji} {props.section.name}
          </span>
          <span class="muted small">
            {score.done}/{score.planned}
          </span>
        </h3>
      )}
      <ul class="habit-list">
        {props.list.map((h) => (
          <HabitRow
            key={h.id}
            habit={h}
            date={props.date}
            disabled={props.disabled}
            onEdit={props.onEdit}
          />
        ))}
      </ul>
    </div>
  );
}

function HabitRow(props: {
  habit: Habit;
  date: ISODate;
  disabled: boolean;
  onEdit: (h: Habit) => void;
}) {
  const { habit, date } = props;
  const plan = planOn(habit, date);
  const value = dayValue(getEntry(habit.id, date), plan) ?? 0;
  const done = value === 1;
  const planned = isPlannedOn(habit, date);
  const press = useLongPress(
    () => props.onEdit(habit),
    () => {
      if (!props.disabled) void toggleHabit(habit, date, plan.doses);
    },
  );
  return (
    <li>
      <button
        type="button"
        class={`habit-row c-${habit.color} ${done ? "is-done" : ""} ${planned ? "" : "is-unplanned"}`}
        aria-pressed={done}
        aria-disabled={props.disabled}
        aria-label={`${habit.name}, ${formatLong(date)}, ${done ? "done" : "not done"}. Long-press to edit.`}
        {...press}
      >
        <span class="habit-emoji" aria-hidden="true">
          {habit.emoji}
        </span>
        <span class="habit-name">{habit.name}</span>
        <span class="tick" aria-hidden="true">
          {done && <Icon name="check" size={22} />}
        </span>
      </button>
    </li>
  );
}

const NUDGE_AGAIN_DAYS = 14;

/** Keeps automatic backup visible without opening Menu: resume it, or suggest turning it on. */
function BackupBanner({ hasHabits }: { hasHabits: boolean }) {
  const s = autoBackup.value;
  if (s.state === "paused" || s.state === "failed") {
    return (
      <div class="notice banner" role="status">
        <span>
          {s.state === "paused" ? "Automatic backup is paused." : "Automatic backup stopped."}
        </span>
        <button
          type="button"
          class="btn btn-small"
          onClick={() => void (s.state === "paused" ? resumeAutoBackup() : chooseBackupFolder())}
        >
          {s.state === "paused" ? "Resume" : "Choose folder"}
        </button>
      </div>
    );
  }
  const dismissed = meta.value.backupNudgeDismissedAt;
  const recentlyDismissed =
    dismissed && Date.now() - Date.parse(dismissed) < NUDGE_AGAIN_DAYS * 86_400_000;
  if (s.state !== "off" || !hasHabits || recentlyDismissed) return null;
  return (
    <div class="notice banner" role="status">
      <span>Keep a backup automatically in a folder on this device.</span>
      <button type="button" class="btn btn-small" onClick={() => void chooseBackupFolder()}>
        Turn on
      </button>
      <button type="button" class="btn btn-small" onClick={() => void dismissBackupNudge()}>
        Not now
      </button>
    </div>
  );
}
