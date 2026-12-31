# Architecture

How the app is built. Decisions and their reasons are in [adr/](adr/); behaviour is
in [PRODUCT.md](PRODUCT.md).

---

## 1. Overview

```
            GitHub Pages (static files, HTTPS)
                         │  first load / updates only
                         ▼
┌──────────────────────── Browser (Chrome, Edge, Firefox, Safari) ─────────────┐
│                                                                              │
│  Page (Preact + signals)              Service worker (sw.ts)                 │
│  ├─ views/  Today, Grid, Stats*,      ├─ precache: app works offline         │
│  │          Compare*, Notes, Settings ├─ notificationclick: Done / Snooze    │
│  ├─ state/  signals (in memory)       │  (writes the tick to IndexedDB)      │
│  ├─ domain/ pure logic + tests ◄──────┤                                      │
│  └─ db/     Store → IndexedDB ◄───────┘                                      │
│                    ▲                                                         │
│                    └── BroadcastChannel keeps tabs and the SW in sync        │
└──────────────────────────────────────────────────────────────────────────────┘
      (* lazy-loaded)         no other network traffic (CSP, ADR-004)
```

---

## 2. Stack

| Concern | Choice | ADR |
|---|---|---|
| Language | TypeScript, strict | 001 |
| UI | Preact + @preact/signals | 001 |
| Build | Vite, `base: '/habbit-tracking/'` | 001, 003 |
| Styling | Plain CSS with custom properties; colours from `domain/colors.ts` | 010, 012 |
| Storage | IndexedDB via `idb`, behind a `Store` interface | 002 |
| Charts, drag and drop, sheets | Hand-written | 010 |
| Routing | Hash router | 003 |
| PWA | Own `src/sw.ts`, built by a small Vite plugin in `vite.config.ts` | 003 |
| Lint and format | Biome | 001 |
| Tests | Vitest (domain), Playwright (Chromium, Firefox, WebKit; phone, tablet, desktop) | 001, 007 |
| Size guard | `size-limit` | 010 |
| Hosting | GitHub Pages via Actions from `master` | 003 |

Node: the current LTS, pinned in `.nvmrc` from 0.1.0. All dependencies are
the latest stable versions, pinned exactly, with `package-lock.json` committed.

---

## 3. Data model (ADR-005)

```ts
type ISODate = string;   // "2026-12-07" (local calendar date)
type HHMM = string;      // "06:30" (local time)
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;   // 0 = Monday

interface Page {
  id: string;
  name: string;
  emoji: string;
  color: string;
  order: number;
  archivedAt: ISODate | null;
  muted?: true;                    // its habits do not remind
  createdAt: string; updatedAt: string;
}

interface Section {                // every page has at least one ("General")
  id: string;
  pageId: string;
  name: string;
  emoji: string;
  order: number;                   // position inside the page, 0..n-1
  collapsed: boolean;
  defaults: { days?: Weekday[]; time?: HabitTime };   // for new habits added here
  createdAt: string; updatedAt: string;
}

interface Habit {
  id: string;
  pageId: string;                  // page → section → habit
  sectionId: string;               // always a section of `pageId`
  name: string;                    // any Unicode
  emoji: string;
  color: string;
  order: number;                   // position inside the section, 0..n-1
  plan: PlanVersion[];             // sorted by `from`
  reminder: Reminder;
  startDate: ISODate;
  archivedAt: ISODate | null;
  archivedWithPage?: true;         // archived by archiving its page; restored with it
  createdAt: string; updatedAt: string;
}

interface PlanVersion {
  from: ISODate;                   // in force from this date until the next version
  days: Weekday[];                 // planned weekdays
  time: HabitTime;
  doses: number;                   // ticks per day, default 1
  doseTimes?: HHMM[];              // optional, one per dose
  goal: { period: 'day' | 'week' | 'month'; target: number };
  points: number;                  // weight in the score, default 1
}

type HabitTime =
  | { kind: 'anytime' }
  | { kind: 'part'; partId: string }
  | { kind: 'at'; time: HHMM }
  | { kind: 'window'; start: HHMM; end: HHMM };   // may cross midnight

interface Reminder { enabled: boolean; at: 'start' | 'custom'; customTime?: HHMM; nagAtEnd: boolean }

interface Entry {                   // stored only when not empty
  habitId: string;
  date: ISODate;
  count: number;                    // doses taken (0..doses, may exceed as a bonus)
  skipped: boolean;                 // a rest day: neutral for streaks and plan
  doneAt: (string | null)[];        // ISO time per dose; null when ticked later
  updatedAt: string;
}

interface Note { id: string; scope: 'day' | 'week' | 'month'; key: string; text: string; createdAt: string; updatedAt: string }
interface Todo { id: string; date: ISODate; text: string; done: boolean; order: number; createdAt: string; updatedAt: string }
interface DayPart { id: string; name: string; emoji: string; start: HHMM; end: HHMM }
```

