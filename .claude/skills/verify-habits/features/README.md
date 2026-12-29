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
