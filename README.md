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

## Use it

1. Open <https://withrvr.github.io/habbit-tracking/> in Chrome or Edge.
2. **Install it.** Android: browser menu → **Install app** (or Add to Home screen). Windows:
   the install icon in the address bar.
3. Add your own habits, or start from a template.
4. Turn on **automatic backup** when the app offers it, and choose a folder. Everything is in this
   browser only: clearing its data without a backup erases your habits.

It works without a connection. Reminders come while the app is open, in a tab or its own window;
what came while it was closed is listed in Today.

**Your own copy:** fork the repository and set `Settings → Pages → Source` to **GitHub Actions**.

**Status:** 1.0.0, stable. Ideas for later are in [docs/ROADMAP.md](docs/ROADMAP.md).

| Doc | What it covers |
|---|---|
| [docs/ROADMAP.md](docs/ROADMAP.md) | Versions, scope, "Done when" lists, recommendations, future ideas |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Every screen and behaviour |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, data model, domain rules, notifications, quality gates |
| [docs/adr/](docs/adr/) | Decisions and why |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Branches, pull requests, commits, issues (P0–P3) |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | What changed in each version |

[MIT License](LICENSE)
