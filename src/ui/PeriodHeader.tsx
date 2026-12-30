import type { ComponentChildren } from "preact";
import { go, periodHash } from "../app/router";
import {
  formatWhole,
  periodLabel,
  periodOf,
  relativePeriod,
  type Scope,
  shiftPeriod,
} from "../domain/dates";
import { today } from "../state/app";
import { openSheet } from "../state/sheet";
import { Icon } from "./Icon";

/** The pieces of the top of a day, a week or a month, the same everywhere. */

interface Period {
  scope: Scope;
  periodKey: string;
}

/** What is on screen, with the calendar behind it. */
export function PeriodTitle(props: Period & { children?: ComponentChildren }) {
  const { scope, periodKey } = props;
  const relative = relativePeriod(scope, periodKey, today.value);
  const label = periodLabel(scope, periodKey);
  return (
    <h1 class="period-title">
      <button type="button" onClick={() => openSheet({ kind: "calendar", scope, key: periodKey })}>
        <span class="visually-hidden">
          Choose a date. Showing {label}
          {relative && `, ${relative.toLowerCase()}`}
        </span>
        <span aria-hidden="true">{props.children ?? relative ?? label}</span>
      </button>
    </h1>
  );
}

/** ‹ and ›. */
export function PeriodSteps({ scope, periodKey }: Period) {
  const to = (by: -1 | 1) => go(periodHash(scope, shiftPeriod(scope, periodKey, by), today.value));
  return (
    <>
      <button
        type="button"
        class="icon-btn"
        aria-label={`Previous ${scope}`}
        onClick={() => to(-1)}
      >
        <Icon name="left" />
      </button>
      <button type="button" class="icon-btn" aria-label={`Next ${scope}`} onClick={() => to(1)}>
        <Icon name="right" />
      </button>
    </>
  );
}

/** Always takes its place, so changing the day never moves the page (#14). */
export function BackToNow({ scope, periodKey }: Period) {
  const now = periodOf(scope, today.value);
  const words = scope === "day" ? "Back to today" : `Back to this ${scope}`;
  return (
    <button
      type="button"
      class={`icon-btn back-today ${periodKey === now ? "is-hidden" : ""}`}
      aria-label={words}
      title={words}
      onClick={() => go(periodHash(scope, now, today.value))}
    >
      <Icon name="today" />
    </button>
  );
}

/** The title, what to say about it, and the way to other days, weeks or months. */
export function PeriodHeader(
  props: Period & { title?: string; sub?: ComponentChildren; children?: ComponentChildren },
) {
  const { scope, periodKey, title } = props;
  const relative = relativePeriod(scope, periodKey, today.value);
  const label =
    scope === "day" ? formatWhole(periodKey, today.value) : periodLabel(scope, periodKey);
  return (
    <header class="page-head">
      <div class="page-head-text">
        <PeriodTitle {...props}>{title ?? relative ?? label}</PeriodTitle>
        {(props.sub || title || relative) && (
          <p class="page-sub">
            {label}
            {props.sub}
          </p>
        )}
      </div>
      <div class="page-tools">
        {scope === "day" && <BackToNow {...props} />}
        <PeriodSteps {...props} />
        {props.children}
      </div>
    </header>
  );
}