**IndexedDB stores:** `pages`, `sections` (index `pageId`), `habits` (indexes `pageId`
and `sectionId`), `entries` (key
`[habitId, date]`, indexes `date` and `habitId`), `notes` (index `[scope, key]`), `todos` (from schema 2),
`kv` (keys like `settings.theme` and `meta.lastBackupAt`: one record per field, so a change
is committed at once, without reading first, and survives closing the app that instant).

**Loading:** everything is loaded into signals at start (a few thousand records,
well under 200 ms). A user action updates memory first, then writes one IndexedDB
transaction. `BroadcastChannel('habit-tracker')` tells other tabs and the service worker
to reload. A tick is written and committed the same moment, so it is there even if the app closes at once.
Its transaction also reads what was there: if that was not the entry the tick was counted on from,
a second transaction joins the two, so two tabs, or a tab and a notification, that tick at the same
moment add up (`Over` in `db/store.ts`).

**Migrations:** `meta.schemaVersion` and ordered migration functions. Import reads
files of any older version: what a version did not have yet gets its default. Version 3 (0.11.0)
turns the accent that was chosen before into the colour of both themes.

**Settings** are described once, as data, in `domain/settings.ts`: the Settings screen
draws itself from that list, and import accepts only the values in it. A setting missing in
the database has its default, so adding one needs no migration.

**Import** (`domain/import.ts`) trusts nothing in a file. Every record is rebuilt field by
field: text is shortened, numbers and dates are checked, unknown fields are left behind, and
a record whose page, section or habit is missing is left out and counted in the preview.
**Merge** compares `updatedAt` per record and the newer one wins, on ties what is here. Replace is a
`clear` followed by puts in one transaction, and `inverse()` makes both undoable.

**Appearance** settings become attributes on `<html>`, and the colours become custom properties
there (`app/theme.ts`). `domain/colors.ts` works all of them out from the two that are chosen for a
theme; unit tests check that text is readable (4.5 to 1) on any of them (ADR-012).

---

## 4. Domain rules (`src/domain/`, all unit-tested)

- **Plan on a date:** the habit's `PlanVersion` with the latest `from ≤ date`.
- **Planned on a date:** `startDate ≤ date`, not archived on or before the date, and
  the date's weekday is in the plan's `days`.
- **Belonging:** a habit's page and section are its current `pageId` and `sectionId`.
  Roll-ups (habit → section → page → whole day) use the current structure for all
  dates, so moving a habit moves its history with it.
- **Day value of a habit:** `min(count, doses) ÷ doses` (0, a part, or 1). Skipped =
  neutral (left out of planned and done).
- **Scores:** planned points = Σ `points` of planned habits; done points = Σ `points ×
  day value`. **Day %** = done ÷ planned, rounded, but 100% only
  when everything is done; "—" when nothing is planned. The **whole day**
  uses every page; a page score uses only that page; a section
  score uses only its habits.
- **Bonus:** ticks on non-planned days are counted as bonus and shown, but never
  change the %.
- **Weeks** are keyed by their ISO week. When they start on Sunday or Saturday, the same key
  covers the seven days from that day on, so notes and links stay valid.
- **The day** can end up to 5 hours after midnight. Until then "today" is the day before, and
  its clock runs on past 24:00.
- **Goals:** `day` goal → met on a planned day when its value is 1. `week` goal N →
  met when done days ≥ N in the week. `month` goal N → done days ≥ N. In grids, the
  Goal column shows the target for the visible period (planned days for day goals,
  `round(N × days ÷ 7)` for week goals in a month), at least 1 and never more than the days
  it can be done on. With a day goal, only planned days count as done there.
