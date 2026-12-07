# Habit Tracker: Project Plan

A personal, offline-first habit tracker that runs entirely in the browser.
No backend, no account, no network calls, no subscription, no promotion.
Installable as a PWA on phone and desktop. Mobile-first.

Status: **planning**. Nothing is built yet. This document is the source of truth
for scope, architecture and order of work. Update it in the same commit as any
change that alters a decision recorded here.

---

## 1. Goals and non-goals

### Goals

1. **Fast and very light.** First load is under 50 KB of gzipped JS+CSS. Every later
   open comes from the service worker, offline, in under 1 second on a mid-range Android phone.
2. **Fully local.** All data lives in the browser (IndexedDB). After the static
   files load, the app never touches the network. A Content-Security-Policy enforces this.
3. **Mobile-first and clean.** Big tap targets, one-hand use, clear alignment,
   today always highlighted, dark and light themes.
4. **Your data is portable.** One JSON file holds all data and settings. Import and export
   are first-class features, not hidden extras.
5. **Start very small.** The first release is a basic "tick today's habits" list.
   Every later milestone adds one feature on top of it.

### Non-goals (v1)

- Accounts, cloud sync, sharing between users, or any server.
- Ads, premium tiers, upsells, telemetry, analytics SDKs, or remote fonts and CDNs.
- Push notifications from a server. (Local reminders are covered in Future scope.)
- Social features inside the app. Sharing means exporting an image or a printout.

---

## 2. Feature list → milestone map

| # | Requested feature | Milestone |
|---|---|---|
| 0 | Very, very basic to-do: add a habit, tick it today, keep it after reload | **M1** |
| 1 | Drag and drop to reorder habits at any time | M2 |
| 2 | One emoji per habit | M1 (free text), M2 (picker) |
| 3 | Checkbox to tick and untick | M1 |
| 4 | Very light | Budget enforced in CI from M0 |
| 5 | Personal use only: no subscriptions or promotion | All milestones (a rule, not a feature) |
| 6 | Notes per day, week and month | M5 |
| 7 | Clean interface | All milestones; design tokens in M0 |
| 8 | Goals per day, week and month | M4 |
| 9 | Jump to any date, week, month or year with a calendar | M3 |
| 10 | Proper alignment and highlighting | M3 grid, M9 polish |
| 11 | Dark and light mode | M0 (tokens), M1 (toggle) |
| 12 | Analysis and charts page; week and month comparisons | M7 |
| 13 | Import and export of all data and settings in one file | M6 |
| 14 | Customisable defaults and settings, with settings-only export | M6 |
| 15 | English first, with emoji and Devanagari working everywhere | M0 font stack; M9 check |
| 16 | Fully local, no network | M0 CSP + architecture |
| 17 | Fast and lightweight | Budget + lazy routes |
| 18 | Printable and shareable tracker templates, with or without data | M8 |
| 19 | Future scope from competitor research | §12 |
| — | Long-press a habit to edit, archive or delete it | M2 |
| — | PWA install with desktop and mobile shortcuts | M0 (shell), M9 (shortcuts, install UX) |
| — | One full page per day, plus week, month and year views | M1 day, M3 week and month, M7 year |

---

## 3. Lessons from the reference screenshots

The DailyHabits screenshots and the paper bullet-journal photo are the visual reference.

**Keep:**
- A month grid with a sticky habit-name column and horizontally scrolling day columns.
- Today's column outlined in the accent colour, and today's date in a filled circle.
- A different colour for each habit's ticks.
- **Goal** and **Achieved** columns at the end of the month grid. When the goal is met,
  the Achieved value turns green.
- Notes with a timestamp under the grid. A modal or sheet to write a note.
- From the paper journal: a **line chart of daily score** under the month, like
  the hand-drawn "sleep cycle" line, and a colour bar per day.

**Fix or avoid:**
- The "Upgrade to Premium" pill. This app has none.
- Inline action icons (drag, edit, delete, archive) that squeeze the habit name to "W."
  This app puts the actions in a **long-press action sheet** instead.
