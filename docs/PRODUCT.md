# Product spec

What the app does and how each screen behaves. **Why** it is built this way is in
[ARCHITECTURE.md](ARCHITECTURE.md) and [adr/](adr/); **when** each part is built
is in [ROADMAP.md](ROADMAP.md).

Made for phones first, and as good on a tablet and a computer: Chrome, Edge, Firefox and Safari,
on Android, iPhone, iPad, Windows and Mac, in a tab or installed as an app (ADR-007). A picture of
every screen, for each size in light and dark, is in [design/](../design/).

---

## 1. Lessons from the reference screenshots

**Keep:**
- A month grid with a sticky habit-name column and horizontally scrolling day columns.
- Today's date in a filled circle.
- A different colour for each habit's ticks (a switch in Settings; off at first).
- **Goal** and **Achieved** columns; Achieved turns green when the goal is met.
- Notes with a timestamp; a sheet to write a note.
- From the paper journal: a **line chart of the daily score** under the month.

**Fix or avoid:**
- No "Upgrade to Premium", no promotion of any kind.
- No inline icons squeezing the habit name to "W.". Actions live in a long-press sheet.
- No fake divider habits ("........."). There are real **sections** and **pages**.
- No 20-habit wall: habits are split into **pages** (Daily, Gym, Medicine …).
- Long names are clamped to 2 lines with a consistent row height.
- No habit times in the reference app. Here every habit can have a time, a weekday
  schedule, and reminders.

---

## 2. Structure: page → section → habit

```
📄 Page  Daily                          ← all the habits of one area
 ├─ ☀ Section  Morning 05:00–09:00      ← divides the page for display and tracking
 │   ├─ ⏰ Habit  Wake 06:00             Mon–Sun
 │   └─ 🏋 Habit  Gym 06:30–07:30        Mon Wed Fri
 ├─ 🏢 Section  Before office
 │   └─ …
 └─ 🌙 Section  Night
     └─ 😴 Habit  Sleep 23:00
```

- A **page** holds all the habits of one area. Examples: *Daily* (the main things
  you do every day), *Gym* (exercises, protein, stretching), *Medicine* (each
  medicine with its doses), *Study* (DSA, reading, certification).
- A **section** divides a page into groups, so it is easy to see and track:
  Morning / Evening / Night, Before office / After office / Before sleep, Warm-up /
  Workout / Cool-down.
- **Every habit belongs to one page and one section in it: page → section → habit.**
  Moving a habit to another section or page changes where it belongs, and Stats
  follow it.
- A new page starts with one section, **General**. Its header stays hidden while it
  is the page's only section, so a small page looks like a plain list.
- Each page has a name, an emoji, a colour and an order.
- **A habit is a habit.** Every habit on every page counts in the day score, Medicine
  included: the point is to do each one that day and not forget it.
- Pages can be created empty, or from a **page template** (Gym, Medicine, Study,
  Morning routine …).
- The **whole day** is every habit on every page that is scheduled that day.

---

## 3. Navigation

Phone and tablet: a bar at the bottom with **Today · Week · Stats · Notes · Menu**; the month is one
tap from the week. From 960 px on: a panel at the left with the same and **Month**. The panel fills
up with the day, so the score is in view on every screen.

Another screen opens at its top; Back returns to where one was. Messages show above the tab bar,
and at the top of a sheet while one is open.

---

## 4. First launch: no default habits

```
┌──────────────────────────────────┐
│   25%      1 of 4 done           │
│   [☕] [🚶] [📖] [😴]   try it     │
│        Let's build your day      │
│   [ + Add my first habit ]       │
│   [ I have a backup file ]       │
│   Keep it one tap away           │
│   [ ↓ Install the app ]          │
│   ▶ See it in one minute         │
│   or start from a template:      │
│   📄 Daily essentials (6)     ›   │
│   🏋 Gym (5)                  ›   │
│   💊 Medicine (empty, add yours) ›│
│   📚 Study & DSA (5)          ›   │
│   ☀ Morning routine (6)      ›   │
└──────────────────────────────────┘
```

