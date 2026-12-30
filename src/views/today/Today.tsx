import { useEffect, useRef, useState } from "preact/hooks";
import { back, dayHash, go } from "../../app/router";
import { addDays } from "../../domain/dates";
import { isActiveOn } from "../../domain/plan";
import type { ISODate } from "../../domain/types";
import { drop, updateSection } from "../../state/actions";
import {
  activePages,
  canTick,
  currentPageId,
  habits,
  meta,
  pagesFrom,
  sections,
  selectedPageId,
  settings,
  today,
  todos,
  updateMeta,
} from "../../state/app";
import { type Waiting, waiting } from "../../state/live";
import { missed } from "../../state/notices";
import { goodDays, score } from "../../state/scores";
import { openMenu, openSheet, sheet } from "../../state/sheet";
import { DropLine } from "../../ui/drag/DropLine";
import { dragging, useSortable } from "../../ui/drag/sortable";
import { Icon } from "../../ui/Icon";
import { lazy } from "../../ui/lazy";
import { PeriodHeader } from "../../ui/PeriodHeader";
import { ProgressRing } from "../../ui/ProgressRing";
import { NotesCard } from "../notes/NotesCard";
import { BackupBanner } from "./BackupBanner";
import { DayPage, unfoldPage } from "./DayPage";
import { Onboarding } from "./Onboarding";
import { PageChips } from "./PageChips";
import { TodoCard } from "./TodoCard";

const MissedCard = lazy(() => import("./MissedCard"));

export function Today(props: { date: ISODate | null; add: "habit" | "note" | null }) {
  const { date: routeDate, add } = props;
  const date = routeDate ?? today.value;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const sortable = useSortable({
    onMenu: (item) => {
      seenHoldTip();
      openMenu(item, date);
    },
    onDrop: (item, to) => {
      seenHoldTip();
      drop(item, to);
    },
  });

  // An app-icon shortcut opens a form over Today; closing it goes back to where one was.
  const [adding, setAdding] = useState(add !== null);
  useEffect(() => {
    if (add === "habit") openSheet({ kind: "new-habit", date: today.value, sectionId: null });
    if (add === "note") openSheet({ kind: "note", scope: "day", key: today.value });
  }, [add]);
  useEffect(() => {
    if (!adding || sheet.value) return;
    setAdding(false);
    back("#/today");
  }, [adding, sheet.value]);

  if (activePages.value.length === 0 && pagesFrom(date).length === 0)
    return <Onboarding period={{ scope: "day", periodKey: date }} />;

  const pageId = currentPageId.value;
  const isFuture = date > today.value;
  const locked = !canTick(date);
  const total = score(habits.value, [date]);
  const todosLeft = todos.value.filter((t) => t.date === date && !t.done).length;
  const streak = goodDays(date);
  const goTo = (d: ISODate) => go(dayHash(d, today.value));

  return (
    <div
      class="today"
      onPointerDown={(e) => {
        const own = (e.target as HTMLElement).closest(".chip-row, input, textarea");
        swipe.current =
          settings.value.swipe && e.pointerType === "touch" && !own
            ? { x: e.clientX, y: e.clientY }
            : null;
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
      <PeriodHeader scope="day" periodKey={date} />

      <section class="card summary" aria-label="Progress">
        <ProgressRing percent={total.percent} />
        <div>
          <strong class="summary-big">
            {total.done}/{total.planned} done
          </strong>
          <small class="muted">
            Whole day
            {total.bonus > 0 && ` · +${total.bonus} extra`}
            {isFuture && " · in the future"}
            {streak > 1 && ` · 🔥 ${streak} good days`}
            {todosLeft > 0 && ` · ${todosLeft} to-do${todosLeft === 1 ? "" : "s"} left`}
          </small>
        </div>
      </section>

      <PageChips dates={[date]} addTo={date}>
        {date === today.value && <NowChip />}
      </PageChips>
      {date === today.value && missed.value.length > 0 && <MissedCard />}
      <BackupBanner hasHabits={habits.value.some((h) => isActiveOn(h, today.value))} />
      {locked && <p class="notice">This day is in the future. You can tick it when it comes.</p>}

      <div class="day-list" ref={sortable.ref}>
        {pagesFrom(date).map((page) => (
          <DayPage
            key={page.id}
            page={page}
            date={date}
            disabled={locked}
            showTitle={pageId === "all"}
            sortable={sortable}
          />
        ))}
        {!meta.value.holdTipSeen && total.planned > 0 && (
          <p class="hint hold-tip">Hold a habit to edit, move or drag it.</p>
        )}
      </div>
      <DropLine />
      <TodoCard date={date} />
      <NotesCard scope="day" periodKey={date} />
    </div>
  );
}

/** Jumps to the first habit that is due, on whichever page it is. */
function NowChip() {
  const { list, timing } = waiting.value;
  const first = list[0];
  if (!first) return null;
  async function jump({ habit, date }: Waiting) {
    if (date !== today.value) go(dayHash(date, today.value));
    if (currentPageId.value !== "all") selectedPageId.value = habit.pageId;
    unfoldPage(habit.pageId);
    const section = sections.value.find((s) => s.id === habit.sectionId);
    if (section?.collapsed) await updateSection(section, { collapsed: false });
    requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(
        `[data-sort-habit="${CSS.escape(habit.id)}"] [data-row]`,
      );
      row?.scrollIntoView({ block: "center" });
      row?.focus({ preventScroll: true });
    });
  }
  return (
    <button type="button" class={`chip now-chip is-${timing}`} onClick={() => void jump(first)}>
      <Icon name="clock" size={16} /> {timing === "due" ? "Now" : "Overdue"} {list.length}
    </button>
  );
}

/** The tip shows on touch screens until a row is held once. */
const seenHoldTip = () => {
  if (!meta.value.holdTipSeen) void updateMeta({ holdTipSeen: true });
};
