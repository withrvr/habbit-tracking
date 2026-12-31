# Design

The look of the app is called **Focus**: the day is a surface that fills up with one colour, one
number is large, and one thing comes next. This folder keeps every screen of it, with demo data, on
three devices in light and in dark.

| | Light | Dark | Size |
|---|---|---|---|
| **Phone** | [phone/light](phone/light) | [phone/dark](phone/dark) | 390 × 844, twice as sharp |
| **Tablet** | [tablet/light](tablet/light) | [tablet/dark](tablet/dark) | 768 × 1024 |
| **Desktop** | [desktop/light](desktop/light) | [desktop/dark](desktop/dark) | 1280 × 800 |

A screen has the same name in all six folders. Long ones are shown whole.

## The three devices

<p>
  <img src="phone/light/today.webp" width="150" alt="today, phone, light">
  <img src="phone/dark/today.webp" width="150" alt="today, phone, dark">
  <img src="tablet/light/today.webp" width="230" alt="today, tablet, light">
  <img src="tablet/dark/today.webp" width="230" alt="today, tablet, dark">
</p>
<p>
  <img src="desktop/light/today.webp" width="390" alt="today, desktop, light">
  <img src="desktop/dark/today.webp" width="390" alt="today, desktop, dark">
</p>

## The rules

| | |
|---|---|
| **Two colours** | One fills the day, one is the background. The user picks both, for light and for dark apart. All others are worked out from them in [`colors.ts`](../src/domain/colors.ts) |
| **At first** | Yellow `#ffd23f` on white `#ffffff`, and on black grey `#141414` |
| **Font** | Bricolage Grotesque: 700 for the large number and titles, 400 to 600 for the rest |
| **Filled surface** | Water that rises from the bottom, or from the left. Words on it change colour along the wave |
| **Main button** | In the colour of text, a pill. One on a screen |
| **Dividing** | Space and thin lines. No cards, no shadows |
| **State** | Never colour alone: a tick has its mark, "now" and "late" are words |
| **Navigation** | A floating bar on phone and tablet. From 960 px a panel at the left that fills up too: words in black or white, one dot left of them |

Why it is this way: [ADR-012](../docs/adr/0012-focus-look.md) and, for the water, [ADR-013](../docs/adr/0013-water.md).

## Every screen

On a phone, light above dark.

### Every day

| Today | All pages | Another day | Calendar |
|---|---|---|---|
| <a href="phone/light/today.webp"><img src="phone/light/today.webp" width="180" alt="today, phone, light"></a> | <a href="phone/light/all-pages.webp"><img src="phone/light/all-pages.webp" width="180" alt="all pages, phone, light"></a> | <a href="phone/light/another-day.webp"><img src="phone/light/another-day.webp" width="180" alt="another day, phone, light"></a> | <a href="phone/light/calendar.webp"><img src="phone/light/calendar.webp" width="180" alt="calendar, phone, light"></a> |
| <a href="phone/dark/today.webp"><img src="phone/dark/today.webp" width="180" alt="today, phone, dark"></a> | <a href="phone/dark/all-pages.webp"><img src="phone/dark/all-pages.webp" width="180" alt="all pages, phone, dark"></a> | <a href="phone/dark/another-day.webp"><img src="phone/dark/another-day.webp" width="180" alt="another day, phone, dark"></a> | <a href="phone/dark/calendar.webp"><img src="phone/dark/calendar.webp" width="180" alt="calendar, phone, dark"></a> |

| Welcome |
|---|
| <a href="phone/light/welcome.webp"><img src="phone/light/welcome.webp" width="180" alt="welcome, phone, light"></a> |
| <a href="phone/dark/welcome.webp"><img src="phone/dark/welcome.webp" width="180" alt="welcome, phone, dark"></a> |

### Adding and changing