- The fake divider habit "..........". Its presence shows that the user wants **sections**.
  This app adds real **section headers** (for example "Health", "Learning") that can be
  reordered like habits and never count in stats.
- Long names wrapping unevenly ("Protein + / Creatine"). Clamp names to 2 lines, keep row
  height consistent, and show the full name in the sheet.
- No way to see a day on its own. This app's default view is **one page per day**.

---

## 4. Tech stack (decisions)

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | Type safety for the data model and import validation |
| UI | **Preact + @preact/signals** (~5 KB gz) | JSX ergonomics at a fraction of React's size; signals give fine-grained updates for the large grid |
| Build | **Vite** | Fast dev server, code splitting, static output |
| Styling | Plain CSS with custom properties (design tokens); no CSS framework | Smallest possible CSS; themes are one variable swap |
| Storage | **IndexedDB** behind a `Store` interface, using the `idb` helper (~1 KB) | Built in, no download cost, works in every browser including iOS Safari |
| Charts | Hand-written SVG components (bar, line, ring, heatmap) | Chart libraries are 40–200 KB; the app needs only four simple chart types |
| Drag and drop | Custom pointer-events sortable (~150 lines) | SortableJS and dnd-kit are heavy and fight with long-press; this app needs both |
| Routing | Tiny hash router (`#/day/2026-12-07`) | Works offline, on GitHub Pages, and in an installed PWA, with no server rewrites |
| PWA | `vite-plugin-pwa` (build-time only) + `manifest.webmanifest` | Generates a precache service worker; ships no runtime JS in the app bundle |
| Lint and format | **Biome** | One fast tool instead of ESLint + Prettier |
| Unit tests | **Vitest** | Domain logic: dates, streaks, goals, stats, import and export |
| E2E tests | **Playwright**, using mobile viewports | Tick, reorder, long-press, import/export round-trip, offline |
| Size guard | `size-limit` in CI | Fails the build if the bundle budget is exceeded |
| Hosting | GitHub Pages, deployed by a GitHub Actions workflow | Free, static, HTTPS (which PWAs require) |

### Why IndexedDB instead of SQLite on OPFS (for now)

SQLite-WASM with OPFS works, but:
- the `sqlite3.wasm` file is roughly 400 KB gzipped. That is about 10 times the whole app budget;
- the fast OPFS mode needs a Web Worker, and the full OPFS VFS needs COOP/COEP headers that
  GitHub Pages cannot set (the `opfs-sahpool` VFS avoids the headers but still needs a worker);
- the data is tiny. 50 habits × 365 days is about 18,000 rows a year, and plain JS
  computes every statistic over that in a few milliseconds.

So v1 uses IndexedDB behind a small `Store` interface (`getAll`, `put`, `delete`,
`transaction`). If SQL is ever wanted, for example ad-hoc queries in the analytics page, a
`SqliteOpfsStore` can be added later behind the same interface, **lazy-loaded** only on the
page that needs it. The backup file format does not change, so moving between the two is
an export followed by an import.

---

## 5. Data model

All dates are **local calendar dates stored as strings** (`YYYY-MM-DD`), never as
timestamps. This avoids timezone and daylight-saving bugs. Timestamps (`createdAt`,
`updatedAt`) are ISO strings and are used only for sorting and for resolving merges.

```ts
type ISODate = string;      // "2026-12-07"
type WeekKey = string;      // "2026-W49"  (ISO week, or a Sunday-start week per settings)
type MonthKey = string;     // "2026-12"

interface Habit {
  id: string;               // crypto.randomUUID()
  kind: 'habit' | 'section';// 'section' = header row, never counted in stats
  name: string;             // any Unicode: English, Devanagari, emoji
  emoji: string;            // one grapheme or ""; may be empty
  color: string;            // palette token, e.g. "green", "pink"
  order: number;            // 0..n-1, renumbered on every reorder
  goal: Goal;               // ignored for sections
  points: number;           // weight in the daily score, default 1
  schedule: Weekday[];      // days it is expected; default all 7
  startDate: ISODate;       // days before this are not counted against the habit
  archivedAt: ISODate | null;
  createdAt: string;
  updatedAt: string;
}

interface Goal {
  period: 'day' | 'week' | 'month';
  target: number;           // day: 1 (=every scheduled day); week: 1..7; month: 1..31
}

interface Entry {           // stored only when not empty; no row = not done
  habitId: string;
  date: ISODate;
  state: 'done' | 'skipped';// skipped = rest day, does not break streaks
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

interface Settings { /* see §9 */ }
```

