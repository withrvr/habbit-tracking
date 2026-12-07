# ADR-006: Notifications without a server; optional push relay

- Status: Proposed (layers 1–3 accepted; the relay waits for the owner's decision)
- Date: 2026-12-07

## Context

The owner wants per-habit reminders at the habit's time, a morning brief (06:00:
today's plan and how yesterday went) and an end-of-day report. A web page cannot
schedule a notification for later and then stop running. Notification Triggers
(`showTrigger`) never shipped in stable browsers. Periodic Background Sync
fires when the browser chooses, not at exact times. Exact times while the app is
closed therefore need either a push from a server, or the operating system's
calendar. Targets are Android and Windows on Chromium (ADR-007).

## Decision

Build these layers with **no server**:

1. **In-app scheduler**: while the app is open or in a background tab, notifications
   fire on time through `registration.showNotification`, with Done and Snooze
   actions handled by the service worker.
2. **Windows: start on sign-in.** The installed app can be set to start when you
   sign in (Chrome and Edge both offer this for installed apps). It then runs the
   in-app scheduler all day, so Windows gets exact-time reminders with no server.
3. **Calendar export (.ics)**: recurring events with alarms for each reminder, the
   morning brief and the end-of-day report, each linking back into the app.
   Imported once into Google Calendar, they ring on the Android phone at exact
   times. The text in the calendar is fixed; live numbers show when the app opens.

**Optional layer 4, not yet decided: a push relay.** A Cloudflare Worker with a
cron trigger, in the owner's own account (free tier), that stores only the push
subscription, the timezone and reminder times, and sends an **empty** push. The
service worker wakes up, reads IndexedDB and writes the text on the device. Off
by default. This would be the only network use (ADR-004).

## Consequences

- Android without the relay: exact reminders come from the calendar; the app's
  own notifications work while it is open.
- Brave on Android blocks web push unless "Use Google services for push messaging"
  is turned on in its settings. The app tells the user this when it detects Brave.
- If the relay is accepted, it becomes ROADMAP version 0.7.1 with its own
  `docs/PUSH_RELAY.md`.
