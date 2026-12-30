import { dayHash } from "../../app/router";
import { addDays, formatLong, periodDates, periodOf, weekday, weekOrder } from "../../domain/dates";
import { DAY_NAMES } from "../../domain/plan";
import type { ISODate } from "../../domain/types";
import { today } from "../../state/app";
import { dayPercent } from "../../state/scores";
import { Fill } from "../../ui/Fill";

/** The days of a week or a month as blocks that fill up. Each opens its day. */

const say = (date: ISODate, percent: number | null, noted: boolean) =>
  [formatLong(date), percent !== null && `${percent}%`, noted && "has a note"]
    .filter(Boolean)
    .join(", ");

interface Props {
  dates: readonly ISODate[];
  /** Days with a note. */
  noted: ReadonlySet<ISODate>;
}

export function WeekDays({ dates, noted }: Props) {
  const now = today.value;
  return (
    <nav class="week-days" aria-label="Days of the week">
      {dates.map((d) => {
        const percent = d <= now ? dayPercent(d) : null;
        return (
          <a
            key={d}
            href={dayHash(d, now)}
            class={d === now ? "is-today" : ""}
            aria-current={d === now ? "date" : undefined}
          >
            <span class="visually-hidden">{say(d, percent, noted.has(d))}</span>
            <Fill percent={percent} class={d > now ? "is-ahead" : ""}>
              <span aria-hidden="true">{percent}</span>
            </Fill>
            <span class="day-name" aria-hidden="true">
              {DAY_NAMES[weekday(d)]}
            </span>
          </a>
        );
      })}
    </nav>
  );
}

export function MonthDays({ dates, noted }: Props) {
  const now = today.value;
  const [first = now, last = now] = [dates[0], dates.at(-1)];
  // Whole weeks: the days of the months beside it take their place, quietly.
  const all: ISODate[] = [];
  const end = periodDates("week", periodOf("week", last)).at(-1) ?? last;
  const start = periodDates("week", periodOf("week", first))[0] ?? first;
  for (let d = start; d <= end; d = addDays(d, 1)) all.push(d);
  return (
    <nav class="month-days" aria-label="Days of the month">
      {weekOrder().map((d) => (
        <span key={d} class="day-name" aria-hidden="true">
          {DAY_NAMES[d]}
        </span>
      ))}
      {all.map((d) => {
        const other = d < first || d > last;
        const percent = d <= now && !other ? dayPercent(d) : null;
        return (
          <a
            key={d}
            href={dayHash(d, now)}
            class={`${d === now ? "is-today" : ""} ${other ? "is-other" : ""} ${noted.has(d) ? "has-note" : ""}`}
            aria-current={d === now ? "date" : undefined}
          >
            <span class="visually-hidden">{say(d, percent, noted.has(d))}</span>
            <Fill percent={percent} class={d > now || other ? "is-ahead" : ""}>
              <span aria-hidden="true">{Number(d.slice(8))}</span>
            </Fill>
          </a>
        );
      })}
    </nav>
  );
}