**IndexedDB stores:** `habits` (key `id`), `entries` (key `[habitId, date]`, with indexes on
`date` and `habitId`), `notes` (key `id`, index on `[scope, key]`), `settings` (a single
record), and `meta` (`schemaVersion`, `lastBackupAt`).

**Loading:** on startup the app loads everything into memory signals (a few thousand
records loads in well under 200 ms). Every write goes to memory first, so the UI updates
at once, and then to IndexedDB in one transaction per user action.

**Multiple tabs:** a `BroadcastChannel` tells other open tabs to reload state after a write.

**Migrations:** `meta.schemaVersion` plus an ordered list of migration functions. The
importer runs the same migrations, so old backup files always import.

**Durability:** on first launch the app calls `navigator.storage.persist()`. Settings shows
the storage status, and the app reminds you to back up if your last backup is older than N
days (14 by default, configurable).

---

## 6. Domain rules (exact definitions)

These rules are pure functions in `src/domain/`, each with unit tests. The UI never
computes a statistic itself.

- **Active on a day:** `kind = 'habit'`, `startDate ≤ day`, the day is in `schedule`, and the
  habit was not archived on or before that day.
- **Day score:** the sum of `points` for done active habits.
  **Day %** = score ÷ the sum of `points` for all active habits on that day. If no habits are
  active, the day shows "—" rather than 0%.
- **Goal progress for a period:** the number of `done` entries in that period.
  - `day` goal: met on a day if done. In a week or month view, the target is the number of
    active days in the period (this is how "26" appears for December in the screenshot).
  - `week` goal N: met when done ≥ N in the week. In the month view, the target is shown as
    `round(N × activeDays ÷ 7)`.
  - `month` goal N: met when done ≥ N in the month.
- **Streak (day goal):** consecutive active days marked done, counting back from today.
  Days marked skipped and days the habit is not scheduled are passed over and do not break
  the streak. If today is not done yet, the streak counts back from yesterday, so it does
  not drop to 0 in the morning.
- **Streak (week or month goal):** consecutive periods that met the goal. The current
  period counts only once its goal is met.
- **Best streak:** the longest such run over all history.
- **Completion rate:** done ÷ active days in the selected range.
- **Future days:** cannot be ticked; their cells are disabled. This can be changed in Settings.
- **Day boundary:** a setting with default 00:00. A night owl can set 04:00, so that ticking
  at 1 am counts for the previous day.

---

## 7. Screens and UX

### Navigation

Mobile: a bottom tab bar with **Today · Grid · Stats · Notes · Menu**.
Desktop (≥ 900 px): a left sidebar with the same items, and more columns visible in the grid.

### 7.1 Day view (default, "one full page per day")

```
┌──────────────────────────────────┐
│ ‹   Mon, 7 Dec 2026   ›     ☾  │  ← tap the date: calendar sheet; swipe ←/→: change day
│      ◔ 9/21 done · 12 pts       │  ← progress ring + day score
├──────────────────────────────────┤
│ HEALTH                          │  ← section header
│ ⏰ Wake (6 am)          🔥4  [ ] │
│ ☕ Black coffee          🔥1  [✓] │  ← checkbox in the habit's colour
│ 🏋 Gym + cardio   2/4 wk     [✓] │  ← weekly goal progress shown inline
│ ...                              │
│ LEARNING                        │
│ 💻 DSA Leetcode               [ ] │
├──────────────────────────────────┤
│ Notes for today         + Note  │
│ 9:36 am · Testing 123 😁        │
└──────────────────────────────────┘
          [ + New habit ]             ← floating button
```