- **Needed on a date** (week and month goals): the goal is not met yet, and the days left in
  the period, this one included, are no more than what is still to do. A day is judged **as it
  was that day**: by the plan in force then, and without looking at later skips or edits, so
  nothing done later in the week changes an earlier percentage. A day that is neither fully
  done nor needed is neutral in the scores, so a "4 a week" habit is not a miss on Monday, and
  its misses in a week add up to exactly what was lacking.
- **Timing** of the next dose today: `later`, `due` or `overdue` (`times.ts`). A range past
  midnight belongs to the day it starts on, and is still `due` after midnight until it ends.
  Past days are never overdue, and neither is a day the week or month goal can do without.
  Doses with their own times come in the order of that day: 00:30 is the last one of a day that
  ends at 3:00 (`doseTimesOf`).
- **On time:** a dose is on time if its `doneAt` is inside the habit's time (part,
  window, or `at` ± grace) by the clock, whatever hour the day ended at then. Anytime habits,
  `doneAt = null` and days on which the habit was not tracked are left out.
- **Streaks:** day goals: consecutive planned days with value 1, passing over
  non-planned and skipped days; today counts only once done, and a past day not done ends
  the streak also when it is looked back at. Week and month goals: consecutive periods with
  the goal met. Best streak and history from the same walk.

**Speed.** Ticks are kept per habit (`ticksBy`), and `src/state/scores.ts` remembers each
habit's daily shares and streaks until that habit or its ticks change. So a tick recalculates
one habit, not all of them: with 60 habits and three years of ticks it takes well under 0.2 s
on a CPU slowed down 4 times.

### Plan line (PRODUCT §13.2)

For each date `d` in the chart range, with the filter applied (`domain/analysis.ts`):

```
plan(d)   = planned points on d (+ week/month goals: target × points ÷ tracked days in period)
actual(d) = done points on d; none for days to come
cumulativePlan(d)   = Σ plan up to d
cumulativeActual(d) = Σ actual up to d
projection(end)     = cumulativeActual(today) ÷ cumulativePlan(today) × cumulativePlan(end)
```

The %-view plan line is 100% wherever something is planned.

### Ranges and compare (PRODUCT §13.1, §13.5)

A range is a short text (`domain/ranges.ts`): counted from today (`week`, `week-1`, `30d`,
`year-1`) or fixed (`2026-W50`, `2026-12`, `2026`, `2026-12-01..2026-12-05`). It is what the
address and kept comparisons store, so "this week" follows the calendar. A range is at most
20 years long and ends before 2200; anything else falls back to the usual one.

For sides A and B with the same filter: `change = rate(A) − rate(B)` in percentage points and
`change ÷ rate(B)` in percent ("new" when `rate(B) = 0`), from the rounded numbers on screen, so
what is shown adds up. Only days that have been count. Each side uses the plan versions in
force on its own dates.

---

## 5. Routing and code splitting

Hash routes: `#/today`, `#/day/:date`, `#/page/:pageId/day/:date`, `#/week/:week`,
`#/month/:month`, `#/stats?range=…&show=p.ID,s.ID`, `#/stats/habit/:id`,
`#/compare/:a/:b?show=…&same=1`, `#/notes`,
`#/print/month/:month?page=ID&blank=1`, `#/print/week/:week`, `#/share/summary/:range`,
`#/share/compare/:a/:b`, `#/share/streak/:id`,
`#/settings`, `#/notifications`, `#/report/morning`, `#/report/eod`, `#/templates`.
Screens other than Today, Menu and Templates, and all bottom sheets, are lazy chunks
(`ui/lazy.tsx`). The service worker precaches them, so they open offline; the sheets are
fetched right after start. Which sheet is open is state (`state/sheet.ts`), not a route;
changing route closes it.

---

### Print and pictures (PRODUCT §18)

`views/reports/Print.tsx` lays the sheets out in millimetres; on screen they are zoomed to fit, and
`@media print` hides everything else. An `@page` rule turns the paper. `fitPaper` in
`domain/paper.ts` works out how high the rows are, so that a list of ordinary length stays on one
sheet. `state/cards.ts` gathers
the words and numbers of a picture from the same functions as Stats, `ui/drawCard.ts` only
paints them on a canvas. Tests read the size and number of pages from a real PDF, and check
that no text leaves the picture.

## 6. Service worker

- Precaches every built file. The Vite plugin in `vite.config.ts` builds `src/sw.ts`
  to `dist/sw.js` and writes in the file list and a cache version (package version +
  content hash), so each deploy gets a new cache and old ones are deleted.