| Add | New habit | Times and goals | Habit menu |
|---|---|---|---|
| <a href="phone/light/add.webp"><img src="phone/light/add.webp" width="180" alt="add, phone, light"></a> | <a href="phone/light/new-habit.webp"><img src="phone/light/new-habit.webp" width="180" alt="new habit, phone, light"></a> | <a href="phone/light/times-and-goals.webp"><img src="phone/light/times-and-goals.webp" width="180" alt="times and goals, phone, light"></a> | <a href="phone/light/habit-menu.webp"><img src="phone/light/habit-menu.webp" width="180" alt="habit menu, phone, light"></a> |
| <a href="phone/dark/add.webp"><img src="phone/dark/add.webp" width="180" alt="add, phone, dark"></a> | <a href="phone/dark/new-habit.webp"><img src="phone/dark/new-habit.webp" width="180" alt="new habit, phone, dark"></a> | <a href="phone/dark/times-and-goals.webp"><img src="phone/dark/times-and-goals.webp" width="180" alt="times and goals, phone, dark"></a> | <a href="phone/dark/habit-menu.webp"><img src="phone/dark/habit-menu.webp" width="180" alt="habit menu, phone, dark"></a> |

| Edit habit | New section | One day | Streaks |
|---|---|---|---|
| <a href="phone/light/edit-habit.webp"><img src="phone/light/edit-habit.webp" width="180" alt="edit habit, phone, light"></a> | <a href="phone/light/new-section.webp"><img src="phone/light/new-section.webp" width="180" alt="new section, phone, light"></a> | <a href="phone/light/one-day.webp"><img src="phone/light/one-day.webp" width="180" alt="one day, phone, light"></a> | <a href="phone/light/streaks.webp"><img src="phone/light/streaks.webp" width="180" alt="streaks, phone, light"></a> |
| <a href="phone/dark/edit-habit.webp"><img src="phone/dark/edit-habit.webp" width="180" alt="edit habit, phone, dark"></a> | <a href="phone/dark/new-section.webp"><img src="phone/dark/new-section.webp" width="180" alt="new section, phone, dark"></a> | <a href="phone/dark/one-day.webp"><img src="phone/dark/one-day.webp" width="180" alt="one day, phone, dark"></a> | <a href="phone/dark/streaks.webp"><img src="phone/dark/streaks.webp" width="180" alt="streaks, phone, dark"></a> |

### Looking back

| Week | Month | Stats | Habit |
|---|---|---|---|
| <a href="phone/light/week.webp"><img src="phone/light/week.webp" width="180" alt="week, phone, light"></a> | <a href="phone/light/month.webp"><img src="phone/light/month.webp" width="180" alt="month, phone, light"></a> | <a href="phone/light/stats.webp"><img src="phone/light/stats.webp" width="180" alt="stats, phone, light"></a> | <a href="phone/light/habit.webp"><img src="phone/light/habit.webp" width="180" alt="habit, phone, light"></a> |
| <a href="phone/dark/week.webp"><img src="phone/dark/week.webp" width="180" alt="week, phone, dark"></a> | <a href="phone/dark/month.webp"><img src="phone/dark/month.webp" width="180" alt="month, phone, dark"></a> | <a href="phone/dark/stats.webp"><img src="phone/dark/stats.webp" width="180" alt="stats, phone, dark"></a> | <a href="phone/dark/habit.webp"><img src="phone/dark/habit.webp" width="180" alt="habit, phone, dark"></a> |

| Compare | Notes | Write note |
|---|---|---|
| <a href="phone/light/compare.webp"><img src="phone/light/compare.webp" width="180" alt="compare, phone, light"></a> | <a href="phone/light/notes.webp"><img src="phone/light/notes.webp" width="180" alt="notes, phone, light"></a> | <a href="phone/light/write-note.webp"><img src="phone/light/write-note.webp" width="180" alt="write note, phone, light"></a> |
| <a href="phone/dark/compare.webp"><img src="phone/dark/compare.webp" width="180" alt="compare, phone, dark"></a> | <a href="phone/dark/notes.webp"><img src="phone/dark/notes.webp" width="180" alt="notes, phone, dark"></a> | <a href="phone/dark/write-note.webp"><img src="phone/dark/write-note.webp" width="180" alt="write note, phone, dark"></a> |

