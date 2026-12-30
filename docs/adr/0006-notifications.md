# ADR-006: Browser notifications only; no server

- Status: Accepted
- Date: 2026-12-07

## Context

The owner wants per-habit reminders at the habit's time, a morning brief (06:00:
today's plan and how yesterday went) and an end-of-day report. A web page cannot
schedule a notification for later and then stop running: Notification Triggers
never shipped, Periodic Background Sync fires when the browser chooses, and
exact times with the app closed need a push server or calendar files. The owner
decided: **no server and nothing extra for now**; browser notifications are
enough, and if they do not arrive in some situation, that is acceptable.

## Decision

- **Browser notifications only**, fired by an in-app scheduler through
  `registration.showNotification` while the app is open (a tab, or the installed
  app's window, even minimised). Done and Snooze actions are handled by the
  service worker; no `push` handler. With several tabs open, one of them reminds
  (Web Locks).
- When the app is closed, nothing fires. Today shows what was missed on the next
  open.
- The app works fully when notifications are blocked or unsupported.
- Windows tip: the installed app can start on sign-in (Chrome and Edge), which
  keeps reminders arriving all day.
- **Future scope** (ROADMAP, After 1.0), only if needed: calendar (`.ics`) alarms,
  or web push through a small relay that stores only reminder times.

## Consequences

- No server, no network use, no extra setup.
- On Android, reminders arrive only while the app is open or recently used.

## History

- 2026-12-07: proposed with calendar export and an optional push relay; the owner
  chose browser notifications only, and moved both to future scope.
- 2026-12-29: built in 0.7.0 as decided.