- Navigations get the cached app shell; other same-origin GETs are cache-first.
  Nothing outside the origin is fetched or cached.
- "A new version is ready" toast with **Reload** on update (never reloads by surprise).
- `notificationclick`: **Done** writes the dose to IndexedDB, **Snooze** keeps the reminder for
  later in `meta.snoozed`, both through `state/answer.ts`, which the app uses for its own Done
  button. Answers are taken one after the other, so none overwrites another. Open tabs
  hear of it on the `BroadcastChannel`. A plain click focuses the app and opens the right route.
- It is built as one self-contained file: nothing it needs can be missing.
- No `push` handler: there is no server (ADR-006).

## 7. Notifications delivery (ADR-006)

**Browser notifications only.** `domain/schedule.ts` turns the settings and plans into the
notifications of a day (kind, minute, habit, dose); `domain/digest.ts` writes the text of the
brief and the report. While the app is open (a tab or the installed app's window, even
minimised), `state/reminders.ts` looks at the clock every minute and shows what came due since
the last look through `registration.showNotification`.

- **Each reminder comes once, however many tabs are open**: every tab looks at the clock, one
  after the other through the Web Lock `habit-tracker-reminders`, and the first one writes down
  that it did. No tab keeps the lock, because one in the background may be frozen. The tab on
  screen goes first.
- **Nothing twice, nothing lost**: the minute of the last look is in `localStorage`, because it
  has to be written as the app closes. What is more than 10 minutes late was missed while closed
  or asleep; it goes to `meta.missed`, the card in Today, instead of being shown one by one.
  Lateness is real time, so the hour that daylight saving skips is not late, and the hour that
  comes twice reminds once.
- **One call at a time**: Chromium loses track of a notification that is shown while the list of
  them is read, so both go through the Web Lock `habit-tracker-notifications`.
- Without permission a reminder is a toast if someone is looking, or else a line of that card.

No server, no push, no calendar files.

Tip for all-day reminders on Windows: set the installed app to start when you sign
in (Chrome and Edge both offer this), so its window is always open.

## 8. Security and privacy (ADR-004)

- CSP `<meta>`: `default-src 'self'; connect-src 'self'; img-src 'self' data: blob:;
  style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'; base-uri 'self'`.
- No `innerHTML` with user text; templates and imports are parsed as data and
  validated against a schema, with size limits.
- GitHub Actions pinned by commit SHA; Dependabot keeps them current.

## 9. Project structure

```
habbit-tracking/
├─ index.html                 # CSP, theme-color, manifest link
├─ public/                    # icons, manifest, screenshots for installing, link preview, the film
├─ film/                      # how the film is made (ADR-014)
├─ examples/                  # two years of example data, to import
├─ design/                    # a picture of every screen: phone, tablet, desktop; light, dark
├─ src/
│  ├─ main.tsx  sw.ts         # the app; its service worker
│  ├─ app/                    # shell: router, navigation, theme, shortcuts, install, backup files
│  ├─ domain/                 # pure logic + *.test.ts; every number and colour comes from here
│  │  ├─ dates times ranges   #   days, weeks, months; HH:MM and parts; "week-1" as dates
│  │  ├─ plan goals streaks   #   plan versions, day value; targets; current, best, history
│  │  ├─ stats analysis cells #   scores; plan line, change, weekdays; what a grid cell shows
│  │  ├─ colors palettes      #   the palette of a theme from two colours; the ready ones
│  │  ├─ schedule digest      #   notifications: when, and what text
│  │  ├─ ordering notes paper #   moving habits and sections; finding notes; printed squares
│  │  ├─ backup import        #   the file format; reading, checking and merging files
│  │  └─ settings templates   #   every setting as data; ready-made pages
│  ├─ db/                     # Store: IndexedDB and its migrations
│  ├─ state/                  # signals in memory; actions.ts: what a tap does; scores, reminders
│  ├─ ui/                     # pieces used by several screens
│  │  ├─ charts/              #   LineChart, Columns, Bars, Heatmap, ChartCard with its table
│  │  ├─ drag/                #   hold, drag, drop
│  │  └─ forms/               #   form fields
│  ├─ views/                  # screens, one folder for each entry of the navigation
│  │  ├─ today/ grid/ stats/ notes/ menu/
│  │  ├─ reports/             #   Print, Share, Report
│  │  └─ sheets/              #   everything that opens from the bottom
│  └─ styles/                 # one file for each kind of piece, tokens.css and the font
├─ scripts/                   # pictures, icons, Lighthouse, checks
├─ tests/e2e/                 # Playwright, one file for each area
└─ docs/
```