### Menu

| Menu | Pages | Parts | Templates |
|---|---|---|---|
| <a href="phone/light/menu.webp"><img src="phone/light/menu.webp" width="180" alt="menu, phone, light"></a> | <a href="phone/light/pages.webp"><img src="phone/light/pages.webp" width="180" alt="pages, phone, light"></a> | <a href="phone/light/parts.webp"><img src="phone/light/parts.webp" width="180" alt="parts, phone, light"></a> | <a href="phone/light/templates.webp"><img src="phone/light/templates.webp" width="180" alt="templates, phone, light"></a> |
| <a href="phone/dark/menu.webp"><img src="phone/dark/menu.webp" width="180" alt="menu, phone, dark"></a> | <a href="phone/dark/pages.webp"><img src="phone/dark/pages.webp" width="180" alt="pages, phone, dark"></a> | <a href="phone/dark/parts.webp"><img src="phone/dark/parts.webp" width="180" alt="parts, phone, dark"></a> | <a href="phone/dark/templates.webp"><img src="phone/dark/templates.webp" width="180" alt="templates, phone, dark"></a> |

| Settings | Backup | Notifications | Shortcuts |
|---|---|---|---|
| <a href="phone/light/settings.webp"><img src="phone/light/settings.webp" width="180" alt="settings, phone, light"></a> | <a href="phone/light/backup.webp"><img src="phone/light/backup.webp" width="180" alt="backup, phone, light"></a> | <a href="phone/light/notifications.webp"><img src="phone/light/notifications.webp" width="180" alt="notifications, phone, light"></a> | <a href="phone/light/shortcuts.webp"><img src="phone/light/shortcuts.webp" width="180" alt="shortcuts, phone, light"></a> |
| <a href="phone/dark/settings.webp"><img src="phone/dark/settings.webp" width="180" alt="settings, phone, dark"></a> | <a href="phone/dark/backup.webp"><img src="phone/dark/backup.webp" width="180" alt="backup, phone, dark"></a> | <a href="phone/dark/notifications.webp"><img src="phone/dark/notifications.webp" width="180" alt="notifications, phone, dark"></a> | <a href="phone/dark/shortcuts.webp"><img src="phone/dark/shortcuts.webp" width="180" alt="shortcuts, phone, dark"></a> |

### Reports and paper

| Morning brief | End of day | Print | Share |
|---|---|---|---|
| <a href="phone/light/morning-brief.webp"><img src="phone/light/morning-brief.webp" width="180" alt="morning brief, phone, light"></a> | <a href="phone/light/end-of-day.webp"><img src="phone/light/end-of-day.webp" width="180" alt="end of day, phone, light"></a> | <a href="phone/light/print.webp"><img src="phone/light/print.webp" width="180" alt="print, phone, light"></a> | <a href="phone/light/share.webp"><img src="phone/light/share.webp" width="180" alt="share, phone, light"></a> |
| <a href="phone/dark/morning-brief.webp"><img src="phone/dark/morning-brief.webp" width="180" alt="morning brief, phone, dark"></a> | <a href="phone/dark/end-of-day.webp"><img src="phone/dark/end-of-day.webp" width="180" alt="end of day, phone, dark"></a> | <a href="phone/dark/print.webp"><img src="phone/dark/print.webp" width="180" alt="print, phone, dark"></a> | <a href="phone/dark/share.webp"><img src="phone/dark/share.webp" width="180" alt="share, phone, dark"></a> |

## Take them again

After a change of the look:

```bash
npm run build && npm run design            # everything, about a minute
npm run design -- today week               # only these screens
npm run design -- link-preview             # the picture of a shared link
```

A version that adds a screen adds it to [`capture-design.mjs`](../scripts/capture-design.mjs).