- Tap anywhere on a row (or its checkbox) to tick or untick it. There is a light haptic tap
  (`navigator.vibrate(10)`) where supported, and a short check animation that is turned off
  when the system asks for reduced motion.
- Swipe left or right to move between days. A "Today" pill appears when you are viewing
  another day.
- Archived habits are not shown. Habits that are not scheduled for the day appear dimmed
  at the bottom, under "Not today".

### 7.2 Long-press action sheet (on any habit row, in any view)

- Press and hold for 450 ms. The phone vibrates and the row lifts.
  - **Release without moving** → the action sheet opens:
    `Edit · Change emoji · Move up · Move down · Archive · Delete`, plus the habit's mini stats.
  - **Move more than 8 px while holding** → drag mode starts (see 7.3). The sheet does not open.
- On desktop, a right-click or the `⋯` button on hover opens the same sheet.
- **Delete** asks for confirmation ("Delete 'Gym' and its 143 ticks?") and then shows a
  5-second **Undo** toast. **Archive** needs no confirmation and can always be undone from
  Menu → Archived.

### 7.3 Drag and drop reorder

- Available at any time, in the Day, Week and Month views: long-press and then drag.
- Desktop: an always-visible `⋮⋮` handle on hover, which drags immediately.
- The page auto-scrolls near the top and bottom edges. A placeholder gap shows where the row
  will land. Sections are dragged the same way as habits.
- On drop, all `order` values are renumbered in one IndexedDB transaction.
- For accessibility, "Move up" and "Move down" in the sheet, and `Alt+↑ / Alt+↓` on
  desktop, reorder without dragging.

### 7.4 Week and Month grids ("Grid" tab, with a Week | Month | Year switch)

- The habit-name column stays fixed while the day columns scroll horizontally. When the
  grid opens, it scrolls so that today is in view.
- Today's column has an accent outline and the date in a filled circle, as in the screenshot.
  Weekend columns have a slightly tinted header (optional, set in Settings).
- Each cell is a 36–40 px rounded square. Done = filled with the habit's colour and a ✓.
  Skipped = a diagonal hatch. Future = faded and disabled.
- Tap a cell to tick or untick it. Long-press a cell to mark it skipped or to add a day note.
- The last two columns are **Goal** and **Achieved**. When the goal is met, Achieved turns green.
- Under the grid: a **daily score line chart** for the period (the bullet-journal "cycle"
  line), and the period's notes.
- Performance: one delegated click listener for the whole grid, and no per-cell components.
  930 cells (30 habits × 31 days) render without virtualisation.

### 7.5 Calendar jump

Tap the date title in any view → a bottom sheet opens with:
- a month calendar in which each day has a small dot coloured by its Day %,
- month and year dropdowns (or a year strip) to jump far,
- the buttons **Today**, **This week** and **This month**,
- and, in Week view, a choice of week number.

The URL changes too (`#/day/2026-12-07`, `#/week/2026-W49`, `#/month/2026-12`,
`#/year/2026`), so the browser's back button works.

### 7.6 Add and edit habit sheet

The fields are Name, Emoji (picker plus free typing), Colour (10 swatches), Goal (period
and target), Schedule (weekday chips), Points, Start date, and a toggle between Section and
Habit. New habits take their defaults from Settings.

**Emoji picker:** a built-in list of about 300 common emoji in groups (fitness, food, study,
health, home…), a search by English keyword, and a "type or paste any emoji" field. No
emoji font or large dataset is downloaded; the system emoji font is used.

---

## 8. Notes (day, week and month)

- A day, week or month can have any number of notes. Each note shows its timestamp, as in
  the screenshot.
- Each view shows the notes for its own scope (Day view: the day's notes; Week view: the
  week's notes; Month view: the month's notes), with a "+ Note" button.
