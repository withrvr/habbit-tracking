import { useEffect, useRef, useState } from "preact/hooks";
import { dayHash, go } from "../app/router";
import { effectiveTheme } from "../app/theme";
import { addDays, formatLong, relativeDay } from "../domain/dates";
import { isActiveOn } from "../domain/plan";
import { dayScore } from "../domain/stats";
import type { ISODate } from "../domain/types";
import { moveHabit, moveSection } from "../state/actions";
import {
  activePages,
  currentPageId,
  getEntry,
  habits,
  meta,
  pages,
  selectedPageId,
  setTheme,
  today,
  updateMeta,
} from "../state/app";
import { openMenu, openSheet, sheet } from "../state/sheet";
import { DropLine } from "../ui/DropLine";
import { Icon } from "../ui/Icon";
import { ProgressRing } from "../ui/ProgressRing";
import { dragging, useSortable } from "../ui/sortable";
import { BackupBanner } from "./BackupBanner";
import { DayPage } from "./DayPage";
import { Onboarding } from "./Onboarding";

export function Today({ date: routeDate, openAdd }: { date: ISODate | null; openAdd: boolean }) {
  const date = routeDate ?? today.value;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const sortable = useSortable({
    onMenu: (item) => {
      seenHoldTip();
      openMenu(item, date);
    },
    onDrop: (item, to) => {
      seenHoldTip();
      if (item.kind === "habit") void moveHabit(item.id, to.parentId, to.beforeId);
      else if (item.kind === "section") void moveSection(item.id, to.parentId, to.beforeId);
    },
  });

  // The "New habit" shortcut opens the form over Today; closing it leaves plain Today.
  const [adding, setAdding] = useState(openAdd);
  useEffect(() => {
    if (openAdd) openSheet({ kind: "new-habit", date: today.value, sectionId: null });
  }, [openAdd]);
  useEffect(() => {
    if (!adding || sheet.value) return;
    setAdding(false);
    go("#/today", true);
  }, [adding, sheet.value]);

  if (activePages.value.length === 0) return <Onboarding />;

  const pageId = currentPageId.value;
  // A page archived later still shows on the days it was in use.
  const shown = pages.value
    .filter((p) => (pageId === "all" ? !p.archivedAt || date < p.archivedAt : p.id === pageId))
    .sort((a, b) => a.order - b.order);
  const isFuture = date > today.value;
  const score = dayScore(habits.value, date, getEntry);
  const goTo = (d: ISODate) => go(dayHash(d, today.value));

  return (
    <div class="today">
      <DayHeader date={date} goTo={goTo} />

      <section class="card summary" aria-label="Progress">
        <ProgressRing percent={score.percent} />
        <div>
          <strong class="summary-big">
            {score.done}/{score.planned} done
          </strong>
          <small class="muted">
            Whole day
            {score.bonus > 0 && ` · +${score.bonus} extra`}
            {isFuture && " · in the future"}
          </small>
        </div>
      </section>

      <PageChips date={date} />
      <BackupBanner hasHabits={habits.value.some((h) => isActiveOn(h, today.value))} />
      {isFuture && <p class="notice">This day is in the future. You can tick it when it comes.</p>}

      <div
        class="day-list"
        ref={sortable.ref}
        onPointerDown={(e) => {
          swipe.current = e.pointerType === "touch" ? { x: e.clientX, y: e.clientY } : null;
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          // Letting go of a dragged row is not a swipe.
          if (!s || dragging.value) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy))
            goTo(addDays(date, dx < 0 ? 1 : -1));
        }}
      >
        {shown.map((page) => (
          <DayPage
            key={page.id}
            page={page}
            date={date}
            disabled={isFuture}
            showTitle={pageId === "all"}
            sortable={sortable}
          />
        ))}
        {!meta.value.holdTipSeen && score.planned > 0 && (
          <p class="hint hold-tip">Hold a habit to edit, move or drag it.</p>
        )}
      </div>
      <DropLine />
    </div>
  );
}

/** The tip shows on touch screens until a row is held once. */
const seenHoldTip = () => {
  if (!meta.value.holdTipSeen) void updateMeta({ holdTipSeen: true });
};

function DayHeader({ date, goTo }: { date: ISODate; goTo: (d: ISODate) => void }) {
  const dateInput = useRef<HTMLInputElement>(null);
  const dark = effectiveTheme.value === "dark";
  return (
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
        <strong>{relativeDay(date, today.value) ?? formatLong(date).split(",")[0]}</strong>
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
  );
}

/** Page switcher. Long-press or right-click a page for its actions. */
function PageChips({ date }: { date: ISODate }) {
  const current = currentPageId.value;
  const hold = useSortable({
    onMenu: (item) => openSheet({ kind: "page", id: item.id }),
    onDrop: () => undefined,
  });
  return (
    <div class="chip-row">
      <nav class="chips" aria-label="Pages">
        <div class="chips-inner" ref={hold.ref}>
          {activePages.value.map((p) => {
            const s = dayScore(
              habits.value.filter((h) => h.pageId === p.id),
              date,
              getEntry,
            );
            return (
              <button
                key={p.id}
                type="button"
                data-sort-source
                class={`chip ${current === p.id ? "is-on" : ""}`}
                aria-pressed={current === p.id}
                {...hold.press({ kind: "page", id: p.id }, () => {
                  selectedPageId.value = p.id;
                })}
              >
                {p.emoji} {p.name}{" "}
                <span class="chip-count">
                  {s.done}/{s.planned}
                </span>
              </button>
            );
          })}
          {activePages.value.length > 1 && (
            <button
              type="button"
              class={`chip ${current === "all" ? "is-on" : ""}`}
              aria-pressed={current === "all"}
              onClick={() => {
                selectedPageId.value = "all";
              }}
            >
              All
            </button>
          )}
        </div>
      </nav>
      <button
        type="button"
        class="icon-btn add-btn"
        aria-label="Add a habit, section or page"
        onClick={() => openSheet({ kind: "add", date })}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
