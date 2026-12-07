# Habit Tracker: Project Plan

A personal, offline-first habit tracker that runs entirely in the browser.
No account, no data on any server, no subscription, no promotion.
Installable as a PWA on phone and desktop. Mobile-first. Hosted on GitHub Pages.

Status: **planning**. Nothing is built yet. This document is the source of truth for
scope, architecture and order of work. Update it in the same commit as any change that
alters a decision recorded here.

**Repo conventions:** `master` is the main branch. Work is tracked in GitHub Issues using
the templates in `.github/ISSUE_TEMPLATE/`, with priorities **P0–P3** (see §20 and
[CONTRIBUTING.md](../CONTRIBUTING.md)).

---

## 1. Goals and non-goals

### Goals

1. **Fast and very light.** First load is under 50 KB of gzipped JS+CSS. Every later open
   comes from the service worker, offline, in under 1 second on a mid-range Android phone.
2. **Fully local.** All habit data lives in the browser (IndexedDB) and never leaves the
   device. A Content-Security-Policy enforces this.
3. **Mobile-first and clean.** Big tap targets, one-hand use, clear alignment, "today" and
   "now" always highlighted, dark and light themes.
4. **Time-aware.** Each habit can have a time: anytime, a part of the day, an exact time, or
   a time range. Reminders, a morning brief and an end-of-day report follow from it.
5. **Strong analysis.** Per-habit streaks, charts, and comparisons of any two weeks or months,
   shown as percentages.
6. **Your data is portable.** One JSON file holds all data and settings.
7. **Start empty, start small.** The app ships with **no default habits**. You add your own
   or pick a starter template. The first release is a basic "tick today's habits" list.

### Non-goals (v1)

- Accounts, cloud sync, sharing between users.
- Ads, premium tiers, upsells, telemetry, analytics SDKs, remote fonts or CDNs.
- Social features inside the app. Sharing means exporting an image or a printout.
- Storing any habit data on a server. (The optional reminder relay in §10.4 stores **only
  reminder times**, and only if you turn it on.)

---

## 2. Feature list → milestone map

| # | Feature | Milestone |
|---|---|---|
| 0 | Very, very basic to-do: add a habit, tick it today, keep it after reload | **M1** |
| 1 | Drag and drop to reorder habits at any time | M2 |
| 2 | One emoji per habit | M1 (free text), M2 (picker) |
| 3 | Checkbox to tick and untick | M1 |
| 4 | Very light and fast | Budget enforced in CI from M0 |
| 5 | Personal use only: no subscriptions or promotion | All milestones (a rule, not a feature) |
| 6 | Notes per day, week and month | M8 |
| 7 | Clean interface | All milestones; design tokens in M0 |
| 8 | Goals per day, week and month | M4 |
| 9 | Jump to any date, week, month or year with a calendar | M3 |
| 10 | Proper alignment and highlighting | M3 grid, M10 polish |
| 11 | Dark and light mode | M0 (tokens), M1 (toggle) |
| 12 | Analysis and charts page | **M6** (moved earlier; important) |
| 13 | Import and export of all data and settings in one file | M5 |
| 14 | Customisable defaults and settings, with settings-only export | M5 |
| 15 | English first, with emoji and Devanagari working everywhere | M0 font stack; M10 check |
| 16 | Fully local, no network for data | M0 CSP + architecture |
| 18 | Printable and shareable tracker templates, with or without data | M9 |
| 19 | Future scope from competitor research | §21 |
| — | **No default habits; pick from starter templates instead** | M1 (picker), M9 (more packs) |
| — | **Section dividers** (Morning / Evening / Night, Before office / After office …) | M2 |
| — | **GitHub Pages hosting** | M0 |
| — | **Issue templates and P0–P3 priorities** | M0 (done with this plan) |
| — | **Time per habit**: anytime, part of the day, exact time, or a range | M4 |
| — | **Reminders, morning brief and end-of-day report notifications** | **M7** |
| — | **Streaks per habit** | M4 (badge), M6 (history and charts) |
| — | **Compare weeks and months with percentages; editable periods** | **M6** |
| — | Long-press a habit to edit, archive or delete it | M2 |
| — | PWA install with desktop and mobile shortcuts | M0 (shell), M10 (shortcuts, install UX) |
| — | One full page per day, plus week, month and year views | M1 day, M3 week and month, M6 year |

---

## 3. Lessons from the reference screenshots

The DailyHabits screenshots and the paper bullet-journal photo are the visual reference.

**Keep:**
- A month grid with a sticky habit-name column and horizontally scrolling day columns.
- Today's column outlined in the accent colour, and today's date in a filled circle.
- A different colour for each habit's ticks.
- **Goal** and **Achieved** columns at the end of the month grid. When the goal is met,
  the Achieved value turns green.
- Notes with a timestamp, and a sheet to write a note.
- From the paper journal: a **line chart of daily score** under the month, and a colour bar per day.

**Fix or avoid:**
- The "Upgrade to Premium" pill. This app has none.
- Inline action icons that squeeze the habit name to "W.". This app puts the actions in a
  **long-press action sheet** instead.
- The fake divider habit "..........". This app has real **section dividers** (§7.3).
- Long names wrapping unevenly. Names are clamped to 2 lines with a consistent row height.
- No view of a single day. This app's default view is **one page per day**.
- No habit times. This app shows **when** each habit is due and what is due **now**.

---

