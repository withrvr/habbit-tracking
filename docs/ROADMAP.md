# ROADMAP

**Habit Tracker** · [github.com/withrvr/habbit-tracking](https://github.com/withrvr/habbit-tracking)

[PRODUCT.md](PRODUCT.md) says what each screen does, [ARCHITECTURE.md](ARCHITECTURE.md)
how it is built, and [adr/](adr/) why.

## What this project is

A personal, offline-first habit tracker that runs entirely in the browser, installable
as an app on Android and Windows. Habits are organised into **pages** (Daily, Gym,
Medicine …) and **sections** (Morning, Before office, Night …). Each habit has its
**weekdays**, an optional **time**, **doses**, a **goal**, a **streak** and
**reminders**. **Stats** show the whole day or any page or section, compare any two
periods in percentages, and draw what you did against **what you planned**. All data
stays on the device, and one file backs it all up.

## Principles

- **Local only.** No server for data, no accounts, no tracking (ADR-004).
- **Start empty.** No default habits; templates are offered, never imposed.
- **History stays true.** Edits apply from a date; the past never changes (ADR-005).
- **Never lose data.** Confirm or Undo every destructive action; validated, previewed
  imports; backup reminders.
- **Light and fast.** Under 50 KB gzipped first load; no UI libraries (ADR-010).
- **Generic standards** for Android and Windows on Chromium (ADR-007).
- **Small, usable steps.** Every version deploys and is usable on its own.

## Non-goals (before 1.0)

- Accounts, cloud sync, sharing between users, social features.
- Ads, premium, promotion, telemetry.
- iOS- or Safari-specific work (ADR-007).
- Storing habit data on any server (the optional relay stores reminder times only).

## Versions (ADR-008)

- **0.y.0** is a milestone below, with its "Done when" list. **0.y.z** are
  follow-ups found while using it, each added here as its own section.
- One branch `version/0.y.z-<slug>` and one pull request per version; the merge
  commit is tagged `v0.y.z`; [CHANGELOG.md](CHANGELOG.md) has a section per version.

| Version | Name | Size |
|---|---|---|
| 0.0.0 | First plan | done |
| 0.0.1 | Project setup and plan follow-ups | this PR |
| 0.1.0 | Scaffold and basic daily tracker | 2–3 days |
| 0.2.0 | Pages, sections, weekdays and habit management | 3 days |
| 0.3.0 | Grids, calendar and notes | 2–3 days |
| 0.4.0 | Time, doses, goals and streaks | 3 days |
| 0.5.0 | Settings, backup and templates | 2–3 days |
| 0.6.0 | Stats, plan line and compare | 4 days |
| 0.7.0 | Reminders and reports | 3 days |
| 0.7.1 | Push relay (only if approved) | 1–2 days |
| 0.8.0 | Print and share | 2 days |
| 0.9.0 | Polish and hardening | 2 days |
| 1.0.0 | Stable for daily use | — |

---

## 0.0.1: Project setup and plan follow-ups

Repository files, GitHub templates, ADRs, and the plan split into ROADMAP, PRODUCT
and ARCHITECTURE. New in the plan: pages, the weekday schedule with plan versions,
doses, the plan-vs-actual line, whole-day analysis by page and section, Android and
Windows as the only targets, and the PR-only flow into `master`.

**Done when:** merged through a pull request; `master` protected; tag `v0.0.1`.

## 0.1.0: Scaffold and basic daily tracker

- Vite + Preact + TS + Biome + Vitest + Playwright; `package.json` version 0.1.0;
  `.node-version`; npm in Dependabot.
- CI workflow (check, e2e, build, size budget) and the GitHub Pages deploy from `master`.
- Design tokens, light and dark themes, app shell with the tab bar, hash router.
- Manifest, icons, custom service worker (offline), CSP.
- First launch with no habits: **Add my first habit** (creates the "Daily" page) and
  one template (**Daily essentials**).
- Today: add a habit (name + emoji), tick and untick, previous and next day, swipe.
- IndexedDB `Store`, `storage.persist()`, schema version 1 with pages and plan versions
  already in the model.

**Done when:** installed on an Android phone and on Windows, it opens offline; ticks
survive reloads; CI is green; the live site is on Pages; first JS ≤ 40 KB gz.

## 0.2.0: Pages, sections, weekdays and habit management

- **Pages:** create, rename, emoji, colour, reorder, archive; page chips with progress
  in Today; **All** view; default page; counts-in-day-score switch.
- **Sections** (page → section → habit): every page has at least one; add, start a
  new section at any habit, rename, collapse, progress, default weekdays and time,
  move with their habits, delete (habits move up).
- **Weekday schedule:** chips and presets in the habit sheet; "Not today" group;
  changes apply from today (plan versions).
- Long-press sheet: edit, emoji picker, colour, move to page, duplicate, archive and
  restore, delete with Undo.
- **Drag and drop** with auto-scroll: habits within and across sections, sections
  with their habits; keyboard reorder.
- Page templates: Gym, Medicine (empty), Study & DSA, Morning routine.

**Done when:** a Daily, a Gym and a Medicine page each hold their own habits; the Daily
page is divided into Morning / Evening / Night sections, each with its own progress; a
habit dragged into another section belongs to it; a Mon-Wed-Fri habit is absent on Tuesday and its
past % does not change when its days are edited.

## 0.3.0: Grids, calendar and notes

- Week and Month grids with page filter, sticky names, today highlight, planned and
  non-planned cells, skipped state, tap to tick.
- Calendar jump sheet; deep links; back button.
- Notes per day, week and month; Notes tab with filter and search.

**Done when:** any date, week or month is two taps away; a month of ticks can be fixed
from the grid; notes show in the matching views.

## 0.4.0: Time, doses, goals and streaks

- **Time per habit** (anytime, part of day, at, range); day parts in Settings;
  section time; due now and overdue; the **Now** chip.
- **Doses** per day with dose times (medicine); part-done cells.
- Goals (day, week, month) and points; Goal and Achieved columns.
- **Per-habit streaks** (current, best, at risk) everywhere; overall streak.

**Done when:** "Metformin 2× at 08:00 and 20:00" shows half done after one tick;
Gym 18:00–20:00 is marked due at 18:30 and overdue at 20:01; streak tests pass for
skipped and non-planned days.

## 0.5.0: Settings, backup and templates

- Schema-driven Settings (all groups in PRODUCT §16).
- Export and import (full, settings only, template) with preview, Replace or Merge,
  and an automatic backup before Replace.
- Save a page as a template; more template packs.
- Backup reminder; **daily auto-backup to a chosen folder on Windows**; storage status;
  reset and erase.

**Done when:** export → erase → import gives identical data; a Windows folder receives
a dated backup each day the app opens; a bad file is rejected with a clear message.

## 0.6.0: Stats, plan line and compare

- Filters: range and scope (whole day, pages, sections, habit).
- Dashboard tiles; breakdown table Page → Section → Habit.
- Charts: daily score, weekly and monthly bars, year heatmap, page comparison,
  weekday pattern; **plan line toggle**, cumulative view and projection.
- Per-habit page with streak history.
- **Compare**: presets, editable sides, swap, scope, Δ in pp and %, favourites.

**Done when:** this week vs last week matches hand-computed numbers for a test data
set; turning the plan line on and off works on every time chart; Stats loads in
≤ 25 KB gz.

## 0.7.0: Reminders and reports

- Permission flow; in-app scheduler; per-habit and per-dose reminders with Done and
  Snooze; window-closing nag; morning brief (06:00) and end-of-day report (22:00)
  with their report screens; per-page switches; quiet hours; app badge.
- Windows: guide to start the installed app on sign-in.
- Calendar export (`.ics`) for Android, re-export prompt when times change.
- Brave detection with its push setting explained.

**Done when:** on Windows, with the app started on sign-in, the 06:00 brief and a
habit reminder arrive on time for a week; on Android, the imported calendar alarms
arrive on time; Done in a notification ticks the habit.

## 0.7.1: Push relay (only if approved, ADR-006)

Cloudflare Worker with a cron trigger, VAPID keys, empty pushes, text built on the
device; Settings toggle, off by default; `docs/PUSH_RELAY.md`.

**Done when:** with the app closed on Android, the 06:00 brief and a habit reminder
arrive within a minute of their time, and the Worker's storage holds no habit names.

## 0.8.0: Print and share

Print sheets (monthly grid of a page, weekly sheet; blank or with data); share cards
(month summary, compare, streak) as PNG.

**Done when:** a blank and a filled monthly sheet print on A4 from Chrome on Windows;
a compare card shares to WhatsApp from Android.

## 0.9.0: Polish and hardening

Accessibility pass, keyboard shortcuts, app-icon shortcuts, install UX, Devanagari
and long-name checks, performance pass, Lighthouse targets, README screenshots.

**Done when:** every quality gate in ARCHITECTURE §11 passes.

## 1.0.0: Stable for daily use

Two weeks of daily use on Android and Windows with no P0 or P1 issues open.

---

## Every version

- Branch `version/0.y.z-<slug>`; `package.json` version bumped first; CHANGELOG
  section; docs and ADRs updated with the code.
- All checks green; `/ponytail-review` run; merged by pull request; tagged.
- Used on a real phone for at least a day before the next version starts.

---

## Recommendations (review of the plan, 2026-12-07)

### Added in this review

1. **Doses** (several ticks a day). Without it, a Medicine page cannot track
   "2× a day". → 0.4.0.
2. **Plan versions.** Without them, editing a habit's weekdays or goal silently
   rewrites last month's %. → model in 0.1.0, UI in 0.2.0.
3. **Page "counts in my day score" switch**, so a Medicine or experimental page does
   not distort the main score. → 0.2.0.
4. **Bonus ticks** on non-planned days: counted, never a miss. → 0.2.0.
5. **Windows daily auto-backup to a folder** (e.g. OneDrive): the cheapest protection
   against losing browser data, and a free way to move data between devices. → 0.5.0.
6. **Windows start on sign-in** as the main reminder path: exact-time notifications
   without any server. → 0.7.0.
7. **Duplicate habit / move to page** in the long-press sheet. → 0.2.0.

### Changed

- **Year view** moved from the Grid to Stats (heatmap), keeping the Grid to Week and
  Month.
- **Points** moved under "More" in the habit sheet (default 1); most habits never
  need them.
- **Print sizes** reduced to A4 and one 1080×1920 card; others later.
- Analysis is now **whole day first**, then filtered by page or section.

### Removed or deferred

- iOS work: install guide, iOS notification and storage notes (ADR-007).
- Notification Triggers detection and Periodic Background Sync: not dependable on
  the targets.
- Weekly and monthly report notifications → after 1.0 (the morning brief and the
  end-of-day report cover daily use).
- Time-of-day histogram and streak timeline charts → after 1.0.

### Watch out for

- **Pages and sections overlap.** Guidance: use **pages for areas of life** (Daily,
  Gym, Medicine) and **sections for time blocks** inside a page (Morning, Night).
  Templates follow this.
- Too many reminders get ignored. Default: reminders off per habit, on for the
  Medicine template, plus the morning brief and end-of-day report.

---

## After 1.0 (ideas, not commitments)

Research of the leading habit apps, and what is worth taking:

| App | Notable idea | Take? |
|---|---|---|
| Loop Habit Tracker | Forgiving "habit strength" score; numeric habits | ✅ Strength score next to streaks |
| Habitify | Time-of-day groups; skip and fail states | ✅ Explicit "failed" state |
| Streaks | Negative habits ("don't smoke") | ✅ Quit habits, inverted colours in Compare |
| HabitKit | Mini heatmap on every habit card | ✅ Optional mini heatmap in Today |
| Habitica | RPG gamification | ⚠️ Points and levels only |
| HabitNow | Checklists inside a habit | ✅ Sub-items ("Protein + Creatine") |
| Way of Life | Yes / No / Skip chains; notes per entry | ✅ A note on each tick |
| TickTick | Reflection on check-in; Pomodoro | ✅ Focus timer for timed habits |
| Daylio | Mood + activities correlation | ✅ Daily mood or energy, correlated with habits |
| Strides | Target, average, milestone trackers | ✅ Quantity habits (Water 4 L, steps) and metrics (sleep hours, screen time) |

Backlog, roughly in order: quantity habits and daily metrics; medicine stock and
refill reminders; different times on different weekdays; habit strength; quit habits
and a failed state; mood or energy; checklist sub-items; weekly and monthly reports;
encrypted backups; device-to-device transfer by QR code; Hindi UI; focus timer;
optional SQLite on OPFS; year in review card.

---

## Open questions

1. **Push relay (ADR-006, 0.7.1):** build it, or rely on Windows start-on-sign-in plus
   Android calendar alarms?
2. Should **All** (every page) be the default view in Today, or the first page?
3. Should the **Medicine** template's page count in the day score by default?
   (Proposed: no.)
