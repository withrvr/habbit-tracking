# ADR-005: Page → section → habit; plan versions; doses; local date strings

- Status: Accepted
- Date: 2026-12-07

## Context

One long list gets crowded (the reference app shows 20+ habits and a fake
"........" divider). The owner wants separate **pages** (e.g. Daily, Gym,
Medicine), **sections** inside a page (Morning, Before office, Night), a
**weekday schedule** for every habit, and medicine that is taken more than once
a day. Editing a habit's days or goal must not change past statistics.

## Decision

- **Strict hierarchy: page → section → habit.** Every habit has a `pageId` and a
  `sectionId`; the section always belongs to that page.
- **Page**: all the habits of one area (name, emoji, colour, order). Every page
  counts in the whole-day score: a habit is a habit, whichever page it is on.
- **Section**: its own record (name, emoji, order, collapsed, defaults for new
  habits' weekdays and time) that divides a page for display and tracking. A new
  page gets one section, "General", whose header is hidden while it is the only
  one. Deleting a section moves its habits to a neighbouring section (or deletes
  them, if the user chooses); a page always keeps at least one section.
- Habits are ordered inside their section; sections are ordered inside their page.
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

- Analysis rolls up habit → section → page → whole day by plain ids, and filters
  by any of them; no position-based guessing of which section a habit is in.
- Moving a habit to another section or page moves its history with it.

## History

- 2026-12-07: sections changed from divider rows in the habit list to their own
  records, with every habit belonging to page → section → habit.
- Past percentages, streaks and plan lines stay correct after edits.
- Medicine ("2× a day at 08:00 and 20:00") needs no special type.
- The schema carries a version and migrations from the first release.