- **An example day** on top ticks itself, one habit every second and a half, and fills up; then it
  begins again. The first touch stops it, and from then on it is there to try. It is nobody's data:
  nothing of it is kept or counted. With "reduce motion" on the device it stands still until touched.
- **The film** shows every screen in one minute, with captions and controls, and starts only when
  asked. It is not kept for offline use: without internet it is left out.
- **Keep it one tap away** has the **Install the app** button (§19), says what installing brings, and
  that everything stays on the device.
- Whoever has archived every page sees neither the film nor the part about installing again.
- Choosing a template shows its sections and habits with their times and weekdays,
  each with a checkbox. Keep only what you want, then tap **Add**. It becomes a new
  page.
- **Add my first habit** creates a page called "Daily" (renamable) to hold it.
- Templates can be applied later from Menu → Templates, and you can **save any page
  as a template** and share the file.

---

## 5. Today (the day page)

```
┌──────────────────────────────────┐
│ Mon 7 December 📅      ‹  ›  (+) │  ← tap date: calendar; swipe ←/→: change day;
│                                  │     (+) adds a habit, section or page
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  ← the colour rises as the day is done
│ ░64%░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  ← the whole day, every page
│ ░14 of 22 done░░░░░░░░░░░░░░░░☾░ │  ← ☾ dark, ☀ light
├──────────────────────────────────┤
│ Now · 2 waiting                  │
│ 🏋 Gym + cardio                  │  ← what comes next, one thing at a time
│    06:30–07:30, now              │
│ [             Done             ] │
├──────────────────────────────────┤
│ (📄 Daily 9/12) (🏋 Gym 2/5) (💊 Meds 3/5) (All) │ ← page chips
│ ☀ Morning                  4/6 ⌄ │  ← section: own time, own progress, collapsible
│ ⏰ Wake                 06:00 (✓) │
│    🔥4                           │
│ 💊 Vitamin D      08:00, late ( ) │
│ 🌙 Night                   0/3 ⌄ │
│ 😴 Sleep                23:00 ( ) │
├──────────────────────────────────┤
│ Not today (2) ⌄                  │  ← habits not scheduled on this weekday
├──────────────────────────────────┤
│           + New habit            │  ← adds to this page
├──────────────────────────────────┤
│ Notes for today          + Note  │
└──────────────────────────────────┘
```

- **The top of the day fills up** with your colour, from the bottom, as far as the day is done.
  Text keeps its contrast on both parts. Its edge is water: waves that move slowly, there and
  wherever something fills up (the week, the month, the bars and columns of Stats, the reports).
  **Moving water** in Settings turns them into a straight line.
- **Next** shows one habit at a time, from any page: what is due now, then what is late, then what
  comes next. **Done** ticks it and the next one takes its place; a double tap ticks only
  one. A tap on the habit goes to its row. When every habit is done it says so, and how many to-dos
  are left.
- **Today opens on the first page** (normally *Daily*). To change which page opens,
  drag another page to the top in Menu → Pages.
- **Page chips** switch the list. **All** shows every page as a collapsible group in
  page order. On a past day it also has the pages archived since, even when no page is in use
  any more.
- Tap a row or its checkbox to tick or untick. For a habit with several doses
  (Metformin 2×), each tap adds a dose (`1/2`, then ✓). One tap more, or its menu, clears the
  day, with Undo.
- Ticking today records the time (used for "on time" in Stats).
- Swipe left or right anywhere but on the chips or a text field to change the day. On other days a
  **Back to today** button shows in the header.
- On a wide screen, sections stand in two columns and to-dos beside notes. A section with nothing
  to do that day takes no room.
- **While the app was closed** lists the reminders that came in the meantime and are still to
  do, each with **Done**. It is gone once they are done, or with **Hide**.
- Habits not scheduled on this weekday are hidden under **Not today**, where they
  can still be ticked as an extra (counted as a bonus, never as a miss).

---

### 5.1 One-day to-dos

Below the habits, **To-dos** holds extra tasks for that day only ("pay the bill").