## 4. Tech stack (decisions)

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | Type safety for the data model and import validation |
| UI | **Preact + @preact/signals** (~5 KB gz) | JSX ergonomics at a fraction of React's size; fine-grained updates for the large grid |
| Build | **Vite**, `base: '/habbit-tracking/'` | Fast dev server, code splitting, static output for GitHub Pages |
| Styling | Plain CSS with custom properties (design tokens) | Smallest possible CSS; a theme change is one variable swap |
| Storage | **IndexedDB** behind a `Store` interface, using the `idb` helper (~1 KB) | Built in, no download cost, works in every browser including iOS Safari, and **readable from the service worker** (needed to build notifications) |
| Charts | Hand-written SVG components (line, bar, grouped bar, ring, heatmap) | Chart libraries are 40–200 KB |
| Drag and drop | Custom pointer-events sortable (~150 lines) | Libraries are heavy and fight with long-press |
| Routing | Tiny hash router (`#/day/2026-12-07`) | Works offline and on GitHub Pages without server rewrites |
| PWA | `vite-plugin-pwa` in `injectManifest` mode (custom service worker) | Precaching, plus our own `push`, `notificationclick` and `periodicsync` handlers |
| Lint and format | **Biome** | One fast tool |
| Unit tests | **Vitest** | Dates, times, streaks, goals, stats, comparisons, backup |
| E2E tests | **Playwright**, using mobile viewports | Real user flows, offline, notifications (with permission granted) |
| Size guard | `size-limit` in CI | Fails the build if the bundle budget is exceeded |
| Hosting | **GitHub Pages**, deployed by a GitHub Actions workflow from `master` | Free, static, HTTPS (which PWAs require). URL: `https://withrvr.github.io/habbit-tracking/` |

### Why IndexedDB instead of SQLite on OPFS (for now)

- The SQLite WASM file is about 400 KB gzipped, roughly 10 times the whole app budget.
- The fast OPFS mode needs a Web Worker. The full OPFS VFS needs COOP/COEP headers that
  GitHub Pages cannot set.
- The service worker must read today's data to write notification text. IndexedDB works
  there directly.
- The data is tiny: 50 habits × 365 days is about 18,000 rows a year.

A lazy-loaded `SqliteOpfsStore` can be added later behind the same interface without
changing the backup format.

---

## 5. Data model

All dates are **local calendar dates stored as strings** (`YYYY-MM-DD`). Times of day are
`HH:MM` strings in local time. Timestamps (`createdAt`, `updatedAt`, `doneAt`) are ISO strings.

```ts
type ISODate = string;      // "2026-12-07"
type HHMM = string;         // "06:30"
type WeekKey = string;      // "2026-W49"
type MonthKey = string;     // "2026-12"

interface Habit {
  id: string;               // crypto.randomUUID()
  kind: 'habit' | 'section';// 'section' = divider row, never counted in stats
  name: string;             // any Unicode: English, Devanagari, emoji
  emoji: string;            // one grapheme or ""
  color: string;            // palette token, e.g. "green"
  order: number;            // 0..n-1, renumbered on every reorder
  collapsed?: boolean;      // sections only: collapsed in the Day view
  goal: Goal;               // habits only
  points: number;           // weight in the daily score, default 1
  schedule: Weekday[];      // days it is expected; default all 7
  time: HabitTime;          // when it should be done (§8)
  reminder: Reminder;       // per-habit notification settings (§10)
  startDate: ISODate;       // days before this do not count against the habit
  archivedAt: ISODate | null;
  createdAt: string;
  updatedAt: string;
}

interface Goal { period: 'day' | 'week' | 'month'; target: number; }

type HabitTime =
  | { kind: 'anytime' }
  | { kind: 'part'; partId: string }                 // "Morning", "Before office" … (Settings)
  | { kind: 'at'; time: HHMM }                        // exact time, e.g. Wake 06:00
  | { kind: 'window'; start: HHMM; end: HHMM };      // range, e.g. Gym 18:00–20:00 (may cross midnight)
// A section may also have a `time`; new habits created inside it inherit that time.

interface Reminder {
  enabled: boolean;
  at: 'start' | 'custom';   // at the start of the habit's time, or a custom time
  customTime?: HHMM;
  nagAtEnd: boolean;        // second reminder 15 min before a window ends, if still not done
}

interface Entry {           // only stored when not empty; no row = not done
  habitId: string;
  date: ISODate;
  state: 'done' | 'skipped';
  doneAt: string | null;    // when it was ticked; null if ticked later for a past day; editable
  updatedAt: string;
}

interface Note {
  id: string;
  scope: 'day' | 'week' | 'month';
  key: ISODate | WeekKey | MonthKey;
  text: string;
  createdAt: string;
  updatedAt: string;
}

interface DayPart { id: string; name: string; emoji: string; start: HHMM; end: HHMM; }
interface Settings { /* see §13; includes dayParts, notifications, defaults, theme … */ }
```

**IndexedDB stores:** `habits`, `entries` (key `[habitId, date]`, with indexes on `date` and
`habitId`), `notes` (with an index on `[scope, key]`), `settings`, and `meta`
(`schemaVersion`, `lastBackupAt`, `notificationLog`).

**Loading:** everything is loaded into memory signals on startup. Every write goes to memory
first, so the UI updates at once, and then to IndexedDB in one transaction per user action.
A `BroadcastChannel` keeps open tabs and the service worker in sync.

**Migrations:** `meta.schemaVersion` plus ordered migration functions. The importer runs the
same migrations, so old backup files always import.

**Durability:** `navigator.storage.persist()` on first launch, a storage status in Settings,
and a backup reminder (14 days by default).

---

## 6. Domain rules (exact definitions)

These are pure functions in `src/domain/`, each with unit tests. The UI never computes a
statistic itself.

