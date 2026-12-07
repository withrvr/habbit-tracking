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