- Type and press Enter to add; tap to tick; `⋯` to edit, move to another day or delete.
- They are not habits: no streak, no points, never part of a percentage. The summary only
  says how many are left.
- Open ones from earlier days are offered once in Today: **Move to today** or **Leave**.

---

## 6. Weekday schedule (which days a habit is planned)

Every habit has its 7 weekdays, set in the habit sheet:

```
Repeat on   [M] [T] [W] [T] [F] [S] [S]
Presets     Every day · Weekdays · Weekends · Mon-Wed-Fri · Custom
```

- **Planned** days count towards the plan, the goal and the streak. **Other** days
  show as faded cells and are never counted as misses.
- A section can have default weekdays (for example *At office*: Mon–Fri). New habits
  added under it start with them.
- A **week goal** ("4 times a week, any days") is different from fixed weekdays. For
  it, choose every day plus a week goal of 4; the plan line then uses 4 per week. Its days
  only count as missed once every day left in the week is needed.
- **Changing the weekdays applies from today by default** ("From today" / "Also change
  the past"), so past percentages and streaks stay as they were (plan versions,
  ADR-005). The same applies to the goal, time, doses and points.

---

## 7. Sections

- Add a section with `+` → **Section** (added at the end of the page), from a section
  header's sheet → **Add section below**, or from a habit's sheet → **Start a new
  section here** (that habit and the ones below it in its section move into the new
  one, so a page can be divided at any point).
- A section header shows its name, emoji, optional time and progress (`4/6`). Tap to
  collapse or expand it.
- Each section can set **defaults for new habits** added to it: weekdays (*At office*:
  Mon–Fri) and time (*Morning*: 05:00–09:00).
- Drag a habit inside its section or into another section; it then belongs to that
  section. Drag a section header to move the whole section, habits included.
- **Deleting a section** moves its habits into the section above (or below, for the
  first one); or choose **Delete section and its habits** (confirmation, then Undo).
  A page always keeps at least one section.
- Stats roll every page up section by section, and can filter by section.

---

## 8. Long-press action sheet and drag and drop

- Hold a row for 450 ms; the phone vibrates and the row lifts.
  - **Release without moving** → the sheet: `Edit · Change days · Move to another section
    or page · Start a new section here · Move up · Move down · Duplicate · Archive ·
    Delete…`, plus the habit's days, streak and this month's %. A section header's sheet has
    `Add a habit here · Edit name, emoji, days and time · Add a section below · Move up · Move
    down · Delete section…`. A page chip's sheet edits, moves, archives or deletes the page.
  - **Move more than 8 px while holding** → drag mode. Auto-scroll near the edges; a line
    shows where the row will land, and the list itself does not jump. `Esc` cancels.
- On Windows: right-click or the `⋯` button opens the sheet; drag the `⋮⋮` handle.
  `Alt+↑ / Alt+↓` reorder from the keyboard.
- Drag works at any time in Today and in the grids: habits within and across sections,
  and sections with their habits. Pages are reordered in Menu → Pages.
- **Delete** asks for confirmation ("Delete 'Gym' and its 143 ticks?") and then offers
  **Undo** for 5 seconds. **Archive** hides the habit from today on and keeps its
  history; restore it from Menu → Pages and archive.

---

## 9. Grids: Week and Month

- At the top the score, the change to the period before, and **one bar for each day**, filled as far
  as the day was done (a calendar of them for a month). A tap opens the day.
- The habit-name column is sticky; day columns scroll. The grid opens with today in
  view. Page chips filter it (the current page, or All). Section headers show as
  full-width rows with their own Goal and Done.
- Today's date is in a filled circle.
- Cells: done = filled with ✓, in your colour or that of the habit (Settings); part done (doses) = half filled;
  skipped = hatched; not planned that weekday = faded; future = disabled.
- Tap a cell to tick or untick. Hold it (or right-click) to skip the day, add a note, open
  the day or edit the habit. With a keyboard, the arrow keys walk the cells.
- A **skipped** day is neutral: left out of the score and of streaks. It can also be set from
  the habit's menu in Today.