- The **Notes tab** lists all notes newest first, with a filter by scope and a text search.
- Notes are plain text. Line breaks are kept, and emoji and Devanagari work as normal.
  Markdown is left for later.

---

## 9. Settings (everything customisable, all exportable)

| Group | Settings |
|---|---|
| Appearance | Theme (system, light, dark), accent colour, density (comfortable or compact), cell shape (rounded or circle), show emoji, weekend tint |
| Calendar | Week starts on (Mon or Sun), day boundary hour, date format, show week numbers, allow ticking future days |
| Defaults for new habits | Emoji, colour, goal period and target, points, schedule |
| Behaviour | Default tab on launch, haptics on or off, swipe to change day, confirm before delete, long-press duration |
| Data | Export everything, export settings only, import, backup reminder interval, storage status and "request persistent storage", **reset settings to defaults**, **erase all data** (confirmation requires typing "DELETE") |
| Language | UI strings (English in v1; the string table is ready for Hindi later) |
| About | Version, a "works offline" badge, privacy statement ("Nothing leaves this device") |

All settings live in one `Settings` object with a typed `DEFAULT_SETTINGS`. The settings
screen is generated from a schema, so a new setting needs only one line.

---

## 10. Import and export (one file)

```jsonc
{
  "app": "habit-tracker",
  "schemaVersion": 1,
  "exportedAt": "2026-12-07T09:40:00.000Z",
  "kind": "full",              // or "settings"
  "settings": { ... },
  "habits":   [ ... ],
  "entries":  [ ... ],
  "notes":    [ ... ]
}
```

- The file is named `habits-backup-2026-12-07.json`. On mobile it is offered through the
  Web Share API, so it can go straight to Drive or WhatsApp; elsewhere it downloads.
- **Import flow:** pick a file → it is validated (unknown or invalid fields are reported in
  plain language, never silently dropped) → a preview ("12 habits, 340 ticks, 5 notes,
  settings") → choose **Replace all** or **Merge** (records are matched by `id`, and the newer
  `updatedAt` wins) → one IndexedDB transaction applies the change. Before a Replace, the
  current data is automatically exported to a file first.
- **Settings-only export and import**, for sharing your setup or moving it to a new device.
- Optional extra (M6 or later): a CSV export of entries for spreadsheets.

---

## 11. Templates: print and share (M8)

Everything is generated locally. Printing uses `window.print()` with a print stylesheet,
and "Save as PDF" comes from the browser's print dialog, so no PDF library is needed.
Images are drawn on a `<canvas>`, saved as PNG, and shared through
`navigator.share({ files })` or downloaded.

| Template | Sizes | With data / blank |
|---|---|---|
| Monthly grid (like the notebook): habits × days, Goal and Achieved columns, notes box, score line | A4 / Letter, portrait or landscape | both |
| Weekly sheet | A4 / Letter / A5 | both |
| Year heatmap (one habit, or overall) | A4 / square image | data |
| Month summary card: completion %, best streaks, top habits | 1080×1080, 1080×1920 (stories) | data |
| Streak card for one habit | 1080×1080 | data |

**Starter habit packs** (the other meaning of "template"): Morning routine, Fitness, Study
and DSA, Diet. Choosing a pack adds its habits, and you can edit them afterwards. A pack is
just a settings-only style JSON file, so you can create your own and share it as a file.

---

## 12. Analytics and charts (M7)

Analytics is a separate route, loaded lazily, so the Day view never pays its cost.

- **Overview:** today's %, the overall current streak, this week vs last week and this month
  vs last month (with ▲▼ deltas), and the best and weakest habits this month.
- **Points chart:** a line chart of the daily score over 30, 90 or 365 days, with a 7-day
  rolling average.
- **Weekly performance:** a bar chart of completion % per week, comparing weeks.
- **Monthly performance:** a bar chart of completion % per month, comparing months, plus a
  year view.
- **Year heatmap:** a GitHub-style grid of Day %, in the Grid → Year tab and in Stats.
- **Per-habit page:** current and best streak, completion rate, goal hit rate per period,
  a heatmap calendar, a weekday distribution ("you skip Gym on Fridays"), a trend line, and
  the habit's ticks list.
