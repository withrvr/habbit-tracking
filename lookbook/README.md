# Lookbook

Three PDFs of every screen the 0.1.0 app currently has:

- `mobile.pdf`: 390 by 844
- `tablet.pdf`: 768 by 1024
- `desktop.pdf`: 1280 by 800

Each page is the screen as that device shows it. When a screen is taller than the viewport, the next page shows the rest.

Grid, Stats, Notes, and the calendar jump sheet are later roadmap versions. They are not in these PDFs because the app does not have those screens yet. The date title opens the browser date picker.

Regenerate after a production build:

```bash
npm run build
npm run preview -- --port 4173 --strictPort
node scripts/capture-lookbook.mjs
```

Pages, in order:

1. First launch
2. Full day routine preview
3. New habit sheet
4. Today with the backup banner
5. Today after a tick
6. Yesterday
7. Tomorrow, read only
8. Edit habit sheet
9. Delete confirmation
10. Menu
11. Templates
12. Today with page chips
13. All pages
14. New habit from All
15. Today, dark theme
16. `#/new` shortcut
