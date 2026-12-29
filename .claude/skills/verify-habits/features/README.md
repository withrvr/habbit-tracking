# Feature map

One row per feature a user can reach. "Proof" is the state to see after a reload.

| Feature | How to get there | Test file | Proof |
|---|---|---|---|
| First launch | Empty profile, `#/today` | `app.spec.ts` | No habits; add button and templates |
| Tick a habit | Tap its row in Today | `app.spec.ts` | `aria-pressed="true"` after reload |
| Change day | Arrows, swipe or the date in the header | `app.spec.ts` | The header and list change; nothing below the header moves |
| Automatic backup | Menu → Backup | `app.spec.ts` | A dated JSON file in the chosen folder |
| Update | "A new version is ready" → Reload | `update.spec.ts` | The new version in Menu → About |
