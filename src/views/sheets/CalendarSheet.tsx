import "../../styles/calendar.css";
import { useState } from "preact/hooks";
import { go, periodHash } from "../../app/router";
import {
  addDays,
  formatLong,
  periodOf,
  periodStart,
  type Scope,
  shiftPeriod,
  weekOrder,
} from "../../domain/dates";
import { DAY_NAMES } from "../../domain/plan";
import { canTick, habits, notes, settings, today } from "../../state/app";
import { score } from "../../state/scores";
import { closeSheet } from "../../state/sheet";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";

const MONTHS = Array.from({ length: 12 }, (_, m) =>
  new Intl.DateTimeFormat("en-GB", { month: "long" }).format(new Date(2026, m, 1)),
);

/** Any day, week or month, two taps from the header (PRODUCT §10). */
export function CalendarSheet({ scope, periodKey }: { scope: Scope; periodKey: string }) {
  const [month, setMonth] = useState(periodOf("month", periodStart(scope, periodKey)));
  const now = today.value;
  const { weekNumbers } = settings.value;
  const first = periodStart("month", month);
  const start = periodStart("week", periodOf("week", first));
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(start, 7 * i)).filter(
    (day1) => periodOf("month", day1) <= month,
  );
  const noted = new Set(notes.value.filter((n) => n.scope === "day").map((n) => n.key));
  const open = (to: Scope, key: string) => {
    closeSheet();
    go(periodHash(to, key, now));
  };
  const [year = "", monthNumber = ""] = month.split("-");
  const startYear = Math.min(
    Number(now.slice(0, 4)),
    ...habits.value.map((h) => Number(h.startDate.slice(0, 4))),
  );
  const lastYear = Math.max(Number(now.slice(0, 4)), Number(year)) + 1;
  const firstYear = Math.min(startYear, Number(year)) - 1;

  return (
    <Sheet title="Go to" onClose={closeSheet}>
      <div class="cal-jump">
        {(["day", "week", "month"] as const).map((s) => (
          <button
            key={s}
            type="button"
            class="btn btn-small"
            onClick={() => open(s, periodOf(s, now))}
          >
            {s === "day" ? "Today" : `This ${s}`}
          </button>
        ))}
      </div>
      <div class="cal-head">
        <button
          type="button"
          class="icon-btn"
          aria-label="Earlier month"
          onClick={() => setMonth(shiftPeriod("month", month, -1))}
        >
          <Icon name="left" />
        </button>
        <select
          aria-label="Month"
          value={monthNumber}
          onChange={(e) => setMonth(`${year}-${e.currentTarget.value}`)}
        >
          {MONTHS.map((name, m) => (
            <option key={name} value={String(m + 1).padStart(2, "0")}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Year"
          value={year}
          onChange={(e) => setMonth(`${e.currentTarget.value}-${monthNumber}`)}
        >
          {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => String(firstYear + i)).map(
            (y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ),
          )}
        </select>
        <button
          type="button"
          class="icon-btn"
          aria-label="Later month"
          onClick={() => setMonth(shiftPeriod("month", month, 1))}
        >
          <Icon name="right" />
        </button>
      </div>
      <table class="cal">
        <thead>
          <tr>
            {weekNumbers && (
              <th scope="col">
                <span class="visually-hidden">Week</span>
              </th>
            )}
            {weekOrder().map((d) => (
              <th key={d} scope="col">
                {DAY_NAMES[d]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((day1) => {
            const week = periodOf("week", day1);
            return (
              <tr key={day1}>
                {weekNumbers && (
                  <th scope="row">
                    <button
                      type="button"
                      class={`cal-week ${week === periodKey ? "is-on" : ""}`}
                      onClick={() => open("week", week)}
                    >
                      <span class="visually-hidden">Open week {Number(week.slice(-2))}</span>
                      <span aria-hidden="true">{week.slice(-3)}</span>
                    </button>
                  </th>
                )}
                {DAY_NAMES.map((_, i) => {
                  const d = addDays(day1, i);
                  const { percent } = canTick(d) ? score(habits.value, [d]) : { percent: null };
                  const status = [
                    percent !== null && `${percent}% done`,
                    noted.has(d) && "has a note",
                  ].filter(Boolean);
                  const classes = [
                    "cal-day",
                    periodOf("month", d) !== month && "is-other",
                    d === now && "is-today",
                    d === periodKey && "is-on",
                    noted.has(d) && "has-note",
                  ];
                  return (
                    <td key={d}>
                      <button
                        type="button"
                        class={classes.filter(Boolean).join(" ")}
                        style={{ "--p": `${percent ?? 0}%` }}
                        aria-label={[formatLong(d), ...status].join(", ")}
                        aria-current={d === now ? "date" : undefined}
                        onClick={() => open("day", d)}
                      >
                        <span>{Number(d.slice(8))}</span>
                        {percent !== null && <i />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" class="btn btn-block" onClick={() => open("month", month)}>
        Open {MONTHS[Number(monthNumber) - 1]} {year}
      </button>
    </Sheet>
  );
}