- **Compare:** pick any two periods (week vs week or month vs month) and see per-habit
  results side by side with deltas.

All numbers come from `src/domain/stats.ts`, which is unit-tested. Charts only draw the
numbers they are given.

---

## 13. PWA, install, and shortcuts

- `manifest.webmanifest`: `display: standalone`, theme and background colours for each
  theme, 192 and 512 px icons plus a maskable icon, and `start_url: "./#/today"`.
- **Shortcuts** (the menu when you long-press the app icon on Android and desktop):
  *Today*, *New habit*, *New note*, *Stats*.
- **Install button** in the Menu, using `beforeinstallprompt` on Chromium. On iOS, a short
  "Share → Add to Home Screen" guide is shown, because iOS has no install prompt.
- **Service worker:** precaches every built file. Updates show a "New version, reload"
  toast and never reload by surprise.
- **App badge** (`navigator.setAppBadge`) shows the number of habits left today, where
  the browser supports it.
- iOS note: Safari can delete website data after 7 days without use, unless the app is
  installed to the Home Screen. The app shows a one-time tip recommending installation and
  regular backups.

### "No network" guarantee

A CSP meta tag: `default-src 'self'; connect-src 'self'; img-src 'self' data: blob:;
style-src 'self' 'unsafe-inline'; object-src 'none'`. The app uses no third-party
scripts, fonts or images. A Playwright test blocks every request to another origin and
checks that the app still loads and works.

### Fonts and Devanagari

The app uses system fonts only:
`system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Devanagari", sans-serif`,
plus the system emoji fonts. `<html lang="en">`; user text gets `dir="auto"`. Dates use
`Intl.DateTimeFormat`. Text length is measured in graphemes (`Intl.Segmenter`), so emoji
and Devanagari conjuncts are never cut in half.

---

## 14. Design system

- **Tokens** in `styles/tokens.css`: colours (light and dark), spacing on a 4 px scale,
  radii, font sizes, shadows, and motion durations.
- **Accent:** indigo (`#6366F1` in light, lighter in dark). The 10 habit colours are chosen so
  that a white ✓ on each meets WCAG AA contrast in both themes.
- **Dark mode:** follows `prefers-color-scheme` unless overridden. `color-scheme` and
  `<meta name="theme-color">` are updated so the system bars match.
- **Touch targets:** at least 44×44 px. Rows are 56 px tall (48 px in compact mode).
- **Accessibility:** cells are `<button aria-pressed>` with labels such as "Gym + cardio,
  Monday 7 December, done"; focus rings are visible; reduced motion is respected; nothing is
  shown by colour alone (✓ glyph and hatch pattern).
- **Desktop keyboard:** `←/→` change the day, `t` jumps to today, `n` adds a habit, `1–9`
  tick habits 1–9, `/` searches notes, `?` lists the shortcuts.

---

## 15. Project structure

```
habbit-tracking/
├─ index.html                 # CSP, theme-color, manifest link
├─ public/                    # icons, manifest.webmanifest
├─ src/
│  ├─ main.tsx                # boot: open DB → load state → render
│  ├─ app/                    # App shell, router, tab bar, toasts
│  ├─ db/                     # Store interface, IndexedDB impl, migrations
│  ├─ domain/                 # PURE logic + unit tests
│  │  ├─ dates.ts             #   local dates, ISO weeks, week start, day boundary
│  │  ├─ goals.ts             #   period targets, goal met
│  │  ├─ streaks.ts           #   current and best streaks
│  │  ├─ stats.ts             #   day score, rates, comparisons
│  │  ├─ ordering.ts          #   reorder / renumber
│  │  └─ backup.ts            #   export, validate, migrate, merge
│  ├─ state/                  # signals: habits, entries, notes, settings, ui
│  ├─ ui/                     # Checkbox, Sheet, Toast, LongPress, Sortable,
│  │  └─ charts/              #   EmojiPicker, CalendarSheet; Line, Bar, Ring, Heatmap
│  ├─ views/                  # Day, Grid(Week/Month/Year), Stats*, Notes,
│  │                          #   Settings, Templates*, Archived   (*lazy)
│  └─ styles/                 # tokens.css, base.css, print.css
├─ tests/e2e/                 # Playwright (Pixel 7 + iPhone 14 + desktop)
├─ docs/                      # PLAN.md (this file), DATA_MODEL.md, DECISIONS.md
└─ .github/workflows/         # ci.yml (lint, typecheck, test, size), pages.yml (deploy)
```