- On a phone the totals sit under the name and in the section's header, so the name keeps its
  room.
- End columns on a wide screen: **Goal**, **Done** (green when met), **🔥 Streak**.
- Under the grid: a chart of plan and done (§13.2) and the period's notes.

---

## 10. Calendar jump

Tap the date title → a bottom sheet: a month calendar (a ring around each day shows its
score, a dot a note), week numbers, month and year pickers, and **Today / This week / This
month**. Tap a day, a week number or **Open December 2026**. Routes are `#/day/2026-12-07`,
`#/week/2026-W50` and `#/month/2026-12`, so the back button works.

---

## 11. Habit sheet (add and edit)

Name · Emoji · Colour · Page · Section · **Repeat on (weekdays)** · **Time** ·
**Doses per day** (with optional dose times) · Goal (day / week / month + target) ·
Reminder · Points (under *More*) · Start date.

**Time options:**

| Option | Example | Shown as | Meaning |
|---|---|---|---|
| Anytime | Black coffee | nothing | Never "due now" or overdue |
| Part of day | Fruits → Morning | `☀ Morning` | Due during that part (parts are yours: Menu → Parts of the day) |
| At a time | Wake → 06:00 | `06:00` | On time within ± the grace period (30 min) |
| Range | Gym → 18:00–20:00 | `18:00–20:00` | Due inside the range; may cross midnight |

**Reminder** (off by default): at the habit's own time (each dose at its time), or at another
time; a habit for any time of the day needs one. For a range or a part of the day it can come
again shortly before the end.

New habits start from the defaults in Settings and inherit the page's and section's
defaults.

---

## 12. Notes

- Any number of notes per **day**, **week** or **month**, each with a timestamp.
- Each view shows the notes for its own scope, with **+ Note**.
- The Notes tab lists all notes, newest first, with a scope filter and search.
- A note saves when its sheet closes and when the app goes to the background; there is no
  Save to forget. Emptying it deletes it, with Undo.
- Plain text; line breaks, emoji and Devanagari work normally.

---

## 13. Stats

Lazy-loaded. Every number comes from `src/domain/`.

### 13.1 Filters (on every Stats screen)

Range: this or last week, month or year · the last 7, 30, 90 or 365 days · any week or
month · any two dates; ‹ › goes one step of the same length. Scope: **Whole day** (all
pages that count) · one or more **pages** · one or more **sections**. One habit has a page of its own (§13.4).
The chosen filter is kept in the URL.

### 13.2 Plan vs actual line (toggle)

“Plan and done” has a **Plan** switch (on by default, remembered). The other charts over time
follow it; Compare sets two stretches of what was done against each other, without a plan:

- **Green plan line** = what the chart would look like if you had done everything
  as planned (all planned habits on their planned weekdays, all doses, week and
  month goals spread evenly).
- **Actual line** = what you did. The gap between them is shaded.
- A dotted **projection** continues the actual line to the end of the period at
  your current pace ("At this pace: 78% this month").
- Views: daily (planned points vs done points per day), **cumulative** (planned vs
  done running total, a burn-up chart), and % (100% plan vs actual %).

### 13.3 Whole-day analysis

- Tiles: today %, this week %, this month %, overall streak, perfect days, on-time %,
  each with its change vs the previous period (the streak has none).
- A **breakdown table**: Page → Section → Habit, each row with planned, done, %, Δ vs
  the previous period, and a habit's streak. Rows expand and collapse; sort by any column.
- Charts: daily score line (+ plan), weekly bars, monthly bars, year heatmap, page
  comparison bars, weekday pattern.

### 13.4 Per-habit page

Current and best streak, streak history, completion %, goal hit rate, on-time %,
heatmap calendar, weekday pattern, a line with its own plan line, and its list of
ticks (editable).

### 13.5 Compare

