# Lookbook

Screenshots of every screen the 0.1.0 app currently has, at three sizes:

- `phone`: 390 by 844
- `tablet`: 768 by 1024
- `desktop`: 1280 by 800

Each file is the screen as that device shows it. When a screen is taller than the viewport, a `-bottom` file shows the rest.

Grid, Stats, Notes, and the calendar jump sheet are later roadmap versions. They are not in this folder because the app does not have those screens yet. The date title opens the browser date picker.

Regenerate after a production build:

```bash
npm run build
npm run preview -- --port 4173 --strictPort
node scripts/capture-lookbook.mjs
```

| File | Screen |
|---|---|
| `*-01-onboarding.png` | First launch |
| `*-02-template-preview.png` | Full day routine preview |
| `*-03-new-habit.png` | New habit sheet |
| `*-04-today-backup-banner.png` | Today with the backup banner |
| `*-05-today-ticked.png` | Today after a tick |
| `*-06-previous-day.png` | Yesterday |
| `*-07-future-day.png` | Tomorrow, read only |
| `*-08-edit-habit.png` | Edit habit sheet |
| `*-09-delete-confirm.png` | Delete confirmation |
| `*-10-menu.png` | Menu |
| `*-11-templates.png` | Templates |
| `*-12-today-pages.png` | Today with page chips |
| `*-13-today-all.png` | All pages |
| `*-14-new-habit-from-all.png` | New habit from All |
| `*-15-today-dark.png` | Today, dark theme |
| `*-16-new-habit-shortcut.png` | `#/new` shortcut |