- **Active on a day:** `kind = 'habit'`, `startDate ≤ day`, the day is in `schedule`, and the
  habit was not archived on or before that day.
- **Day score:** the sum of `points` for done active habits. **Day %** = score ÷ the sum of
  `points` for all active habits that day. If no habits are active, the day shows "—".
- **Goal progress:** the number of `done` entries in the period.
  - `day` goal: met on a day if done. In week and month views, the target is the number of
    active days in the period.
  - `week` goal N: met when done ≥ N in the week. In the month view, the target is shown as
    `round(N × activeDays ÷ 7)`.
  - `month` goal N: met when done ≥ N in the month.
- **On time:** a done entry is on time if `doneAt` falls inside the habit's time (a part of
  the day, a window, or `at` ± a grace period, 30 min by default). Entries with no `doneAt`
  and habits set to `anytime` are left out of the on-time %. They are never counted as late.
- **Due now:** the current time is inside the habit's window or part of the day, and the
  habit is not done. **Overdue:** the window has ended and the habit is still not done.
- **Streaks:** see §11.
- **Completion rate:** done ÷ active days in the range.
- **Future days:** cannot be ticked by default (configurable).
- **Day boundary:** 00:00 by default. A night owl can set 04:00, so that ticking at 1 am counts
  for the previous day.

---

## 7. Screens and UX

### Navigation

Mobile: a bottom tab bar with **Today · Grid · Stats · Notes · Menu**.
Desktop (≥ 900 px): a left sidebar with the same items.

### 7.1 First launch: no default habits

```
┌──────────────────────────────────┐
│        Let's build your day      │
│                                  │
│   [ + Add my first habit ]       │
│                                  │
│   or start from a template:      │
│   ☀ Morning routine   (6)    ›   │
│   🏋 Fitness            (5)    ›   │
│   📚 Study & DSA        (5)    ›   │
│   🥗 Diet & nutrition   (7)    ›   │
│   🌙 Night wind-down    (4)    ›   │
│   📂 Import a backup file    ›   │
└──────────────────────────────────┘
```

- Tapping a template shows a preview: its sections and habits with times, each with a
  checkbox. You keep only the habits you want, then tap **Add**. Templates can also be
  applied later, from Menu → Templates, and the habits they add are inserted under a new section.
- A template is just JSON (sections + habits + times + goals). You can **save your current
  list as a template** and share the file. Its import is the same as a settings-only import.

### 7.2 Day view (default, one full page per day)

```
┌──────────────────────────────────┐
│ ‹   Mon, 7 Dec 2026   ›     ☾  │  ← tap the date: calendar sheet; swipe ←/→: change day
│      ◔ 9/21 done · 12 pts       │  ← progress ring + day score
├──────────────────────────────────┤
│ ☀ MORNING  05:00–09:00   4/6  ⌄ │  ← section divider: own time, own progress, collapsible
│ ⏰ Wake           06:00   🔥4  [✓] │
│ ☕ Black coffee   anytime  🔥1  [ ] │
│▌🏋 Gym + cardio  06:30–07:30  [ ] │  ← "▌" accent bar = due now
│ 🏢 BEFORE OFFICE              2/3 │
│ 💊 Vitamins       08:00 •  🔥9  [ ] │  ← "•" red dot = overdue
│ 🌙 NIGHT  21:00–23:00         0/3 │
│ 😴 Sleep          23:00        [ ] │
├──────────────────────────────────┤
│ Notes for today         + Note  │
└──────────────────────────────────┘
          [ + New habit ]
```

- Tap a row or its checkbox to tick or untick it. This records `doneAt` = now (only when
  ticking today). There is a light haptic tap and a short check animation; the animation is
  off when the system asks for reduced motion.
- Swipe left or right to change the day. A **Today** pill appears when you are viewing another day.
- A **Now** chip at the top scrolls to the first habit that is due now.
- Habits not scheduled today are dimmed under "Not today".
- An optional "Sort by time" toggle orders the view by time without changing your manual order.

### 7.3 Section dividers

- A section is a row in the same ordered list as the habits, so it can be **added between any
  two habits** (long-press a habit → "Insert divider above" or "Insert divider below", or
  "+ New → Divider").
- Examples: Morning / Afternoon / Evening / Night; Before office / At office / After office /
  Before sleep; Health / Learning / Home. The name, emoji and optional time are all yours.
- A section header shows its name, its time (if set) and its progress (`4/6`). Tap to
  collapse or expand it. Sections can be dragged, and so can the habits under them. Drop a
  habit under a different section to move it there.
- Deleting a section deletes **only the divider**; its habits stay in place. Sections never
  count in statistics, but Stats can **filter and group by section**.

### 7.4 Long-press action sheet (any habit or section row, in any view)

- Hold for 450 ms: the phone vibrates and the row lifts.
  - **Release without moving** → the sheet opens: `Edit · Change emoji · Set time ·
    Reminder on/off · Insert divider above/below · Move up · Move down · Archive · Delete`,
    plus the habit's streak and this month's %.
  - **Move more than 8 px while holding** → drag mode starts (see 7.5).
- On desktop: right-click, or the `⋯` button on hover.
- **Delete** asks for confirmation ("Delete 'Gym' and its 143 ticks?") and then shows a
  5-second **Undo** toast. **Archive** needs no confirmation and can be undone from
  Menu → Archived.

### 7.5 Drag and drop reorder

- Available at any time, in the Day, Week and Month views: long-press and drag. On desktop,
  drag the `⋮⋮` handle.
- The page auto-scrolls near the edges, and a placeholder gap shows where the row will land.
- On drop, every `order` value is renumbered in one transaction.
- Without a pointer: "Move up" and "Move down" in the sheet, or `Alt+↑ / Alt+↓`.

