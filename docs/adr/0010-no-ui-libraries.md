# ADR-010: No UI, chart or drag-and-drop libraries; bundle budget

- Status: Accepted
- Date: 2026-12-07

## Context

Chart libraries weigh 40–200 KB, drag-and-drop libraries 15–45 KB, and UI kits
more. The app needs four simple chart types, one sortable list behaviour that must
coexist with long-press, and a small set of components.

## Decision

- Hand-written SVG charts: line (with the plan line), bar, grouped bar, ring,
  heatmap.
- A custom pointer-events sortable (long-press to drag, auto-scroll, keyboard
  fallback).
- Own components (sheet, toast, checkbox, calendar, time picker, emoji picker).
- **Budget**, enforced by `size-limit` in CI: initial JS ≤ 40 KB gz, initial CSS ≤ 8 KB gz,
  CSS of all screens opened later ≤ 7.5 KB gz, each lazy route ≤ 25 KB gz, the font ≤ 90 KB,
  service worker ≤ 15 KB gz.

## Consequences

- More code of our own, covered by tests.
- Analytics, Compare and Templates are lazy routes, so the Day view never pays
  for them.

## History

- 2026-12-29: the 10 KB for CSS counts what the first screen loads, as for JS; styles of
  screens opened later (charts, paper) have 5 KB of their own.
- 2026-12-30: 2 KB of CSS less at the start and 1 KB more later, and a limit for the font that
  came with the Focus look (ADR-012).
- 2026-12-31: 1.5 KB more later, for the water in charts (ADR-013) and for the first start and the
  colour settings, whose styles moved there from what every start loads.
