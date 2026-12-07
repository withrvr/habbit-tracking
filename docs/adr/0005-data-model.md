# ADR-005: Pages → sections → habits; plan versions; doses; local date strings

- Status: Accepted
- Date: 2026-12-07

## Context

One long list gets crowded (the reference app shows 20+ habits and a fake
"........" divider). The owner wants separate **pages** (e.g. Daily, Gym,
Medicine), **sections** inside a page (Morning, Before office, Night), a
**weekday schedule** for every habit, and medicine that is taken more than once
a day. Editing a habit's days or goal must not change past statistics.

## Decision

- **Page**: a named list (name, emoji, colour, order, `countsInDayScore`).
  Every habit belongs to exactly one page.
- **Section**: a divider row in a page's ordered list (`kind: 'section'`), with
  an optional time and weekday default that new habits under it inherit.
  Deleting a section keeps its habits.
- **Plan versions**: a habit's **weekdays, goal, time, doses and points** live in
  `plan: PlanVersion[]`, each with a `from` date. An edit adds a version from
  today (the default) or, if the user asks, rewrites the current one. Every
  statistic uses the version in force on each date.
- **Doses**: `doses` (default 1) ticks per day, with optional dose times. An entry
  stores `count`; a day is done when `count ≥ doses`, and partly done otherwise.
- **Dates** are local calendar strings (`YYYY-MM-DD`), times are `HH:MM`, and
  timestamps are ISO strings used only for sorting, merging and on-time checks.
- Entries exist only when not empty (no row = not done).

## Consequences

- Analysis can roll up habit → section → page → whole day, and filter by any of
  them.
- Past percentages, streaks and plan lines stay correct after edits.
- Medicine ("2× a day at 08:00 and 20:00") needs no special type.
- The schema carries a version and migrations from the first release.
