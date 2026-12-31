# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). One section per
version, newest first (ADR-008): `0.y.0` is a roadmap milestone, `0.y.z` its
follow-ups; each is a git tag `v0.y.z`. Versions before 1.0.0 are development
builds.

## 0.12.1 - 2026-12-31

### Added

- **A preview for shared links**: WhatsApp, LinkedIn, X and others show a picture of the app, its
  name and one line about it.

## 0.12.0 - 2026-12-31

What fills up is water now, and a film shows the whole app in one minute.

### Added

- **Water**: everything that fills up has waves on top that move: the day, the panel, each day of the
  week and the month, the bars and columns in Stats, the reports. Pictures to share have them too,
  standing still.
- **A first page that comes alive** (#32): a small example day ticks itself and fills up. Touch it and
  it is yours to try. It says that everything stays on the device.
- **Install the app** is always a button, on the first page and in the Menu. Chrome and Edge open
  their install window at once; other browsers get the few steps to take, in their own words.
- **A film of one minute** through every screen, on the first page and in the README, in place of all
  pictures. It is made from the app itself: `npm run film`.
- **Two years of example data** to look around with: `examples/two-years.json`, opened under
  Menu → Backup and data → Import.
- **Moving water** in Settings → Appearance, on at first. Off gives the straight line back. A
  device that asks for less motion shows waves that stand still.

### Changed

- Tick boxes are square at first. Whoever has chosen round or square keeps it.
- The panel on wide screens: its words are black or white only, and change along the edge of the
  water. One dot, left of the words, marks where you are; it slides to the word you point at and back.

### Fixed

- After closing the install window once, the install button did nothing.
- Grey words showed on top of the filled part of the panel, hard to read on a day that was mostly
  done.

## 0.11.0 - 2026-12-30

A new look, called Focus: the day fills up with one colour as you do it.

### Added

- **Next**: the top of Today shows the one habit that is due now, late or next, from any page, with
  one **Done** button. It says so when the day is done.
- **Your own colours** in Settings: any colour instead of yellow, and any background, **for light and
  for dark apart**, each with a preview. Text stays readable whatever is chosen.
- **Firefox, Safari, iPhone and iPad** are supported besides Chrome and Edge. The Menu says how to
  put the app on the Home Screen of an iPhone.
- A layout for tablets and wide screens: two columns, and a panel that fills up with the day.
- The week and the month begin with a bar or square for each day, filled as far as it was done.
- `design/`: a picture of every screen on phone, tablet and desktop, in light and in dark. It
  replaces the PDFs in `lookbook/`.

### Changed

- Every screen, the pictures to share and the icon have the new look.
- An accent that was chosen before becomes the colour of both themes. The setting "Look" is gone.
- Ticks have one colour. **A colour for each habit** in Settings brings back the habits' own.
- "Overdue" reads "late". The **Now** chip became **Next**.

### Fixed

- A tick is stored the moment it is made, also when the app is closed the same instant. While the
  app was still starting it could get lost.
- Pushing a row of chips or a table past its start on a busy device no longer leaves the app.
- The menu of a to-do can be reached with a finger.
- Rows of the bar charts can be pressed anywhere, not only on the name.

## 0.10.0 - 2026-12-30

What a last look at every pull request, issue and review of 0.1.0 to 0.9.0 brought up, and a light start.

### Changed

- The app opens in the **light theme**, whatever the device uses. The moon at the top switches to
  dark, and Settings → Appearance → Theme → System follows the device as before. A theme that was
  chosen stays.

### Fixed

- A dose ticked in a notification and one ticked in the app, or in two tabs, at the same moment
  both count. Before, the later one replaced the other.
- A mistyped year in a date (0202 for 2026) is refused. Before, it could leave Today blank, or
  keep a habit out of a backup that is read back.
- A dose after midnight comes last when the day ends later than it, so each dose reminds at its
  own time, and "due" and "on time" are right.
- Erasing everything while an automatic backup is being written no longer empties that day's
  file.
- A habit edited while it was archived keeps those changes when it is restored.
- "Week by week" and "Month by month" show whole weeks and months, also the one in which the
  range ends, so a week has the same number everywhere.
- "On time" leaves out days on which a habit was not tracked, and stays as it was when the hour
  at which the day ends is changed.
- A page that comes back by merging, or from a damaged file, always has a section to add habits
  to.
- Another screen opens at its top instead of half-way down. Back returns to where one was.
- Reminders and other messages show in front of an open form or menu. Before, they were hidden
  behind it, and gone when it closed.
- Selecting text in a form and letting go outside it no longer closes the form and loses what
  was typed.
- Ticking many habits in a row shows one celebration at a time, not a pile of them over the
  list.
- The past days of archived pages can be opened when only one page, or none, is left in use.
- "Add another" starts again at the top of the form, with the name to type.
- With many pages, the chip of the one on screen is in view when coming back to Today.
- An open form closes for good when its habit is deleted in another tab.
- A swipe over the summary, notes and to-dos of Today changes the day too, not only one over the
  habits; and pushing the page chips past their end does not leave the app.
- "Done" for a habit with several doses says "1 of 2" in the end-of-day report and under "While
  the app was closed".
- On a narrow phone the week shows all seven days and whole names, sections show their totals,
  and a long link in an old to-do does not widen the screen.
- Templates no longer show "Every day ·" with nothing behind it.

## 0.9.0 - 2026-12-30

### Added

- **Keyboard shortcuts**: `←` `→` for the day, week or month, `T` today, `1`–`9` tick, `P` next
  page, `N` new habit, `S` new section, `C` compare, `/` search notes, and `?` lists them. They
  work on a Hindi keyboard too, and Settings turns them off.
- **App-icon shortcuts** for New habit, New note, Stats, Compare and Today, each with its icon.
- How to **start the app with Windows**, in the Menu of the installed app; and pictures of the
  app in the browser's install dialog.

### Changed

- Everything to press is at least 44 px on a touch screen; only days that stand side by side are
  narrower, as the screen allows.
- Windows high contrast shows ticks, switches and what is chosen.
- Screen readers hear the same words that are on screen, headings are in order, and all text has
  enough contrast, in every theme and look.
- Opening the installed app again brings its window back as it was, with what is being typed.

### Fixed

- Month, Stats and Compare no longer jump while they open on a wide screen.
- "Reduce motion" stops every animation; some went on.

## 0.8.0 - 2026-12-29

### Added

- **Print a sheet**: the month or week of a page on A4, with your ticks or **blank** to fill in by
  hand. Goal and Done, the daily score with its line, and notes. All pages at once, each on its
  own sheet. Or save it as a PDF.
- **Share a picture** of any week, month or range, of a comparison, or of a streak: 1080×1920,
  light or dark, with or without the names of habits. Share, save or copy it.

### Changed

- "Same number of days" in Compare is part of the address and of a kept comparison.

## 0.7.0 - 2026-12-29

### Added

- **Reminders** for the habits you choose, at their time, for each dose, or at a time of their
  own; and again before a range ends, if you like. **Done** in the notification ticks the habit,
  **Snooze** brings it back.
- **Morning brief** (06:00) and **end-of-day report** (22:00), as notifications and as screens:
  the plan, yesterday or today against the same weekday a week before, what is still open, and
  streaks at risk.
- **Notifications** in the Menu: hours, snooze, quiet hours, a switch for each page and habit,
  what comes next, a test, and how to keep reminders coming on Windows and Android.
- What came **while the app was closed** is listed in Today, with a Done button.
- The number of habits left on the icon of the installed app.
- Milestones of a streak can be switched off in Settings.

### Fixed

- An address with a year at the end of the calendar no longer leaves the screen empty.

Reminders are browser notifications: they come while the app is open, also minimised. Nothing
is sent anywhere (ADR-006).

## 0.6.0 - 2026-12-29

### Added

- **Stats**: today, this week, this month, good days in a row, perfect days and on time, each
  with its change. Any range, for the whole day or only some pages and sections.
- **Plan and done**: a chart of what was planned against what you did, in %, points a day or a
  running total with where it ends at this pace. The green plan line can be switched off
  everywhere. It is also below the week and month grid.
- A table from page to section to habit, sorted by any column; weeks, months, weekdays and
  pages side by side; and the whole year as squares.
- **A page for each habit**: streaks, how often the goal was reached, the same charts, and a
  list of its ticks to mend.
- **Compare** any two weeks, months, years or stretches of days: change in percentage points
  and percent, down to each habit. Swap the sides, keep a comparison with ☆.
- Every chart can be read with the keyboard and as a table.

## 0.5.0 - 2026-12-29

### Added

- **Settings**: week start, when the day ends, 12 or 24-hour clock, future days, hold time,
  vibration, swiping, delete confirmations, on-time and good-day limits, and what a new habit
  starts with.
- **Looks**: ten accent colours, compact rows, round tick boxes, no emoji, shaded weekends,
  and a **simple** look that is flat and quiet (#15).
- **Import** of a backup, an automatic backup, settings or a template. You see what is in the
  file and what is wrong with it before anything changes, then choose **Merge** or **Replace
  everything**. Replacing first saves a backup of what is there, and both can be undone.
- **Your own templates**: save any page as one, use it again, or save it as a file for someone
  else. Five more ready-made pages: office day, better sleep, chores, calm mind and money.
- **Backup and data** screen: settings-only files, storage status and **Erase everything**.
- A reminder to back up every 14 days where automatic backup is off.

### Changed

- Backup moved from the Menu to its own screen, and the first screen offers to open a backup
  file.
- The theme is chosen in Settings; the sun and moon button on each day still switches it.
- The date title no longer names the weekday twice.

### Fixed

- On a computer the week grid fits its card: no blank strip on the right.

## 0.4.0 - 2026-12-29

### Added

- **Time for each habit**: anytime, a part of the day, at a time, or a range (also past
  midnight). Today marks what is due and what is overdue, and the **Now** chip jumps to it on
  any page. A section can have a time too: it shows in the header and new habits get it.
- **Parts of the day** in the Menu: name them and set their hours.
- **Several times a day**, each with its own time if you like (Metformin at 08:00 and 20:00).
  Every tap adds one, and part of the plan counts as part of the score.
- **Goals** per week or month next to daily habits: "gym 4 times a week" is no miss on Monday.
  The grid has Goal, Done and 🔥 columns.
- **Streaks** for every habit in Today, the grid and the habit's menu, with the full history,
  a warning before one ends, and a small celebration at 3, 7, 21, 30, 66, 100 and 365. The
  whole day has one too: days at 80% or more.
- **Points**: a habit can weigh more in the score.
- The templates come with times.

### Changed

- Clearing the ticks of a habit done several times a day offers Undo.
- "Also the past" changes only the fields you edited, and offers Undo.
- Faster with years of ticks: a tick recalculates one habit instead of all of them.

### Fixed

- The weekday buttons fit on a 320-pixel screen.
- On a computer the month grid no longer makes the whole page scroll sideways.

## 0.3.0 - 2026-12-29

### Added

- **Grid** with every habit by day, for a week or a month. Tap a square to tick it. Hold
  one to skip that day, add a note or open the day. Names stay in view while the days
  scroll, and the month opens at today. Habits and sections can be dragged there too.
- **Skip a day**, from the grid or a habit's menu. A skipped day is left out of the score,
  so a rest day or a sick day is not a miss.
- **Calendar** behind the date title. Any day or week of the month in view is two taps
  away, and month and year pickers reach the rest. Each day shows its score as a ring. Every
  one has its own address, so Back works.
- **Notes** for a day, a week or a month. They save by themselves. The Notes tab lists,
  filters and searches them.
- **To-dos for one day** (#8): small extra tasks below the habits. They never change the
  habit score. Open ones from earlier days can move to today with one tap.
- On wide screens the sidebar lists your pages.

### Changed

- The data format is version 2, which adds to-dos. The upgrade is automatic and keeps
  everything.
- Backups include notes and to-dos.

### Fixed

- A setting changed just before the app is closed is saved, like a tick. Before, it was
  sometimes lost.

## 0.2.0 - 2026-12-29

### Added

- **Hold a habit** (or right-click it, or press ⋯) for everything you can do to it: edit,
  change days, move to another section or page, start a new section there, move up or
  down, duplicate, archive and delete.
- **Drag and drop:** hold and drag a habit within its section or into another one, or a
  section with all its habits. A line shows where it will land, and the page scrolls near
  the edges. With a mouse, the ⋮⋮ handle drags at once. `Alt+↑` and `Alt+↓` do the same
  from the keyboard.
- **Sections:** add one at the end of a page, below another, or starting at any habit.
  Rename, fold away, reorder, set the weekdays new habits there start with, or delete one
  with or without its habits.
- **Weekdays:** each habit repeats on the days you choose. On other days it waits under
  **Not today**, where a tick counts as an extra. A change applies from today unless you
  choose to change the past too, so old percentages stay true.
- **Pages:** add, rename, reorder, archive and delete. Today opens on the first one. Hold a
  page's chip for its menu, or use Menu → Pages and archive.
- **Archive** for habits and pages. They leave today, keep their history, and can be
  restored.
- A **+** button for a habit, section, page or template, and **New habit** at the end of
  each page.
- A **Morning routine** template. The Gym and Study templates come with weekdays.

### Changed

- The ring at the top of Today shows the whole day, across all pages. Each page and each
  section shows its own count.
- The floating **+** is gone. It covered the tick boxes at the end of the list.
- Every delete, archive and restore offers **Undo**.

### Fixed

- The progress ring no longer shows a dot at 0%.
- Days before a habit was archived show it again.
- A change is saved even when the app is closed in the same instant.
- Deleting two habits with the same name offers Undo for both.

## 0.1.1 - 2026-12-29

### Fixed

- **Back to today** sits in the date header, in a place kept free for it, so changing day
  no longer pushes the page down (#14).
- Two open tabs no longer give one install two backup ids, and a tab that has not
  refreshed can no longer turn automatic backup on again. Settings and backup details are
  merged in the database instead of overwritten from memory.
- A tick made while another tab's change is loading no longer disappears from the screen.
- Updating no longer leaves the app on the old version and then blank. When two
  releases were close together, the new service worker stored the old `index.html`
  from the browser's 10-minute HTTP cache; its script no longer existed. Precaching now
  skips the HTTP cache.
- A release that changes only `index.html`, the manifest or an icon now reaches
  installed apps. Before, `sw.js` stayed identical, so browsers saw no update.
- Automatic backup no longer overwrites another install's file for the same day. File
  names now end in an id for the install, so a backup made before the browser's data
  was cleared, or by another browser using the same folder, is kept.
- A failure while removing old automatic backups no longer reports the backup itself
  as failed.
- GitHub Pages was publishing the repository root, so the live site loaded
  `/src/main.tsx`, got a 404, and stayed blank. The deploy workflow now has
  permission to configure Pages and refuses to publish anything except the Vite
  build. Settings → Pages → Source must be **GitHub Actions**.
- The first production visit no longer reloads itself when the service worker
  takes control. **Reload** on a later update still loads the new version in that
  same visit.
- Closing the **New habit** shortcut returns to Today. Back from Templates opens
  Menu even when Templates was the first page, including after a later visit
  returns to that first page, and the browser Back button does not reopen
  Templates.
- **New habit** from All, and from `#/new`, preselects a page and section.
- A page with no habits can still be downloaded as a backup.
- Menu shows the local day of the last manual backup.
- `lookbook/` holds mobile, tablet, and desktop PDFs of every current screen.

### Changed

- `@preact/preset-vite` and Babel are gone: Vite compiles JSX itself. `npm audit` went
  from 6 known vulnerabilities to 0, all in development tools.
- Dependencies moved to the latest compatible releases: `@preact/signals` 2.12.0, Biome
  2.6.12, Playwright 1.66.1, `@types/node` 26.6.12, TypeScript 7.1.2, and Vite 8.4.6. The
  Pages workflow uses `actions/upload-pages-artifact` 5.0.1.

### Added

- Claude Code setup: the pstack skills, and `verify-habits`, a skill that drives the built
  app with demo data (`scripts/drive.mjs`).

## 0.1.0 - 2026-12-07

First usable version, live on GitHub Pages.

### Added

- App scaffold: Vite, Preact with signals, TypeScript (strict), Biome, Vitest,
  Playwright (Android and Windows viewports), size-limit; `.nvmrc`; npm in Dependabot.
- CI workflow (lint, types, unit tests, build, size budget, e2e) and the GitHub Pages
  deploy from `master`.
- Installable, offline PWA: manifest with icons and shortcuts (Today, New habit), our
  own service worker, update toast, CSP `<meta>`.
- Data in IndexedDB (schema version 1: pages, sections, habits with plan versions,
  entries, notes, settings); asks the browser to keep it (`storage.persist()`); other
  tabs reload when data changes.
- First launch with no habits: add your own, or a template (Full day routine, Daily
  essentials, Gym, Medicine, Study) with a preview to untick habits.
- Today: tick and untick, progress ring, previous and next day, swipe, date picker,
  "Back to today", page chips, sections, future days read-only.
- Add and edit sheet (long-press a habit): name, emoji, colour, page and section,
  "Tracked from" date; delete with Undo.
- Menu: pages, theme (system, light, dark), JSON backup download or share, storage
  protection status, install button, about.
- Automatic backup to a folder on Android and Windows (ADR-011): pick a folder once;
  every change writes a dated file there, keeping 30 days. Today suggests it and shows
  **Resume** when the browser needs permission again.
- The emoji field takes any emoji from the keyboard; a new one replaces the old one.
- Light and dark themes with design tokens; side rail on wide screens.

### Changed

- Our own service worker replaces `vite-plugin-pwa`/Workbox (ADR-003 history).
- Node is pinned with `.nvmrc` instead of `.node-version`.

## 0.0.1 - 2026-12-07

Project setup and plan follow-ups. No app code yet.

### Added
- Repository files: `.editorconfig`, `.gitattributes` (LF everywhere), `.gitignore`
  (also ignores exported backups), MIT `LICENSE`, `AGENTS.md`, `CLAUDE.md` and the
  project's Claude Code plugins.
- GitHub: Markdown issue templates (Bug report, Feature request, Documentation,
  Question) with comment hints and a P0–P3 Priority section, a workflow that labels
  issues from it, a pull request template, and Dependabot for GitHub Actions.
- Docs: `ROADMAP.md` (versions with "Done when" lists, recommendations, future
  scope), `PRODUCT.md` (screens and behaviour), `ARCHITECTURE.md`, ADRs 001–010,
  `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` and this changelog.
- Plan: **page → section → habit** (sections are their own records that divide a
  page; every habit belongs to one page and one section), the
  **weekday schedule** as a first-class field with presets, **plan versions** so
  edits never rewrite history, **doses** (several ticks a day, for medicine), a
  **plan-vs-actual line** toggle in charts, and whole-day analysis filtered by page
  and section.

### Changed
- `docs/PLAN.md` is split into `ROADMAP.md`, `PRODUCT.md`, `ARCHITECTURE.md` and the
  ADRs. Milestones M0–M10 are now versions 0.1.0–1.0.0.
- Platform targets: Android and Windows on Chromium browsers. iOS-specific work is
  dropped (ADR-007).
- `master` is reached only through pull requests, one branch per version
  (`version/0.y.z-<slug>`).
- Every page counts in the day score: a habit is a habit (no per-page switch).
- Today opens on the first page.

### Removed
- Server-based and calendar reminders (push relay, `.ics` alarms), Notification
  Triggers and Periodic Background Sync: notifications are **browser notifications
  only** (ADR-006); the rest moves to future scope.

## 0.0.0 - 2026-12-07

### Added
- First project plan (`docs/PLAN.md`), README, issue templates with P0–P3 labels.