### 7.6 Week and Month grids ("Grid" tab, with a Week | Month | Year switch)

- The habit-name column stays fixed while the day columns scroll horizontally. When the grid
  opens it scrolls so that today is in view. Section dividers appear as full-width rows.
- Today's column has an accent outline and the date in a filled circle.
- Cells: done = filled with the habit's colour and a ✓; skipped = a diagonal hatch; future =
  faded and disabled. A small corner dot marks a done that was not on time (optional).
- Tap a cell to tick or untick it. Long-press a cell to mark it skipped, edit its done time, or
  add a day note.
- The last columns are **Goal**, **Achieved** (green when met) and **🔥 Streak**.
- Under the grid: a daily score line chart and the period's notes.
- One delegated click listener for the whole grid. 930 cells render without virtualisation.

### 7.7 Calendar jump

Tap the date title → a bottom sheet with a month calendar (each day has a dot coloured by its
Day %), month and year pickers, and **Today / This week / This month** buttons. Routes are
`#/day/…`, `#/week/…`, `#/month/…` and `#/year/…`, so the back button works.

### 7.8 Add and edit habit sheet

Name · Emoji (picker + free typing) · Colour · **Time** (Anytime / Part of day / At time /
Range) · Reminder · Goal (period + target) · Schedule (weekday chips) · Points · Start date.
New habits start with the defaults from Settings and inherit the time of the section they
are added in.

---

## 8. Time per habit

| Option | Example | Shown as | Used for |
|---|---|---|---|
| **Anytime** | Black coffee | `anytime` (or nothing) | Never "due now" or "overdue"; reminders only from the end-of-day report |
| **Part of day** | Fruits → Morning | `☀ Morning` | Due during that part; on time if done in it |
| **At a time** | Wake → 06:00 | `06:00` | A reminder at that time; on time within ± the grace period |
| **Range** | Gym → 18:00–20:00 | `18:00–20:00` | Due inside the range; a reminder at the start and an optional nag before the end |

- **Parts of the day are yours to define** in Settings → Day parts. The defaults are Morning
  05:00–12:00, Afternoon 12:00–17:00, Evening 17:00–21:00 and Night 21:00–05:00. Rename them,
  change the times, or add your own ("Before office 06:00–09:00"). Changing a part's time
  updates every habit that uses it.
- **Different times on different days** (e.g. Office only on weekdays, Gym at 07:00 on
  weekdays and 09:00 on weekends) is a P2 follow-up: the data model allows an optional
  `timeByWeekday` override later.
- A range may cross midnight ("Sleep 23:00–00:30"). The domain tests cover this.

---

## 9. Notes (day, week and month)

- Any number of notes per day, week or month, each with a timestamp.
- Each view shows the notes for its own scope, with a "+ Note" button.
- The **Notes tab** lists all notes newest first, with a filter by scope and a text search.
- Notes are plain text. Line breaks are kept, and emoji and Devanagari work as normal.

---

## 10. Notifications and reminders

### 10.1 What you get

| Notification | When (default, editable) | Content (built on the device at the moment it fires) |
|---|---|---|
| **Morning brief** | 06:00 daily | "Today: 18 habits, 6 in the morning (first: Wake 06:00). Yesterday: 15/21 (71%) ▲ 8% vs the week before. 🔥 Gym 12, Vitamins 9" |
| **Habit reminder** | At the habit's time, or at the start of its range or part | "🏋 Gym + cardio, 18:00–20:00", with **Done** and **Snooze 15 min** buttons |
| **Window closing** (optional, per habit) | 15 min before the range ends, only if still not done | "⏳ Gym window ends at 20:00" |
| **End-of-day report** | 22:00 daily | "Today: 15/21 (71%) ▼ 4% vs last Monday. Missed: Water 4L, Book reading. 🔥 at risk: Gym (12)". Tapping it opens today, so you can tick what you did |
| **Weekly report** (optional) | Sunday 21:00 | This week vs last week, best and worst habits |
| **Monthly report** (optional) | 1st of the month, 09:00 | Last month vs the month before |

- Each kind of notification can be turned on or off in Settings → Notifications, and each
  habit has its own reminder switch. **Quiet hours** (for example 23:30–05:30) block everything.
- Notifications are **grouped** (one tag per kind), so they replace each other instead of piling up.
- The **Done** action ticks the habit straight from the notification, without opening the app.
  This works where the browser supports notification actions (Android Chrome, desktop
  Chrome and Edge). Elsewhere, tapping the notification opens the habit.
- Tapping any notification opens the matching screen: `#/today`, `#/report/morning` or `#/report/eod`.
- The app badge on the icon shows the number of habits left today, where supported.

### 10.2 The hard truth: browsers cannot schedule notifications by themselves

A website cannot say "show this at 06:00 tomorrow" and then sleep. The only API that did this,
**Notification Triggers** (`showTrigger`), never shipped in stable browsers, and Safari
supports only server-sent push. So **exact-time notifications while the app is closed need
either a push message from a server, or the phone's own calendar or alarm app.** The plan
therefore delivers notifications in layers, and you choose how far to go:

### 10.3 Delivery layers with no server (built in M7)

1. **App open or in a background tab:** an in-app scheduler fires through
   `registration.showNotification`. This is reliable on desktop if a tab or the installed app
   window stays open, and on a phone while the app is open.
2. **Notification Triggers, if available:** the code checks whether `showTrigger` exists.
   If a browser ever ships it, the app schedules the next 24 hours of notifications each time
   it opens. This costs nothing to include.
