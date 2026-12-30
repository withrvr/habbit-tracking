import { dayHash, go } from "../../app/router";
import type { Habit, ISODate } from "../../domain/types";
import { toggleHabit, updateSection } from "../../state/actions";
import { currentPageId, sections, selectedPageId, today } from "../../state/app";
import { type NextUp as Next, nextUp } from "../../state/live";
import { todosLeft } from "../../ui/DayScore";
import { unfoldPage } from "./DayPage";
import { factsOf } from "./facts";

const TITLES: Record<Exclude<Next, "done" | null>["when"], string> = {
  due: "Now",
  overdue: "Late",
  later: "Next",
};

const DOUBLE_TAP_MS = 400;
let lastTap = Number.NEGATIVE_INFINITY;

/** One thing at a time: what waits first, on whichever page it is, with one button. */
export function NextUp() {
  const next = nextUp.value;
  if (!next) return null;
  if (next === "done")
    return (
      <section class="next" aria-label="Next">
        <h2 class="quiet-title">Next</h2>
        <div class="next-box">
          <span class="next-emoji" aria-hidden="true">
            🎉
          </span>
          <p class="next-text">
            <strong>All habits done</strong>
            <small>{todosLeft(today.value) || "Nothing left today"}</small>
          </p>
          <a class="btn btn-block" href="#/report/eod">
            See the day
          </a>
        </div>
      </section>
    );
  const { habit, date, when, waiting } = next;
  const { time, rest } = factsOf(habit, date);
  const facts = [time, ...rest].filter(Boolean).join(" · ");
  return (
    <section class="next" aria-label="Next">
      <h2 class={`quiet-title is-${when}`}>
        {TITLES[when]}
        {waiting > 1 && <span> · {waiting} waiting</span>}
      </h2>
      <div class="next-box">
        <button type="button" class="next-habit" onClick={() => void jump(habit, date)}>
          <span class="next-emoji" aria-hidden="true">
            {habit.emoji || "•"}
          </span>
          <span class="next-text">
            <span class="visually-hidden">Show </span>
            <strong dir="auto">{habit.name}</strong>
            <small>{facts || "Anytime today"}</small>
          </span>
        </button>
        <button
          type="button"
          class="btn btn-primary btn-block"
          aria-label={`Done: ${habit.name}`}
          onClick={(e) => {
            // The next habit takes this one's place: a double tap must not tick that one too.
            if (e.timeStamp - lastTap < DOUBLE_TAP_MS) return;
            lastTap = e.timeStamp;
            void toggleHabit(habit, date);
          }}
        >
          Done
        </button>
      </div>
    </section>
  );
}

/** To its row, wherever it is. */
async function jump(habit: Habit, date: ISODate) {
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
