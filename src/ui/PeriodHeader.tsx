import { go, periodHash } from "../app/router";
import { effectiveTheme } from "../app/theme";
import { periodLabel, periodOf, relativePeriod, type Scope, shiftPeriod } from "../domain/dates";
import { saveSettings, today } from "../state/app";
import { openSheet } from "../state/sheet";
import { Icon } from "./Icon";

/** ‹ This week › with the calendar behind its title. The same on every day, week and month. */
export function PeriodHeader({ scope, periodKey }: { scope: Scope; periodKey: string }) {
  const now = periodOf(scope, today.value);
  const label = periodLabel(scope, periodKey);
  const relative = relativePeriod(scope, periodKey, today.value);
  const dark = effectiveTheme.value === "dark";
  const to = (key: string) => go(periodHash(scope, key, today.value));
  const back = scope === "day" ? "Back to today" : `Back to this ${scope}`;
  // "Wed" over "2 Dec 2026"; a week or month is one piece.
  const [main, rest] = label.split(", ");
  return (
    <header class="day-head">
      <button
        type="button"
        class="icon-btn"
        aria-label={`Previous ${scope}`}
        onClick={() => to(shiftPeriod(scope, periodKey, -1))}
      >
        <Icon name="left" />
      </button>
      <h1 class="day-heading">
        <button
          type="button"
          class="day-title"
          onClick={() => openSheet({ kind: "calendar", scope, key: periodKey })}
        >
          <span class="visually-hidden">
            Choose a date. Showing {label}
            {relative && `, ${relative.toLowerCase()}`}
          </span>
          <strong aria-hidden="true">{relative ?? main}</strong>
          <small aria-hidden="true">{relative ? label : (rest ?? scope)}</small>
        </button>
      </h1>
      <button
        type="button"
        class="icon-btn"
        aria-label={`Next ${scope}`}
        onClick={() => to(shiftPeriod(scope, periodKey, 1))}
      >
        <Icon name="right" />
      </button>
      <button
        type="button"
        class={`icon-btn back-today ${periodKey === now ? "is-hidden" : ""}`}
        aria-label={back}
        title={back}
        onClick={() => to(now)}
      >
        <Icon name="today" />
      </button>
      <button
        type="button"
        class="icon-btn"
        aria-label={dark ? "Use light theme" : "Use dark theme"}
        onClick={() => void saveSettings({ theme: dark ? "light" : "dark" })}
      >
        <Icon name={dark ? "sun" : "moon"} />
      </button>
    </header>
  );
}