3. **Periodic Background Sync** (installed app on Chromium, Android and desktop): the browser
   wakes the service worker occasionally. The timing is decided by the browser, often every
   12 hours or more, so it is used only to update the app badge and to send a catch-up
   notice ("You have 6 habits left today"). It cannot deliver exact times.
4. **Calendar reminders (.ics export): the reliable option with no server.** Settings →
   Notifications → "Add reminders to my calendar" generates an `.ics` file. It contains
   recurring events with alarms for the morning brief, the end-of-day report, and each habit
   reminder, and each event carries a link back into the app. The phone's calendar then gives
   exact, native notifications. Limits: the text in the calendar is fixed (yesterday's numbers
   are shown only when you open the app from it), and you need to re-export after changing
   times (the app reminds you). iPhone opens `.ics` files directly. On Android, import through
   Google Calendar on the web or a calendar app that opens `.ics` files.

### 10.4 Optional: true push through a tiny relay you own (M7b, **needs your decision**)

For real push notifications at exact times on Android, desktop and iPhone (iOS 16.4+ when
installed to the Home Screen), something on the internet has to send the push. The design that
keeps your data private:

- A **Cloudflare Worker with a cron trigger** (free tier), deployed to your own account. It
  stores only: the push subscription, your timezone, and the list of reminder **times**. It
  stores no habit names and no ticks.
- At each time it sends an **empty push**. The service worker wakes up, reads IndexedDB on the
  device, and writes the notification text locally. Habit data still never leaves the phone.
- In the app this is **off by default** (Settings → Notifications → "Push relay URL"). With it
  off, the app makes no network calls at all. With it on, the CSP allows that one host only,
  and only for syncing the schedule.
- Cost: about 100 lines of Worker code, plus VAPID keys and a one-time deploy, documented in
  `docs/PUSH_RELAY.md`.

This bends the original "no backend" rule, which is why it is a separate, optional milestone.
Layers 1–4 are built regardless.

### 10.5 Permission UX

The app never asks for notification permission on first launch. It asks only when you
switch on a reminder or the morning brief, after one sentence explaining why. If permission
is denied, the setting shows how to turn it back on for your browser. On iPhone, notifications
need the app to be installed to the Home Screen first, and the app explains this.

---

## 11. Streaks (per habit)

- Every habit has its own **current streak** and **best streak**. They are shown as `🔥12` on
  the Day row, in the Grid's Streak column, in the long-press sheet, and on the habit's Stats page.
- **Day-goal habits:** consecutive active days done. Skipped days and days the habit is not
  scheduled are passed over and do not break the streak. If today is not done yet, the
  streak counts from yesterday, so it does not drop to 0 in the morning. It is shown as "at
  risk" from the start of the habit's window, and is mentioned in the end-of-day report.
- **Week-goal and month-goal habits:** the streak is counted in periods ("🔥 6 weeks").
  The current period counts once its goal is met.
- **Streak history:** a list of every run with its start date, end date and length, plus a
  timeline chart.
- **Milestones:** 3, 7, 21, 30, 66, 100 and 365. A small celebration, and an optional
  notification, appear when you reach one.
- **Overall streak:** consecutive days with Day % ≥ a threshold you choose (80% by default).

---

## 12. Analytics, charts and comparison (M6)

Stats is a lazy-loaded route, so the Day view never pays its cost. Every number comes from the
unit-tested `src/domain/stats.ts` and `compare.ts`. Charts only draw what they are given.

### 12.1 Dashboard

- Tiles: today's %, this week %, this month %, overall streak, perfect days this month, and
  on-time %. Each tile shows its change vs the previous period (▲ +8 pp).
- Range filter: 7 days, 30 days, 90 days, 1 year, or a custom range. Section filter: all, or
  one section.

### 12.2 Charts

| Chart | What it shows |
|---|---|
| Daily score line (+ 7-day average) | The bullet-journal "cycle" line: points and % per day |
| Weekly performance bars | % per week, with last week and this week highlighted |
| Monthly performance bars | % per month over the year |
| Year heatmap | GitHub-style grid of Day % (also in Grid → Year) |
| Section breakdown | % per section (Morning vs Night …) |
| Time-of-day histogram | When you actually tick each habit, against its window |
| Weekday pattern | % by weekday ("Gym drops on Fridays") |
| Streak timeline | Each habit's streak runs, as bars over time |

### 12.3 Per-habit page

Current and best streak, streak history, completion %, goal hit rate per period, on-time %,
a heatmap calendar, the weekday pattern, the time-of-day histogram, a trend line, and the list
of ticks (each one editable).

### 12.4 Compare (very important)

```
┌──────────────────────────────────────────────┐
│ Compare  [This week ▾] vs [Last week ▾]   ⇄  │  ← presets; each side editable
│ A: 30 Nov–6 Dec ‹ ›     B: 23–29 Nov ‹ ›     │  ← shift each side, or pick a custom range
├──────────────────────────────────────────────┤
│ Overall            71%   →  80%   ▲ +9 pp (+12.7%) │
│ Points             98    → 112    ▲ +14            │
│ Perfect days        1    →   3    ▲ +2             │
│ On time            60%   →  74%   ▲ +14 pp         │
├──────────────────────────────────────────────┤
│ Habit          A      B      Δ        sort: Δ ▾  │
│ 🏋 Gym         2/7    5/7   ▲ +43 pp   🔥5        │
│ 💊 Vitamins    6/7    4/7   ▼ −29 pp              │
│ …                                                │
├──────────────────────────────────────────────┤
│ [grouped bars per habit A vs B]                  │
│ [daily % lines, A and B overlaid by day 1…n]     │
└──────────────────────────────────────────────┘
```