`domain` imports nothing from the other folders, `db` only `domain`, and only `app` imports
`views`. Unit tests stand beside the code they test.

### Hold, drag, drop (`ui/sortable.ts`)

One hook serves every list. Elements carry `data-sort-*` attributes, and the hook reads
positions from the page while dragging, so lists hold no drag state. It reports a drop as
"into this section, before this habit". `domain/ordering.ts` turns that into the changed
records, and one commit saves them.

## 10. Design system

The look is called **Focus** (ADR-012): the day is a surface that fills up, one number is large, and
one thing comes next. Every screen of it is in [design/](../design/).

- **Two colours are chosen for each theme**, the one that fills and the background. `palette()` in
  `domain/colors.ts` works out the others (text, lines, soft surfaces, the five steps of the year)
  and `app/theme.ts` sets them on `<html>`. Styles only use `var(--…)`; no other file has a colour.
- **Filled surfaces** are two layers (`ui/Fill.tsx`): the content once in normal text and once, on
  top and hidden from screen readers, in the text colour that is readable on the fill, cut off at
  the height that is done. So a word is readable even where the edge runs through it. Nothing in the
  first layer may have a `z-index`: it would lie on the full part in the wrong colour.
- **Water** (`styles/water.css`): the edge is a mask with a wave on it. The wave is drawn once and the
  layer slides, while what stands on it slides back as far, so only `transform` is animated and the
  graphics chip does it alone. The columns of a chart are SVG, whose waves are drawn again for each
  step, so they take few steps. **Moving water** off sets `data-water` on the page, as other looks do.
- `styles/tokens.css`: sizes, radii, spacing in steps of 4 px and motion.
- **One font**, Bricolage Grotesque (variable, Latin, served by the app itself, OFL). Other scripts
  and emoji come from the system.
- Buttons and chips are pills; the main button is the colour of text, not the accent. There are
  no shadows and no cards: space and thin lines divide a page.
- The habits' own 10 colours show only with **A colour for each habit** on.
- State is never colour alone: a tick has its mark, "now" and "late" are words, skipped is hatched.
- Light unless Dark or System (the one of the device) is chosen; `color-scheme` and `theme-color` follow.
- Touch targets ≥ 44 px (seven days across are as wide as the screen allows).
- One column on a phone, two from 700 px on, and the panel at the left from 960 px on.

## 11. Quality gates (CI from 0.1.0)

- `biome check` (a warning fails it), `tsc --noEmit`, `vitest run`, `playwright test`, `vite build`,
  `size-limit`.
- Budget (ADR-010): initial JS ≤ 40 KB gz, initial CSS ≤ 8 KB gz, later CSS ≤ 7.5 KB gz, each lazy
  route ≤ 25 KB gz, font ≤ 90 KB, service worker ≤ 15 KB gz.
- Domain coverage ≥ 90%, measured by `npm run check`. Specific cases: DST changes, ISO week 53, ranges across
  midnight, plan versions changing mid-period, doses, skipped and non-planned days in
  streaks, comparisons of unequal length, A = 0.
- E2E must-pass flows: template → page → tick → reload; start a new section at a
  habit; drag a habit into another section and see Stats follow it; delete a section
  and find its habits in the one above; move a habit to another page; change weekdays from today and check last
  week's % is unchanged; export → erase → import → identical; compare matches
  hand-computed numbers; plan line toggle; a notification's Done ticks the habit; the
  app works with other origins blocked.
- Lighthouse: Performance ≥ 95, Accessibility ≥ 95, Best Practices = 100, on a phone and a
  desktop (`scripts/lighthouse.mjs`, a job of its own in CI).
- `tests/e2e/browsers.spec.ts` runs in Firefox, and in WebKit as a Mac, an iPhone and an iPad: a tick
  that lasts, every screen, holding a habit, colours of light and dark.
- axe finds nothing on any screen or sheet, light, dark and in own colours; everything to press is
  ≥ 44 px on touch, except the width of days that stand seven or more across (`tests/e2e/a11y.spec.ts`).