```
┌──────────────────────────────────────────────┐
│ ←  Compare                                 ☆ │  ← keep this comparison
│ (Weeks) (Months) (Years) (7 days) (30 days)… │
│ ‹  This week     7 – 13 Dec 2026  ›          │  ← each side editable
│ ‹  Last week  30 Nov – 6 Dec 2026 ›       ⇅  │
│ [Whole day ▾]   ( ) Same number of days      │
├──────────────────────────────────────────────┤
│                This week  Last week   Change │
│ Overall            80%       71%  ▲ 9 pp (+12.7%)
│ Points             112        98  ▲ 14 (+14.3%)
│ Perfect days    3 of 7    1 of 7  ▲ 2 (+200%)
│ On time            74%       60%  ▲ 14 pp (+23.3%)
├──────────────────────────────────────────────┤
│ › 📄 Daily         83%       75%  ▲ 8 pp     │  ← opens to sections and habits
│ › 💊 Medicine     100%       90%  ▲ 10 pp    │
├──────────────────────────────────────────────┤
│ [bars side by side]  [daily % lines of both] │
└──────────────────────────────────────────────┘
```

- **Presets:** this week vs last week (default), this month vs last month, this year
  vs last year, last 7 vs previous 7 days, last 30 vs previous 30, this month vs the
  same month last year.
- **Editable:** shift either side with ‹ ›, pick another week or month, or any custom
  range. ⇄ swaps. Saved in the URL (`#/compare/2026-W50/2026-W49`) and kept with ☆.
  "This week" stays this week when it is opened a month later.
- **Percentages:** the headline is completion % (done ÷ planned), so periods of
  different lengths compare fairly. The change is what the first side has more than the
  second, in **percentage points**, with the **relative change** in brackets ("new" when the
  second is 0). Points and perfect days are counts: while one side is still running,
  **Same number of days** compares only its days so far with as many of the other.
- ▲ green, ▼ red, = grey. Tap a habit to open its grid and fix a wrong tick; the
  comparison updates at once.

### 13.6 Every chart

Touch, hover or the arrow keys show the values of a day; **Table** shows the same numbers as
a table. What was done has your colour, the plan is a dashed line in the colour of text, and the other side of
a comparison is grey, so they differ in more than hue. Ranges of more
than 100 days are drawn week by week.

---

## 14. Streaks (per habit)

- Every habit shows its **current** and **best** streak (`🔥12`) in Today, the grids,
  the sheet and Stats.
- Day-goal habits: consecutive **planned** days done. Non-planned and skipped days
  are passed over. If today is not done yet, the streak counts from yesterday; it is
  marked "at risk" from the start of the habit's time (from 18:00 for a habit without one).
- Week- and month-goal habits count streaks in periods ("🔥 6 weeks").
- Streak history (every run with dates) in the habit's menu, milestones (3, 7, 21, 30, 66, 100, 365) with
  a small celebration, and an overall streak (days with score ≥ 80%, configurable).

---

## 15. Notifications

Everything is set up in Menu → **Notifications**, which also shows what comes next.

| Notification | When (default, editable) | Content (built on the device when it is shown) |
|---|---|---|
| **Morning brief** (off) | 06:00 | "Today: 18 habits on 3 pages, first: Wake 06:00. Yesterday: 15/21 (71%) ▲ 8 pp vs last Tuesday. 🔥 Gym 12" |
| **Habit or dose reminder** (per habit) | At its time, the start of its range or part, or a time of its own | "💊 Metformin: 1 of 2 · 08:00 · 🔥 12 days" with **Done** and **Snooze 15 min** |
| **Ends soon** (per habit) | 15 min before a range or part ends, if not done | "⏳ Gym: Until 20:00." |
| **End-of-day report** (off) | 22:00 | "Today: 15/21 (71%) ▼ 4 pp vs last Monday. Open: Water, Reading. 🔥 at risk: Gym (12)" |

- Switches per kind, **per page** (e.g. only Medicine reminds you), and per habit. Quiet hours
  drop everything, except what you snoozed yourself.
- Only what is still to do reminds: not a habit that is done, skipped, not planned, or whose
  week or month goal is reached. A notification goes away once its habit is ticked in the app.
  More than three habits at the same minute come as one.
- **Done** ticks the habit straight from the notification, also when the app was closed in the
  meantime. Tapping opens the right screen (the day, `#/report/morning`, `#/report/eod`).