- **Presets:** This week vs last week (the default), this month vs last month, this year vs
  last year, last 7 days vs the previous 7, last 30 days vs the previous 30, and this month vs
  the same month last year.
- **Editable:** either side can be changed. Shift it with ‹ ›, choose another week or month,
  or pick any custom date range in the calendar. ⇄ swaps the two sides. The chosen comparison
  is kept in the URL (`#/compare/2026-W49/2026-W48`) and can be saved as a favourite.
- **Percentages, defined:** the headline is **completion %** (done ÷ active days), so periods
  of different lengths (30 vs 31 days) compare fairly. Δ is shown as **percentage points**
  (71% → 80% = +9 pp), with the **relative change** in brackets (+12.7%). If side A is 0, the
  relative change shows "new" instead of a division by zero. Raw counts appear as secondary text.
- **Colours:** ▲ green, ▼ red, = grey. "Better" can be inverted for future quit-habits.
- From any row you can jump to that habit's grid to **fix a tick** that was wrong; the
  comparison recalculates at once.
- **Export:** the comparison can be shared as an image card or printed (§14).

---

## 13. Settings (everything customisable, all exportable)

| Group | Settings |
|---|---|
| Appearance | Theme (system, light, dark), accent colour, density, cell shape, show emoji, weekend tint |
| Calendar | Week starts on (Mon or Sun), day boundary hour, date and time format (12 h / 24 h), week numbers, allow ticking future days |
| **Day parts** | The list of parts of the day: name, emoji, start and end (add, rename, reorder, delete) |
| Defaults for new habits | Emoji, colour, time, goal period and target, points, schedule, reminder on or off |
| **Notifications** | Morning brief (on/off, time), end-of-day report (on/off, time), weekly and monthly reports, per-habit reminders master switch, window-closing nag, snooze length, quiet hours, streak milestones, app badge, "Add reminders to my calendar" (.ics), push relay URL (§10.4, empty = off), a "Send test notification" button |
| Behaviour | Default tab on launch, haptics, swipe to change day, confirm before delete, long-press duration, on-time grace period, overall-streak threshold |
| Data | Export everything, export settings only, save list as template, import, backup reminder interval, storage status, reset settings, erase all data (confirmation requires typing "DELETE") |
| Language | UI strings (English in v1; the string table is ready for Hindi later) |
| About | Version, "works offline" badge, privacy statement, a link to report an issue on GitHub |

All settings live in one typed `Settings` object with `DEFAULT_SETTINGS`. The settings screen
is generated from a schema, so a new setting needs only one line.

---

## 14. Import, export, and templates

### 14.1 One backup file

```jsonc
{
  "app": "habit-tracker",
  "schemaVersion": 1,
  "exportedAt": "2026-12-07T09:40:00.000Z",
  "kind": "full",              // "full" | "settings" | "template"
  "settings": { ... },
  "habits":   [ ... ],         // sections included
  "entries":  [ ... ],
  "notes":    [ ... ]
}
```

- The file is named `habits-backup-2026-12-07.json`. On mobile it is offered through the Web
  Share API (straight to Drive or WhatsApp); elsewhere it downloads.
- **Import:** pick a file → validate (problems are explained in plain language and never
  dropped silently) → preview ("12 habits, 3 sections, 340 ticks, 5 notes, settings") →
  **Replace all** or **Merge** (matched by `id`, the newer `updatedAt` wins) → one transaction.
  The current data is automatically exported before a Replace.
- **Settings only** and **Template** (habits + sections, with no ticks) are the same format
  with less in it.
- Optional: a CSV export of entries for spreadsheets.

### 14.2 Starter templates (habit packs)

Built in (about 1 KB each, as JSON): Morning routine, Fitness, Study & DSA, Diet & nutrition,
Night wind-down, and a "Before office / After office" day split. Each pack includes its
sections, times and goals. These are the **only** way habits appear without you typing them.

### 14.3 Print and share templates (M9)

Printing uses `window.print()` with a print stylesheet, and "Save as PDF" comes from the
browser's print dialog. Images are drawn on a canvas, saved as PNG, and shared through
`navigator.share({ files })`.

| Template | Sizes | With data / blank |
|---|---|---|
| Monthly grid (like the notebook) with sections, Goal and Achieved, a notes box and a score line | A4 / Letter, portrait or landscape | both |
| Weekly sheet with times | A4 / Letter / A5 | both |
| Year heatmap (one habit, or overall) | A4 / square image | data |
| Month summary card | 1080×1080, 1080×1920 | data |
| Compare card (this vs last) | 1080×1080, 1080×1920 | data |
| Streak card for one habit | 1080×1080 | data |

---

## 15. PWA, GitHub Pages, and shortcuts

- **GitHub Pages:** `.github/workflows/pages.yml` builds on every push to `master` and deploys
  with `actions/deploy-pages`. Repository setting needed once: Settings → Pages → Source →
  **GitHub Actions**. Vite `base` and the manifest `scope` are `/habbit-tracking/`. A custom
  domain can be added later with a `CNAME` file.
- `manifest.webmanifest`: `display: standalone`, theme colours, 192 and 512 px icons plus a
  maskable icon, and `start_url: "./#/today"`.
- **Shortcuts** (long-press on the app icon): *Today*, *New habit*, *New note*, *Stats*,
  *Compare*.
- **Install button** in the Menu (`beforeinstallprompt` on Chromium), and a "Share → Add to
  Home Screen" guide on iOS. The guide explains that iOS needs this for notifications and to
  keep data.
