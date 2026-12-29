# Feature map

One row per feature a user can reach. "Proof" is the state to see after a reload.

| Feature | How to get there | Test file | Proof |
|---|---|---|---|
| First launch | Empty profile, `#/today` | `app.spec.ts` | No habits; add button and templates |
| Tick a habit | Tap its row in Today | `app.spec.ts` | `aria-pressed="true"` after reload |
| Change day | Arrows, swipe or the date in the header | `app.spec.ts` | The header and list change; nothing below the header moves |
| Automatic backup | Menu → Backup | `app.spec.ts` | A dated JSON file in the chosen folder |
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
| Times, due and overdue | Habit form → Time; the Now chip | `times.spec.ts` | "now" or "overdue" beside the time; the chip focuses the row |
| Several times a day | Habit form → More | `times.spec.ts` | `1/2` in the square; half the score |
| Weekly and monthly goals | Habit form → More | `times.spec.ts` | "1 of 4 this week"; free days are lighter in the grid |
| Streaks | Badge in Today and the grid; habit menu → Streak history | `times.spec.ts` | Grows with a tick; every run with its dates |
| Parts of the day | Menu → Parts of the day; `#/parts` | `times.spec.ts` | Habits of that part follow its hours |
