# Lookbook

Every screen of the app with demo data, one PDF per screen size:

- `mobile.pdf`: 390 by 844
- `tablet.pdf`: 768 by 1024
- `desktop.pdf`: 1280 by 800

The title above each picture names the screen. Make them again after a change:

```bash
npm run build && node scripts/capture-lookbook.mjs
```

A version that adds a screen adds a scene to `scripts/capture-lookbook.mjs`.
