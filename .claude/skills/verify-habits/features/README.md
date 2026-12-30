# Feature map

One row per feature a user can reach. "Proof" is the state to see after a reload.

| Feature | How to get there | Test file | Proof |
|---|---|---|---|
| First launch | Empty profile, `#/today` | `app.spec.ts` | No habits; add button and templates |
| Tick a habit | Tap its row in Today | `app.spec.ts` | `aria-pressed="true"` after reload |
| Change day | Arrows, swipe or the date in the header | `app.spec.ts` | The header and list change; nothing below the header moves |
| Automatic backup | Menu → Backup and data; `#/backup` | `app.spec.ts` | A dated JSON file in the chosen folder |
| Update | "A new version is ready" → Reload | `update.spec.ts` | The new version in Menu → About |
| Habit menu | Hold a row; right-click or ⋯ with a mouse | `structure.spec.ts` | The sheet named after the habit |
| Drag a habit or section | Hold, then move; ⋮⋮ with a mouse; Alt+↑/↓ | `structure.spec.ts` | New order after a reload |
| Weekdays | Habit menu → Change days | `structure.spec.ts` | Under "Not today" on other days; earlier percentages unchanged |
| Sections | + → New section, or habit menu → Start a new section here | `structure.spec.ts` | Header with its own count; folds |
| Pages and archive | Menu → Pages and archive; hold a page chip | `structure.spec.ts` | First page opens in Today; Restore brings a habit back |
| Week and month grid | Grid tab; `#/week/2026-W50`, `#/month/2026-12` | `grid.spec.ts` | A tick in the grid shows in that day |
| Skip a day | Hold a grid square, or the habit's menu in Today | `grid.spec.ts` | "skipped", and one fewer planned |
| Calendar | Tap the date title | `grid.spec.ts` | The chosen day, week or month in the address |
| Notes | Below any day, week or month; Notes tab | `notes.spec.ts` | Text still there after a reload |
| To-dos | Below the habits | `notes.spec.ts` | Ticked after a reload; score unchanged |
| Times, due and overdue | Habit form → Time | `times.spec.ts` | "now" or "late" beside the time |
| Next | Top of Today | `times.spec.ts` | Done ticks the habit and shows the next; a tap on its name focuses the row |
| Several times a day | Habit form → More | `times.spec.ts` | `1/2` in the square; half the score |
| Weekly and monthly goals | Habit form → More | `times.spec.ts` | "1 of 4 this week"; free days are lighter in the grid |
| Streaks | Badge in Today and the grid; habit menu → Streak history | `times.spec.ts` | Grows with a tick; every run with its dates |
| Parts of the day | Menu → Parts of the day; `#/parts` | `times.spec.ts` | Habits of that part follow its hours |
| Settings | Menu → Settings; `#/settings` | `settings.spec.ts` | The change is there after a reload; looks are attributes on `<html>` |
| Own colours | Settings → Colours | `settings.spec.ts` | `--accent` on `<html>` in each theme; the other theme keeps its own |
| Other browsers | Firefox, Safari, iPhone, iPad | `browsers.spec.ts` | The core of the app in each |
| Import | Backup and data → Choose a file | `settings.spec.ts` | Preview, then the file's habits; Undo brings the old ones back |
| Erase and restore | Backup and data → Erase…; first screen → I have a backup file | `settings.spec.ts` | An export after the import equals the one before |
| Your templates | Page menu → Save as a template; `#/templates` | `settings.spec.ts` | Under "Your templates" |
| Stats | Stats tab; `#/stats?range=week` | `stats.spec.ts` | Numbers match the ones worked out in the test; the address keeps the filter |
| Plan line | Stats → Plan switch | `stats.spec.ts` | No green line on any chart after a reload |
| Habit page | Habit menu → Stats; `#/stats/habit/ID` | `stats.spec.ts` | A tick mended there changes the streak |
| Compare | Stats → Compare; `#/compare/week/week-1` | `stats.spec.ts` | ▲/▼ with points and percent; ☆ keeps it |
| Backup reminder | Today, 14 days after the last backup, automatic backup off | `settings.spec.ts` | "Last backup: 14 days ago." |
| Reminders | Habit form → Reminder; Menu → Notifications; `#/notifications` | `reminders.spec.ts` | A notification at the minute; Done in it is a tick after a reload |
| Morning brief and end-of-day report | Menu; `#/report/morning`, `#/report/eod` | `reminders.spec.ts` | The same numbers as Today |
| Missed while closed | Today, after opening the app late | `reminders.spec.ts` | "While the app was closed" with a Done button |
| Print a sheet | Menu, the printer on the Grid, a page's menu; `#/print/month`, `#/print/week` | `print.spec.ts` | A PDF of one A4 page for each sheet |
| Share a picture | Menu, Grid, Stats, Compare, a habit's page; `#/share/summary/month` | `share.spec.ts` | A PNG of 1080×1920 with the numbers of Stats |
| Keyboard shortcuts | `?`; Menu → Keyboard shortcuts (with a mouse); Settings → Behaviour | `shortcuts.spec.ts` | The list; `2` ticks the second habit |
| App-icon shortcuts and launching again | `public/manifest.webmanifest`; `#/new`, `#/new/note` | `shortcuts.spec.ts` | The form over Today |
| Accessibility and finger size | Every screen and sheet | `a11y.spec.ts`, `scripts/lighthouse.mjs` | No violation; 95 / 95 / 100 or more |
| Everyday use: place on the screen, messages over a sheet, two tabs | Any screen; a sheet with a reminder due | `daily.spec.ts`, `reminders.spec.ts` | A new screen starts at its top; the message is in front of the sheet |