- **Service worker:** precaches every built file, and handles `push`, `notificationclick`
  (Done, Snooze, open) and `periodicsync`. Updates show a "New version, reload" toast.

### "No network" guarantee

A CSP meta tag: `default-src 'self'; connect-src 'self'; img-src 'self' data: blob:;
style-src 'self' 'unsafe-inline'; object-src 'none'`. If the user enables the push relay,
its host is added to `connect-src` at runtime (the only exception). The app uses no
third-party scripts, fonts or images. A Playwright test blocks every request to another
origin and checks that the app still works.

### Fonts and Devanagari

System fonts only: `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans",
"Noto Sans Devanagari", sans-serif`, plus the system emoji fonts. User text gets `dir="auto"`.
Dates and times use `Intl.DateTimeFormat`. Text length is measured in graphemes
(`Intl.Segmenter`).

---

## 16. Design system

- **Tokens** in `styles/tokens.css`: colours (light and dark), a 4 px spacing scale, radii,
  font sizes, shadows and motion.
- **Accent:** indigo. The 10 habit colours each give a white ✓ that meets WCAG AA contrast in
  both themes. "Due now" uses the accent bar; "overdue" uses a small red dot. Neither relies on
  colour alone (there is also a text label for screen readers).
- **Dark mode:** follows `prefers-color-scheme` unless overridden; `color-scheme` and
  `theme-color` are updated too.
- **Touch targets** are at least 44×44 px. Rows are 56 px (48 px in compact mode).
- **Accessibility:** cells are `<button aria-pressed>` with full labels; focus rings are
  visible; reduced motion is respected.
- **Desktop keyboard:** `←/→` change the day, `t` today, `n` new habit, `d` new divider,
  `1–9` tick, `c` compare, `/` search notes, `?` help.

---

## 17. Project structure

```
habbit-tracking/
├─ index.html                 # CSP, theme-color, manifest link
├─ public/                    # icons, manifest.webmanifest, templates/*.json
├─ src/
│  ├─ main.tsx
│  ├─ app/                    # shell, router, tab bar, toasts
│  ├─ db/                     # Store interface, IndexedDB impl, migrations
│  ├─ domain/                 # PURE logic + unit tests
│  │  ├─ dates.ts  times.ts   #   dates, ISO weeks, day boundary; HH:MM, windows, day parts
│  │  ├─ goals.ts  streaks.ts #   targets, goal met; current, best, history
│  │  ├─ stats.ts  compare.ts #   scores, rates, on-time; period comparison, pp and relative Δ
│  │  ├─ schedule.ts          #   which notifications fire when (shared with the SW)
│  │  ├─ digest.ts            #   morning brief / EOD / weekly text from data
│  │  ├─ ics.ts               #   calendar export
│  │  ├─ ordering.ts          #   reorder, sections
│  │  └─ backup.ts            #   export, validate, migrate, merge, templates
│  ├─ state/                  # signals
│  ├─ ui/                     # Checkbox, Sheet, Toast, LongPress, Sortable, EmojiPicker,
│  │  └─ charts/              #   CalendarSheet, TimePicker; Line, Bar, GroupedBar, Ring, Heatmap
│  ├─ views/                  # Onboarding, Day, Grid, Stats*, Compare*, Notes, Settings,
│  │                          #   Templates*, Archived, Report   (*lazy)
│  ├─ sw.ts                   # service worker: precache, push, notificationclick, periodicsync
│  └─ styles/
├─ relay/                     # (M7b, optional) Cloudflare Worker for push
├─ tests/e2e/
├─ docs/                      # PLAN.md, DATA_MODEL.md, DECISIONS.md, PUSH_RELAY.md
└─ .github/
   ├─ ISSUE_TEMPLATE/         # bug, feature, task (with P0–P3)
   ├─ pull_request_template.md
   └─ workflows/              # ci.yml, pages.yml, issue-priority.yml
```

---

## 18. Milestones

Each milestone ends with a deployed, usable release on GitHub Pages. Each one becomes a
GitHub milestone with issues.

| Milestone | Contents | Estimate |
|---|---|---|
| **M0 Scaffold** | Vite + Preact + TS + Biome + Vitest + Playwright; tokens and themes; router; app shell; manifest + custom SW; CSP; CI; **Pages deploy from `master`**; size budget; issue and PR templates | 0.5 day |
| **M1 Basic tracker** | Empty first launch with **template picker**; add habit (name + emoji); Day view; tick and untick; previous and next day; IndexedDB; theme toggle | 1–2 days |
| **M2 Habit management** | Long-press sheet; edit; archive and restore; delete with Undo; **drag and drop**; **section dividers** (insert anywhere, collapse, progress); emoji picker; colours | 2 days |
| **M3 Grids and navigation** | Week and Month grids; skipped state; calendar jump; swipe between days; deep links | 2–3 days |
| **M4 Goals, time and streaks** | Goal + schedule + points; **time per habit** + day parts; due-now and overdue; `doneAt`; **per-habit streaks**; Goal, Achieved and Streak columns | 2–3 days |
| **M5 Settings and data** | Schema-driven settings; defaults; full / settings / template import and export; backup reminder; persistent storage; reset and erase | 2 days |
| **M6 Analytics and compare** | Dashboard; all charts in §12.2; year heatmap; per-habit page with streak history; **Compare** with presets, editable periods, pp and % deltas | 3–4 days |
| **M7 Notifications (no server)** | Permission UX; in-app scheduler; morning brief, habit reminders, window nag, EOD report, weekly and monthly reports; Done and Snooze actions; quiet hours; app badge; Periodic Sync; `showTrigger` detection; **.ics calendar export**; Report screens | 2–3 days |
| **M7b Push relay (optional)** | Cloudflare Worker + VAPID + empty push + on-device text; settings toggle; `docs/PUSH_RELAY.md` | 1–2 days, **after your go-ahead** |
| **M8 Notes** | Day, week and month notes; Notes tab with filter and search | 1 day |
| **M9 Print and share** | Print sheets; share cards (summary, compare, streak); more template packs; save list as template | 2 days |
| **M10 Polish, v1.0** | Accessibility; keyboard shortcuts; PWA shortcuts and install UX; Devanagari and long-name checks; performance pass; README screenshots | 2 days |