---

## 16. Milestones

Each milestone ends with a release that is deployed and usable. Later milestones never
block using the app.

### M0: Scaffold (0.5 day)
Vite + Preact + TS + Biome + Vitest + Playwright; design tokens with light and dark
themes; hash router; app shell with the tab bar; manifest and service worker; CSP; GitHub
Actions for CI and the Pages deploy; `size-limit` budget.
**Done when:** an empty shell installs as a PWA, opens offline, and CI is green.

### M1: Very, very basic tracker (1–2 days)
Day view with a list of habits; add a habit (name + emoji text field); tap to tick and
untick; previous and next day arrows; data saved in IndexedDB; theme toggle.
**Done when:** you can use it every day on your phone and nothing is lost after a reload or offline.

### M2: Habit management (2 days)
Long-press action sheet; edit; archive (plus an Archived list with Restore); delete with
Undo; drag and drop reorder with auto-scroll; **sections**; emoji picker; colour per habit.

### M3: Grids and navigation (2–3 days)
Week and Month grids with a sticky column, today highlight and tap-to-tick cells; skipped
state; calendar jump sheet; swipe between days; deep-link URLs.

### M4: Goals and points (1–2 days)
Goal (day, week or month) + schedule + points + start date in the habit sheet; goal
progress in the Day view; Goal and Achieved columns with the green highlight; streak 🔥 badges.

### M5: Notes (1 day)
Day, week and month notes; Notes tab with filter and search.

### M6: Settings and data (2 days)
Schema-driven Settings screen; defaults for new habits; full and settings-only import and
export with preview and merge; backup reminder; persistent storage request; reset and erase.

### M7: Analytics (3 days)
Overview; points line chart; weekly and monthly bars; year heatmap (also in Grid → Year);
per-habit page; compare periods.

### M8: Templates (2 days)
Print stylesheet and printable monthly and weekly sheets (blank or with data); PNG share
cards; starter habit packs.

### M9: Polish and v1.0 (2 days)
Accessibility pass; keyboard shortcuts; PWA shortcuts, install UX and app badge;
Devanagari and long-name checks; performance pass against the budget; README with screenshots.

**Total:** about 3 weeks of focused part-time work. M1 alone is enough to start using the app.

---

## 17. Quality gates (CI, from M0)

- `biome check`, `tsc --noEmit`, `vitest run`, `playwright test` on mobile viewports, and
  `vite build`.
- `size-limit`: initial JS ≤ 40 KB gz, CSS ≤ 10 KB gz, and each lazy route ≤ 25 KB gz.
- Domain coverage ≥ 90% (dates, streaks, goals, stats and backup are where bugs hide).
- E2E must-pass flows: add and tick a habit → reload → still ticked; drag a habit from
  position 3 to position 1; long-press → archive → restore; export → erase → import →
  identical data; the app loads with all network access blocked once installed.
- Lighthouse in CI: Performance ≥ 95, Accessibility ≥ 95, Best Practices = 100.

---

## 18. Risks and mitigations

