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
- **Budget**, enforced by `size-limit` in CI: initial JS ≤ 40 KB gz, initial CSS ≤ 10 KB gz,
  CSS of all screens opened later ≤ 5 KB gz, each lazy route ≤ 25 KB gz, service worker
  ≤ 15 KB gz.

## Consequences

- More code of our own, covered by tests.
- Analytics, Compare and Templates are lazy routes, so the Day view never pays
  for them.

## History

- 2026-12-29: the 10 KB for CSS counts what the first screen loads, as for JS; styles of
  screens opened later (charts, paper) have 5 KB of their own.
