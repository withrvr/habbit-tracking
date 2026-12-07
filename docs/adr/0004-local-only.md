# ADR-004: Local only: no network for data, strict CSP

- Status: Accepted
- Date: 2026-12-07

## Context

This is a private habit diary. The owner wants no accounts, no tracking, and no
network calls.

## Decision

- Habit data never leaves the device except in a file the user exports.
- No analytics, telemetry, third-party scripts, fonts, images or CDNs. System
  fonts and system emoji only.
- CSP `<meta>`: `default-src 'self'; connect-src 'self'; img-src 'self' data: blob:;
  style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'`.
- A Playwright test blocks every other origin and checks the app still works.
- The only possible exception is the optional push relay of ADR-006, if it is
  accepted: off by default, and it would receive reminder **times** only.

## Consequences

- After the first load the app works fully offline.
- Sync between devices is by export and import only (or a synced folder, see
  ROADMAP 0.5.0).
