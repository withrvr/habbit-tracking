---
name: verify-habits
description: Drive the Habit Tracker web app (this repository) the way a user does and prove a change works. Use after any UI, storage or service worker change, and before opening a pull request.
---

# Verify the Habit Tracker

The app is a static web page. The end-to-end tests and `scripts/drive.mjs` both use the
**production build** in `dist/`, so build first, every time.

## Launch

```bash
npm ci
npm run build
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium   # only when Playwright's own Chromium is not installed
```

Nothing keeps running: both tools start `vite preview` themselves and stop it. An empty
browser profile is a valid start, because the app creates its database on first load.

## Doctor

`node scripts/drive.mjs --empty` must print one screenshot path and exit 0. If it fails with
"Executable doesn't exist", set `PW_CHROMIUM_PATH`.

## Drive

```bash
node scripts/drive.mjs --out <dir> "#/today" "#/menu"
node scripts/drive.mjs --viewport desktop --theme dark --now 2026-12-09T18:30 "#/today"
node scripts/drive.mjs --settings '{"lightAccent":"#7fb5ff","habitColors":true}' "#/today" "#/week"
npm run e2e -- --trace off                       # every flow, phone and desktop
npm run e2e -- --trace off -g "drag"             # one flow
```

`drive.mjs` fills the app with 75 days of repeatable demo data (`scripts/demo-data.ts`),
fixes the clock at `--now`, and exits 1 on a console error or when a screen is wider than
the viewport. Open every screenshot it prints.

For a flow, write a Playwright test in `tests/e2e/`. Find controls by role and label
(`getByRole("button", { name: /^Wake,/ })`), never by coordinates or tab order.

## Evidence

- Prove the action and what was stored: tick, then **reload** and look again.
- Check phone, tablet and desktop sizes, light and dark, and an own colour, for a visual change.
  `npm run design` takes every screen in all six variants (about 90 s).
- Firefox and WebKit run in CI (`browsers.spec.ts`), and here after
  `npx playwright install firefox webkit`, without `PW_CHROMIUM_PATH`.
- Numbers on screen must match a unit test in `src/domain/`.
- Keep screenshots in the `--out` folder. `test-results/` is ignored by git.

## Cleanup

Nothing to stop. Delete the `--out` folder when the proof is no longer needed.

## Features

[features/README.md](features/README.md) lists each feature, how a user reaches it and
what proves it works. Update it with every version.
