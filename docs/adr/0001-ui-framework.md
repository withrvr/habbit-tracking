# ADR-001: Preact + signals, TypeScript, Vite

- Status: Accepted
- Date: 2026-12-07

## Context

The app must load in under a second on a mid-range Android phone, stay under a
50 KB gzipped first load, and render a month grid of up to ~1,000 tappable cells
that update one at a time. Candidates: vanilla TypeScript, Preact, Svelte 5,
React, Solid.

## Decision

**Preact + @preact/signals**, written in **TypeScript (strict)** and built with
**Vite**. Biome for lint and format, Vitest for unit tests, Playwright for
end-to-end tests.

## Consequences

- About 5 KB gzipped for the UI runtime, with familiar JSX.
- Signals update only the cell or row that changed, so the grid needs no
  virtualisation.
- React-only libraries are off the table (fine: ADR-010 rules out UI libraries anyway).

## History

- 2026-12-29: removed `@preact/preset-vite`. Vite compiles JSX itself from the settings in
  `tsconfig.json`; the preset added Babel and an HTML prerenderer we never used, with six
  known vulnerabilities. In development a changed component now reloads the page instead of
  swapping in place; the data is in IndexedDB, so nothing is lost.
