import { useEffect, useRef, useState } from "preact/hooks";
import { dayHash, go } from "../app/router";
import { addDays } from "../domain/dates";
import { isActiveOn } from "../domain/plan";
import { dayScore } from "../domain/stats";
import type { ISODate } from "../domain/types";
import { drop } from "../state/actions";
import {
  activePages,
  currentPageId,
  getEntry,
  habits,
  meta,
  pagesFrom,
  today,
  todos,
  updateMeta,
} from "../state/app";
import { openMenu, openSheet, sheet } from "../state/sheet";
import { DropLine } from "../ui/DropLine";
import { PeriodHeader } from "../ui/PeriodHeader";
import { ProgressRing } from "../ui/ProgressRing";
import { dragging, useSortable } from "../ui/sortable";
import { BackupBanner } from "./BackupBanner";
import { DayPage } from "./DayPage";
import { NotesCard } from "./NotesCard";
import { Onboarding } from "./Onboarding";
import { PageChips } from "./PageChips";
import { TodoCard } from "./TodoCard";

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
      drop(item, to);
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
  const isFuture = date > today.value;
  const score = dayScore(habits.value, date, getEntry);
  const todosLeft = todos.value.filter((t) => t.date === date && !t.done).length;
  const goTo = (d: ISODate) => go(dayHash(d, today.value));

  return (
    <div class="today">
      <PeriodHeader scope="day" periodKey={date} />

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
            {todosLeft > 0 && ` · ${todosLeft} to-do${todosLeft === 1 ? "" : "s"} left`}
          </small>
        </div>
      </section>

      <PageChips dates={[date]} addTo={date} />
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
        {pagesFrom(date).map((page) => (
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
      <TodoCard date={date} />
      <NotesCard scope="day" periodKey={date} />
    </div>
  );
}

/** The tip shows on touch screens until a row is held once. */
const seenHoldTip = () => {
  if (!meta.value.holdTipSeen) void updateMeta({ holdTipSeen: true });
};
