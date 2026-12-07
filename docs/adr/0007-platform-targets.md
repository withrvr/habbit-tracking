# ADR-007: Android and Windows on Chromium; generic standards; no iOS work

- Status: Accepted
- Date: 2026-12-07

## Context

The owner uses Android and Windows only. iOS and Safari need special handling for
install, storage eviction and notifications.

## Decision

- **Tested targets:** Android (Chrome, Edge, Brave) and Windows 11 (Chrome, Edge),
  as a browser tab and as an installed app.
- **Generic web standards only.** Feature-detect, never sniff browsers. No iOS- or
  Safari-specific workarounds, guides or tests. Firefox is best effort.
- Playwright runs Chromium with a Pixel-sized viewport and a desktop viewport.

## Consequences

- Less code and fewer special cases.
- The app may still work on iOS and Firefox, but problems there are P3 unless
  they come from a standards bug in our code.