**Total:** about 4 weeks of part-time work. M1 alone is enough to start using the app, and
M4 makes it time-aware.

---

## 19. Quality gates (CI, from M0)

- `biome check`, `tsc --noEmit`, `vitest run`, `playwright test` (mobile viewports), and `vite build`.
- `size-limit`: initial JS ≤ 40 KB gz, CSS ≤ 10 KB gz, each lazy route ≤ 25 KB gz, service
  worker ≤ 15 KB gz.
- Domain coverage ≥ 90%. Specific tests: DST changes, ISO week 53, ranges that cross midnight,
  streaks with skips and schedules, comparisons of unequal lengths, and side A = 0.
- E2E must-pass flows: first launch → apply a template → tick → reload → still ticked; insert a
  divider between two habits; drag a habit from position 3 to 1 across a section; long-press →
  archive → restore; export → erase → import → identical data; compare this week vs last week
  matches hand-computed numbers; a notification fires at a mocked time and its Done action
  ticks the habit; the app works with all other origins blocked.
- Lighthouse: Performance ≥ 95, Accessibility ≥ 95, Best Practices = 100.

---

## 20. Issues, priorities and workflow

- **Branches:** `master` is the main branch and deploys to Pages. Feature work goes on short
  branches and is merged through pull requests.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:` …), one logical change each.
- **Issue templates** (`.github/ISSUE_TEMPLATE/`): 🐛 Bug, ✨ Feature, 🧩 Task. Each has a
  **Priority** dropdown, and a workflow (`issue-priority.yml`) applies the matching label:

  | Label | Meaning | When to fix |
  |---|---|---|
  | **P0** | Critical: data loss, the app does not open, ticking is broken | Now, before anything else |
  | **P1** | High: a core feature is broken or badly needed | This milestone |
  | **P2** | Medium: a workaround exists, or it is nice to have | Next milestone |
  | **P3** | Low: polish, ideas, someday | Backlog |

- Each issue also has an **Area** (Day view, Grid, Habits and sections, Time and reminders,
  Notifications, Stats and compare, Notes, Settings and data, Templates and print, PWA and
  install, Docs and CI) and an optional milestone.
- The PR template asks for: the linked issue, what changed, docs updated, screenshots (mobile,
  light and dark), verification steps, and the bundle size change.

---

## 21. Future scope (research: what the top habit apps do)

| App | Notable idea | Worth adding? |
|---|---|---|
| **Loop Habit Tracker** | "Habit strength" score (forgiving moving average); numeric habits; CSV export | ✅ Strength score next to streaks |
| **Habitify** | Time-of-day groups; skip and fail states; check-in notes | ✅ Covered by day parts and sections; add a "failed" state |
| **Streaks** (iOS) | Negative habits; timed habits | ✅ Quit habits (with inverted compare colours) |
| **HabitKit** | Mini heatmap on every habit card; several completions a day | ✅ Optional mini heatmap in the Day view |
| **Habitica** | RPG gamification | ⚠️ Light version only: points and levels |
| **HabitNow** | Habits + to-dos; checklists inside a habit | ✅ Checklist sub-items ("Protein + Creatine") |
| **Way of Life** | Yes / No / Skip chains; notes per entry | ✅ A note on each tick |
| **TickTick** | Reflection on each check-in; Pomodoro | ✅ Focus timer for timed habits |
| **Daylio** | Mood + activities correlation; Year in Pixels | ✅ Daily mood or energy, correlated with habits |
| **Strides** | Yes/no, target, average, milestone and project trackers | ✅ **Quantity habits** (Water 4 L, steps) and **metrics** (sleep hours, screen time) |

### Future backlog (rough priority)

1. Quantity habits and daily metrics (Water 4 L, sleep hours, screen time), with line charts.
2. Different times on different weekdays (`timeByWeekday`).
3. Habit strength score.
4. Quit habits and an explicit "failed" state.
5. Mood or energy per day, with correlation insights.
6. Checklist sub-items.
7. Encrypted backup files (WebCrypto AES-GCM with a passphrase).
8. Sync without a server: auto-save the backup into a chosen folder (File System Access API),
   or a device-to-device transfer through a QR code.
9. Hindi UI.
10. Focus timer.
11. An optional SQLite-on-OPFS store.
12. A Year in review card.

---

## 22. Decisions

| Decision | Status |
|---|---|
| Main branch | ✅ `master` |
| Hosting | ✅ GitHub Pages via Actions |
| Default habits | ✅ None; starter templates only |
| Sections | ✅ Divider rows in the same ordered list, with an optional time |
| UI library | Preact + signals (default) |
| Storage | IndexedDB now; SQLite/OPFS later only if needed |
| Week start | Monday (configurable) |
| Delete | Hard delete with Undo; archive is the gentle option |
| Ticking future days | Off by default (configurable) |
| Notifications | Layers 1–4 (no server) in M7 ✅. **Push relay (M7b): waiting for your decision** |