| Risk | Mitigation |
|---|---|
| The browser clears storage (iOS 7-day rule, "clear site data") | `storage.persist()`, an install prompt, backup reminders, and one-tap export via Share |
| Long-press conflicts with scrolling or drag | One gesture state machine: a 450 ms hold, 8 px movement tolerance before the hold, and cancel on scroll; tested on Android Chrome and iOS Safari |
| Timezone and DST bugs in dates | Calendar dates stored as strings; one `dates.ts` module with tests across DST changes and year boundaries (ISO week 53, 1 Jan) |
| Bundle creep | `size-limit` in CI; heavy routes lazy-loaded; no UI or chart libraries |
| Import of a bad or old file corrupts data | Strict validation, a migration step, a preview, an automatic backup before Replace, and a single transaction |
| No backend means no sync | Accepted for v1; see Future scope for options that keep the no-server rule |

---

## 19. Future scope (research: what the top habit apps do)

Features of the leading habit trackers that are worth borrowing. Each would be
added after v1 without breaking the local-only rule.

| App | Notable idea | Worth adding? |
|---|---|---|
| **Loop Habit Tracker** (Android, open source) | A "habit strength" score (an exponential average that forgives a single miss); "N times per week" frequency; numeric habits; CSV export | ✅ Strength score next to streaks |
| **Habitify** | Time-of-day groups (Morning, Afternoon, Evening); skip and fail states; habit notes on each check-in; areas | ✅ Time-of-day sections (our sections already cover most of this) |
| **Streaks** (iOS) | Negative habits ("Don't smoke"); timed habits; a small, focused list | ✅ Negative / "quit" habits |
| **HabitKit** | A GitHub-style mini heatmap on every habit card; multiple completions per day; local-first with file backup | ✅ An optional mini heatmap in the Day view |
| **Habitica** | RPG gamification: XP, levels, rewards | ⚠️ Light version only: points and levels, no game layer |
| **HabitNow** | Habits and to-dos in one app; checklists inside a habit | ✅ Checklist sub-items (e.g. "Protein + Creatine") |
| **Way of Life** | Yes / No / Skip with a coloured chain; trend charts; notes per entry | ✅ Explicit "failed" state, separate from "not logged" |
| **TickTick (habits)** | Reflection log on each check-in; Pomodoro focus timer | ✅ An optional note per tick (a long-press on the cell already opens one) |
| **Daylio** | Mood plus activities, with correlation ("you are happier on gym days"), and "Year in Pixels" | ✅ A daily mood or energy score, correlated with habits |
| **Strides** | Tracker types: yes/no, target, average, milestone, project | ✅ **Quantity habits** (Water 4 L, steps, pages) and **metrics** (sleep hours, screen time, as in the notebook's line charts) |

### Future backlog (rough priority)

1. **Quantity habits and daily metrics**: Water 4 L, sleep hours, screen time, with line
   charts like the bullet-journal photo.
2. **Habit strength score**, in the style of Loop.
3. **Negative ("quit") habits** and an explicit **failed** state.
4. **Mood or energy per day**, with correlation insights.
5. **Checklist sub-items** inside a habit.
6. **Local reminders.** Without a server these are limited: they work while the app is open,
   or through the Notification and Periodic Background Sync APIs on installed Chromium apps.
   They do not work reliably on iOS. Document this honestly in the app.
7. **Encrypted backup files** (WebCrypto AES-GCM with a passphrase).
8. **Sync without a server:** auto-save the backup into a folder you choose with the File
   System Access API (on desktop, that folder can be synced by Drive or Dropbox), or a
   device-to-device transfer through a QR code.
9. **Hindi UI** (the string table is ready), plus RTL readiness.
10. **Timers and Pomodoro** for timed habits.
11. **Optional SQLite-on-OPFS store**, lazy-loaded, for power users who want SQL queries.
12. **Year in review** share card.

---

## 20. Open decisions (defaults chosen; change them here if you disagree)

| Decision | Default chosen |
|---|---|
| UI library | Preact + signals (alternative: Svelte 5) |
| Storage | IndexedDB now, SQLite/OPFS later only if needed (see §4) |
| Week start | Monday (configurable) |
| Hosting | GitHub Pages from this repo (custom domain optional) |
| Delete behaviour | Hard delete with Undo; archive is the gentle option |
| Ticking future days | Off by default (configurable) |
| App name | "Habit Tracker" (working title) |