- The brief and the report compare a day with the same weekday a week before, and can be opened
  from the Menu at any time.
- The icon of the installed app shows how many habits are left today.
- Permission is asked only when you switch a reminder on, or tap **Allow notifications**.
  Without it, reminders appear inside the app while it is on screen, and Today lists those
  that came while it was not.
- A habit without a time reminds at 09:00 until you choose another.
- These are **browser notifications**: they arrive while the app is open (a tab or
  the installed app, even minimised). When it is closed they do not fire, and Today
  shows what was missed the next time you open it, until it is done or you hide it. No server is involved
  ([ARCHITECTURE.md §7](ARCHITECTURE.md#7-notifications-delivery), ADR-006).
  Exact-time reminders with the app closed are future scope (ROADMAP).

---

## 16. Settings

| Group | Settings |
|---|---|
| Appearance | Theme (light at first; or dark, or the one of the device), roomy or compact rows, square (at first) or round tick boxes, a colour for each habit, show emoji, weekend tint, moving water (on at first) |
| Colours | **For light and for dark apart:** the colour that fills the day (8 ready ones, or any other) and the background (5 ready ones, or any other). See below |
| Calendar | Week starts on (Monday, Sunday, Saturday), the hour the day ends (midnight to 5:00, for late evenings), 12 h / 24 h, week numbers, allow ticking future days |
| Pages | Add, rename, reorder (the first page is the one Today opens on), archive |
| Day parts | Name, emoji, start and end of each part of the day |
| Defaults for new habits | Emoji, colour, weekdays, time, doses, goal, points, reminder |
| Notifications (a screen of its own, §15) | Morning brief, end-of-day report, per-page and per-habit reminders, "ends soon", snooze length, quiet hours, app badge, test notification |
| Backup | The backup reminder: after 7, 14 or 30 days, or never |
| Charts | Show the plan |
| Behaviour | Haptics, streak milestones, swipe to change day, keyboard shortcuts, confirm before delete, long-press duration, on-time grace, overall-streak threshold |
| Backup and data (a screen of its own) | Export everything, export settings, import, **automatic backup to a folder** (Android and Windows, from 0.1.0), storage status, erase all data. Reset settings is at the end of Settings; saving a page as a template is in the page's menu |
| About | Version, privacy statement ("Nothing leaves this device"), report an issue |

**Colours.** Each theme shows a small Today in its own colours, so dark can be set up while light is
on. A colour is seen at once while it is being picked, and saved when the picking is over. Whatever is
chosen, the app stays readable: text on your colour turns black or white, and a background that would
make text hard to read is moved to the nearest one that does not, and it says so. A colour close to
the background gets a hint that what is done will be hard to see. **Back to yellow on white** (or
black) undoes it for that theme.

---

## 17. Import, export and templates

- **One JSON file** holds settings, pages, habits (with sections and plan versions),
  entries and notes: `habits-backup-2026-12-07.json`. Shared through the Android share
  sheet or downloaded on Windows.
- **Import:** validate → preview ("3 pages, 24 habits, 4 sections, 340 ticks, 5 notes")
  → **Replace all** or **Merge** (by `id`, newer `updatedAt` wins) → one transaction.
  A backup is exported automatically before Replace, and both offer Undo. Problems are
  listed in plain words with how many records they touch; nothing is dropped silently. A
  value that does not fit is changed or left out, and counted too. A merge keeps the settings
  of this device and adds the parts of the day and templates it does not have; what was
  deleted here since the file was made comes back. A new phone can start from a backup file: the
  first screen offers it.
- Importing **settings only** never removes templates or parts of the day made here.
- **Settings only** and **Template** (a page with its sections and habits, no ticks)
  use the same format. Your templates are listed above the ready-made ones, can be saved as
  a file for someone else, and deleted. A template never depends on parts of the day that
  exist only on your device: it carries their hours.
- **Backup reminder:** where automatic backup is not possible or was turned down, Today
  reminds after 14 days without a backup (7, 14, 30 or never in Settings).
- **Automatic backup (ADR-011):** choose a folder once (on Windows, for example inside
  OneDrive). After every change the app writes
  `habits-auto-backup-YYYY-MM-DD-<id>.json` there by itself and keeps the last 30
  days. The id is per install, so a new install never overwrites older backups. If the
  browser needs permission again after a restart, Today shows **Resume**. Today suggests
  turning it on until it is on or "Not now" is tapped (asked again after 14 days).
- **Saving is automatic:** every tick and edit is stored on the device at once; there
  is no save button.
- **Emoji:** the emoji field takes any emoji from the phone or PC keyboard (Windows:
  Win + .). Typing a new one replaces the old one.

## 18. Print and share

### 18.1 Print a sheet

Menu → **Print a sheet**, the printer on the Grid, or a page's menu. The screen shows the sheet
as it will be printed; the browser's print dialog does the rest ("Save as PDF" included).

| Sheet | Paper | What is on it |
|---|---|---|
| **Month** of a page | A4 landscape | Sections and habits by day, Goal and Done, the score of each day with its line, notes |
| **Week** of a page | A4 portrait | The same with the time of each habit; notes of the week and its days |

- **With my ticks:** ✓ done, `1/2` some doses, – skipped, grey for days that are not planned.
- **Blank:** the same sheet to fill in by hand: empty squares, empty lines for more habits, an
  empty graph and lines for notes. It also works without any habit in the app.
- One page of the app, or all of them, each on its own sheet. Up to about 27 habits and
  sections share one sheet for a month, 50 for a week; a longer list goes on over the page,
  with the heading on every sheet.
- Any week or month, also to come.

### 18.2 Share a picture

A picture of 1080×1920 (a phone's screen, a WhatsApp status), drawn on the device:

| Picture | From | What is on it |
|---|---|---|
| **Summary** | Menu, Grid, Stats | Any range: score, done of planned, change, perfect days, on time, longest streak within those days, a square for each day, the best habits by score and how many more there are |
| **Compare** | Compare | Both sides, the change, and what changed most |
| **Streak** | A habit's page | The current run, the best one, the last five weeks |

- **Share** hands it to another app, **Save** keeps it as a PNG, **Copy** puts it on the
  clipboard; what the browser cannot do is not offered.
- Light or dark, and **Names of habits** can be left off: then no habit is named, only pages
  (and sections you filter by), or for a streak only the numbers. The app remembers this choice.

---

## 19. Install, shortcuts and accessibility

- **Install the app** is a button on the first page and in the Menu, there until the app is
  installed. One press opens the install window of the browser: the one it offered
  (`beforeinstallprompt`), or the one a page may open itself (`navigator.install()`, Chrome and Edge
  on a computer). Where neither exists, the same button shows two or three steps in the words of that
  browser. On an iPhone or iPad that is Share, then Add to Home Screen, best before the first habit,
  because Safari may clear a page that was not opened for 7 days, and the app on the Home Screen
  starts with data of its own.
- App-icon shortcuts: New habit,
  New note, Stats, Compare, Today, in this order because Android shows only the first
  few and the app opens on Today anyway. The app badge shows habits left today.
- Opening the app again brings its window back as it was, with whatever is being typed; a
  shortcut goes to its screen.
- On Windows, the Menu of the installed app shows how to make it **start when you sign in**,
  so browser reminders keep arriving all day.
- Cells are buttons with full labels ("Gym, Monday 7 December, done"); visible focus;
  44 px touch targets (days and weekdays share the width of a narrow screen, seven
  across); Windows high contrast shows every tick and choice; reduced motion respected; nothing relies on colour alone.
- Windows keyboard: `←/→` day, week or month, `t` today, `n` new habit, `s` new section,
  `p` next page, `1–9` tick, `c` compare, `/` search notes, `?` help (also in the Menu).
  They rest while you type or a sheet is open, go by the place of the key on a Hindi layout,
  and can be switched off in Settings → Behaviour.
- English first. All user text supports emoji and Devanagari (system fonts,
  `dir="auto"`, grapheme-safe lengths).
