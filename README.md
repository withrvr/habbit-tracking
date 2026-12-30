# Habit Tracker

A personal, offline-first habit tracker that runs entirely in your browser and installs
as an app on Android and Windows.

<p>
  <img src="public/screenshots/phone-today.jpg" width="200" alt="Today on a phone: habits in sections, some ticked">
  <img src="public/screenshots/phone-week.jpg" width="200" alt="A week on a phone: habits against days">
  <img src="public/screenshots/phone-stats.jpg" width="200" alt="Stats on a phone: percentages and a chart of plan and done">
</p>
<p><img src="public/screenshots/desktop-month.jpg" width="620" alt="A month on a wide screen, with the pages in a sidebar"></p>

- **Local only:** no account, no ads, no premium, no tracking. All data stays on your
  device; one JSON file backs up everything.
- **Pages and sections:** keep Daily, Gym, Medicine … on their own pages, split into
  sections such as Morning / Before office / Night. Starts empty: add your own habits
  or pick a template.
- **Plan each habit:** weekdays, a time (anytime, part of the day, exact time or a
  range), doses per day, and a day / week / month goal.
- **Track:** tick and untick, drag and drop to reorder, per-habit streaks, notes per
  day / week / month, week and month grids.
- **Reminders:** per habit, a morning brief and an end-of-day report.
- **Stats:** whole-day analysis filtered by page and section, a plan-vs-actual line,
  and comparisons of any two weeks or months in percentages.
- **Print and share** tracker sheets and summary cards.

**Status:** 0.10.0. Pages, sections, weekdays, times, doses, goals, streaks, drag and drop,
week and month grids, a calendar, notes, one-day to-dos, archive, templates, settings, themes, stats, comparisons,
reminders and reports, keyboard shortcuts, print sheets, pictures to share, import, offline use and automatic JSON backup work. **Open it:** <https://withrvr.github.io/habbit-tracking/>
(then install it from the browser menu). GitHub Pages must publish the Vite
build from GitHub Actions (`Settings → Pages → Source: GitHub Actions`). See
[docs/ROADMAP.md](docs/ROADMAP.md) for what comes next.

| Doc | What it covers |
|---|---|
| [docs/ROADMAP.md](docs/ROADMAP.md) | Versions, scope, "Done when" lists, recommendations, future ideas |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Every screen and behaviour |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, data model, domain rules, notifications, quality gates |
| [docs/adr/](docs/adr/) | Decisions and why |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Branches, pull requests, commits, issues (P0–P3) |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | What changed in each version |

[MIT License](LICENSE)
