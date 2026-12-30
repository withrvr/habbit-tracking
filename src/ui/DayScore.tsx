import type { ISODate } from "../domain/types";
import { habits, today, todos } from "../state/app";
import { goodDays, score } from "../state/scores";

/** "2 to-dos left", or nothing. */
export function todosLeft(date: ISODate): string {
  const left = todos.value.filter((t) => t.date === date && !t.done).length;
  return left > 0 ? `${left} to-do${left === 1 ? "" : "s"} left` : "";
}

/** "44%, 4 of 9 done": the one number of the day, over every page. */
export function DayScore({ date }: { date: ISODate }) {
  const total = score(habits.value, [date]);
  const run = goodDays(date);
  const more = [
    total.bonus > 0 && `+${total.bonus} extra`,
    date > today.value && "in the future",
    run > 1 && `🔥 ${run} good days`,
    todosLeft(date),
  ].filter(Boolean);
  return (
    <>
      {total.percent !== null && (
        <p class="score-number">
          {total.percent}
          <small>%</small>
        </p>
      )}
      <p class="score-words">
        <strong>
          {total.planned === 0 && total.done === 0
            ? "Nothing planned"
            : `${total.done} of ${total.planned} done`}
        </strong>
        {more.length > 0 && <span>{more.join(" · ")}</span>}
      </p>
    </>
  );
}
