# ROADMAP

**Habit Tracker** · [github.com/withrvr/habbit-tracking](https://github.com/withrvr/habbit-tracking)

[PRODUCT.md](PRODUCT.md) says what each screen does, [ARCHITECTURE.md](ARCHITECTURE.md)
how it is built, and [adr/](adr/) why.

## What this project is

A personal, offline-first habit tracker that runs entirely in the browser, installable
as an app on phones, tablets and computers. Habits are organised into **pages** (Daily, Gym,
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
- **Light and fast.** The first screen needs under 50 KB; no UI libraries (ADR-010).
- **Works everywhere:** phone, tablet, desktop; Chrome, Edge, Firefox, Safari (ADR-007).
- **Small, usable steps.** Every version deploys and is usable on its own.

## Non-goals (before 1.0)

- Accounts, cloud sync, sharing between users, social features.
- Ads, premium, promotion, telemetry.
- Any server, including for notifications (browser notifications only, ADR-006).

## Versions (ADR-008)

- **0.y.0** is a milestone below, with its "Done when" list. **0.y.z** are
  follow-ups found while using it, each added here as its own section.
- One branch `version/0.y.z-<slug>` and one pull request per version; the merge
  commit is tagged `v0.y.z`; [CHANGELOG.md](CHANGELOG.md) has a section per version.

| Version | Name | Size |
|---|---|---|
| 0.0.0 | First plan | done |
| 0.0.1 | Project setup and plan follow-ups | done |
| 0.1.0 | Scaffold and basic daily tracker | done |
| 0.1.1 | Update, backup and tooling fixes | done |
| 0.2.0 | Pages, sections, weekdays and habit management | done |
| 0.3.0 | Grids, calendar, notes and one-day to-dos | done |
| 0.4.0 | Time, doses, goals and streaks | done |
| 0.5.0 | Settings, backup and templates | done |
| 0.6.0 | Stats, plan line and compare | done |
| 0.7.0 | Browser reminders and reports | done |
| 0.8.0 | Print and share | done |
| 0.9.0 | Polish and hardening | done |
| 0.10.0 | Review follow-ups, and a light start | done |
| 0.11.0 | The Focus look, your own colours, every browser | done |
| 0.12.0 | Water, a clear panel, square tick boxes, a film | done |
| 0.13.0 | What daily use brings up | next |
| 1.0.0 | Stable for daily use | on hold |

---

## 0.0.1: Project setup and plan follow-ups

Repository files, GitHub templates, ADRs, and the plan split into ROADMAP, PRODUCT
and ARCHITECTURE. New in the plan: pages, the weekday schedule with plan versions,
doses, the plan-vs-actual line, whole-day analysis by page and section, Android and
Windows as the only targets, and the PR-only flow into `master`.

**Done when:** merged through a pull request; `master` protected; tag `v0.0.1`.

## 0.1.0: Scaffold and basic daily tracker

- Vite + Preact + TS + Biome + Vitest + Playwright; `package.json` version 0.1.0;
  `.nvmrc` (current LTS); npm in Dependabot.
- CI workflow (check, e2e, build, size budget) and the GitHub Pages deploy from `master`.
- Design tokens, light and dark themes, app shell with the tab bar, hash router.
- Manifest, icons, custom service worker (offline), CSP.
- First launch with no habits: **Add my first habit** (creates the "Daily" page) or a
  template: **Full day routine** (the owner's 20 habits in Morning / Day / Learning /
  Night), **Daily essentials**, **Gym**, **Medicine** (empty sections) and **Study**.
  Each template opens a preview where habits can be unticked before adding.
- Today: add a habit (name, emoji, colour, page and section), tick and untick, previous
  and next day, swipe, date picker, page chips with done/planned.
- Added so the owner can use it from day one: long-press opens a basic **edit sheet**
  (rename, emoji, colour, section, "Tracked from" date) with **delete + Undo**, and a
  **JSON backup** download or share from Menu (import came in 0.5.0).
- **Automatic backup to a folder** on Android and Windows (ADR-011), brought forward
  from 0.5.0: pick a folder once, then every change is written there with no taps.
- IndexedDB `Store`, `storage.persist()`, schema version 1 with pages and plan versions
  already in the model.

**Done when:** installed on an Android phone and on Windows, it opens offline; ticks
survive reloads; CI is green; the live site is on Pages; first JS ≤ 40 KB gz.

## 0.1.1: Update, backup and tooling fixes

Found in review and use of 0.1.0: an update could leave the app blank, a fresh install or
a second tab could spoil automatic backups, and **Back to today** moved the page (#14).
Adds the pstack skills and a verification skill for agents.

**Done when:** each fix has a test that failed before it; `npm audit` is clean.

## 0.2.0: Pages, sections, weekdays and habit management

- **Pages:** create, rename, emoji, colour, reorder, archive; page chips with progress
  in Today; Today opens on the **first page**; **All** view.
- **Sections** (page → section → habit): every page has at least one; add, start a
  new section at any habit, rename, collapse, progress, default weekdays, move with their habits, delete
  (habits move up).
- **Weekday schedule:** chips and presets in the habit sheet; "Not today" group;
  changes apply from today (plan versions).
- Long-press sheet: edit, emoji (any from the keyboard), colour, move to page, duplicate, archive and
  restore, delete with Undo.
- **Drag and drop** with auto-scroll: habits within and across sections, sections
  with their habits; keyboard reorder.
- Page templates: Gym, Medicine (empty), Study & DSA, Morning routine.

**Done when:** a Daily, a Gym and a Medicine page each hold their own habits; the Daily
page is divided into Morning / Evening / Night sections, each with its own progress; a
habit dragged into another section belongs to it; a Mon-Wed-Fri habit is absent on Tuesday and its
past % does not change when its days are edited.

## 0.3.0: Grids, calendar, notes and one-day to-dos

- Week and Month grids with page filter, sticky names, today highlight, planned and
  non-planned cells, skipped state, tap to tick.
- Calendar jump sheet; deep links; back button.
- Notes per day, week and month; Notes tab with filter and search.
- One-day to-dos (#8): extra tasks for a single day, outside the score.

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

- Schema-driven Settings (the groups of PRODUCT §16 that exist by now), with accents and a
  simple look (#15).
- Export and import (full, settings only, template) with preview, Replace or Merge,
  and an automatic backup before Replace.
- Save a page as a template; more template packs.
- Backup reminder for browsers without automatic backup; storage status; reset and
  erase. (Automatic backup to a folder shipped in 0.1.0, ADR-011.)

**Done when:** export → erase → import gives identical data; a Windows folder receives
a dated backup each day the app opens; a bad file is rejected with a clear message; a file from automatic backup imports.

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

## 0.7.0: Browser reminders and reports

Browser notifications only; no server (ADR-006).

- Permission flow; in-app scheduler; per-habit and per-dose reminders with Done and
  Snooze; window-closing nag; morning brief (06:00) and end-of-day report (22:00)
  with their report screens; per-page switches; quiet hours; app badge.
- "Missed while closed" summary in Today.
- Windows tip: start the installed app on sign-in.

**Done when:** with the app open (tab or installed window), the 06:00 brief and a
habit reminder arrive on time; Done in a notification ticks the habit; with the app
closed, nothing breaks and Today shows what was missed. If a browser blocks
notifications, the app still works fully.

## 0.8.0: Print and share

Print sheets (monthly grid of a page, weekly sheet; blank or with data); share cards
(month summary, compare, streak) as PNG.

**Done when:** a blank and a filled monthly sheet print on A4 from Chrome on Windows;
a compare card shares to WhatsApp from Android.

## 0.9.0: Polish and hardening

Accessibility pass, keyboard shortcuts, app-icon shortcuts, install UX, Devanagari
and long-name checks, performance pass, Lighthouse targets, README screenshots.

**Done when:** every quality gate in ARCHITECTURE §11 passes. **Done** in 0.9.0.

## 0.10.0: Review follow-ups, and a light start

A last look at every pull request, issue and review of 0.1.0 to 0.9.0: what was still open there,
and what two new reviews of the whole app found, is fixed (see the changelog). The app opens in
the light theme.

**Done when:** every finding of those reviews is fixed or answered. **Done** in 0.10.0.

## 0.11.0: The Focus look, your own colours, every browser

- The design the owner chose out of eight, on every screen, for phone, tablet and desktop, light
  and dark (ADR-012). Pictures of all of them in [design/](../design/).
- **Next:** one habit at a time at the top of Today, with one button.
- Settings → **Colours:** the colour and the background, for light and for dark apart.
- Firefox, Safari, iPhone and iPad besides Chrome and Edge, tested in CI (ADR-007).
- A README for people who want to use the app; code grouped by screen.

**Done when:** every screen has the new look in all six variants and passes the accessibility
checks with any colours; the core of the app passes in Firefox and WebKit. **Done** in 0.11.0.

## 0.12.0: Water, a clear panel, square tick boxes, a film

The first wishes from daily use: what fills up looks and moves like water, with a setting for a
straight line; the words of the panel are black or white with one dot that moves; tick boxes are
square at first.

The first page shows what the app does without words (#32): an example day that fills up, a film of
one minute through every screen, and how to install. The film is made by code from the app, with two
years of example data that anyone can import.

**Done when:** every surface that fills has the water, a day that is mostly done has no word that is
hard to read, and the moving costs no work of the processor. **Done** in 0.12.0.

## 0.13.0: What daily use brings up

The owner uses the app every day on Android and Windows. Every problem, change or wish found
there becomes an issue, and those issues are the scope of this version. More versions follow
in the same way (0.14.0, 0.15.0, …) for as long as they are needed.

**Done when:** every issue chosen for it is closed.

## 1.0.0: Stable for daily use

On hold (#27) until the owner has used the app daily and is satisfied with it. No date, and no
fixed number of versions before it.

**Done when:** the owner says so, with no P0 or P1 issues open.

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
3. **Bonus ticks** on non-planned days: counted, never a miss. → 0.2.0.
4. **Windows daily auto-backup to a folder** (e.g. OneDrive): the cheapest protection
   against losing browser data, and a free way to move data between devices. → 0.1.0,
   on Android too (ADR-011).
5. **Windows start on sign-in** tip, so browser reminders arrive all day. → 0.7.0.
6. **Duplicate habit / move to page** in the long-press sheet. → 0.2.0.

### Changed

- **Year view** moved from the Grid to Stats (heatmap), keeping the Grid to Week and
  Month.
- **Points** moved under "More" in the habit sheet (default 1); most habits never
  need them.
- **Print sizes** reduced to A4 and one 1080×1920 card; others later.
- Analysis is now **whole day first**, then filtered by page or section.

### Removed or deferred

- iOS work: install guide, iOS notification and storage notes (ADR-007). *Came after all, in 0.11.0.*
- Push notifications through a server, calendar (`.ics`) alarms, Notification
  Triggers and Periodic Background Sync: browser notifications only for now
  (ADR-006); see After 1.0.
- Weekly and monthly report notifications → after 1.0 (the morning brief and the
  end-of-day report cover daily use).
- Time-of-day histogram and streak timeline charts → after 1.0.

### Watch out for

- **Pages and sections overlap.** Guidance: use **pages for areas of life** (Daily,
  Gym, Medicine) and **sections for time blocks** inside a page (Morning, Night).
  Templates follow this.
- Too many reminders get ignored. So all of them are off until
  you switch one on, and more than three at once come as one.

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

Backlog, roughly in order: **reminders when the app is closed** (calendar `.ics`
alarms, or web push through a small relay that stores only reminder times, if ever
needed); quantity habits and daily metrics; medicine stock and
refill reminders; different times on different weekdays; habit strength; quit habits
and a failed state; mood or energy; checklist sub-items; weekly and monthly reports;
encrypted backups; device-to-device transfer by QR code; Hindi UI; focus timer;
optional SQLite on OPFS; year in review card.

---

## Open questions

None right now. New questions go here, or in an issue.

