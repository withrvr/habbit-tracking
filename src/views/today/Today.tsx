import { useEffect, useRef, useState } from "preact/hooks";
import { back, dayHash, go } from "../../app/router";
import { wide } from "../../app/screen";
import { addDays, formatWhole } from "../../domain/dates";
import { isActiveOn } from "../../domain/plan";
import type { ISODate } from "../../domain/types";
import { drop } from "../../state/actions";
import {
  activePages,
  canTick,
  currentPageId,
  habits,
  meta,
  pagesFrom,
  settings,
  today,
  updateMeta,
} from "../../state/app";
import { missed } from "../../state/notices";
import { dayPercent, score } from "../../state/scores";
import { openMenu, openSheet, sheet } from "../../state/sheet";
import { DayScore } from "../../ui/DayScore";
import { DropLine } from "../../ui/drag/DropLine";
import { dragging, useSortable } from "../../ui/drag/sortable";
import { Fill } from "../../ui/Fill";
import { Icon } from "../../ui/Icon";
import { lazy } from "../../ui/lazy";
import { BackToNow, PeriodHeader, PeriodSteps, PeriodTitle } from "../../ui/PeriodHeader";
import { ThemeButton } from "../../ui/ThemeButton";
import { NotesCard } from "../notes/NotesCard";
import { BackupBanner } from "./BackupBanner";
import { DayPage } from "./DayPage";
import { NextUp } from "./NextUp";
import { PageChips } from "./PageChips";
import { TodoCard } from "./TodoCard";

const Onboarding = lazy(() => import("./Onboarding"));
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
  const locked = !canTick(date);
  const total = score(habits.value, [date]);
  const period = { scope: "day", periodKey: date } as const;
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
      {wide.value ? (
        <PeriodHeader {...period}>
          <AddButton date={date} />
        </PeriodHeader>
      ) : (
        <Hero date={date} />
      )}

      {date === today.value && <NextUp />}
      <PageChips dates={[date]} />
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
      <div class="columns">
        <TodoCard date={date} />
        <NotesCard scope="day" periodKey={date} />
      </div>
    </div>
  );
}

/** The day as a block that fills up. On a wide screen the panel at the left does this. */
function Hero({ date }: { date: ISODate }) {
  const period = { scope: "day", periodKey: date } as const;
  return (
    <header class="hero">
      <Fill percent={dayPercent(date)}>
        <div class="hero-bar">
          <PeriodTitle {...period}>
            {formatWhole(date, today.value, true)}
            <Icon name="days" size={18} />
          </PeriodTitle>
          <PeriodSteps {...period} />
          <AddButton date={date} />
        </div>
        <section class="score" aria-label="Progress">
          <DayScore date={date} />
        </section>
        <div class="hero-foot">
          <BackToNow {...period} />
          <ThemeButton />
        </div>
      </Fill>
    </header>
  );
}

const AddButton = ({ date }: { date: ISODate }) => (
  <button
    type="button"
    class="icon-btn add-btn"
    aria-label="Add a habit, section or page"
    onClick={() => openSheet({ kind: "add", date })}
  >
    <Icon name="plus" />
  </button>
);

/** The tip shows on touch screens until a row is held once. */
const seenHoldTip = () => {
  if (!meta.value.holdTipSeen) void updateMeta({ holdTipSeen: true });
};
