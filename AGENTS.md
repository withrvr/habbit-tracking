# Habit Tracker: rules for AI-assisted development

Read by every coding agent (Claude Code via `CLAUDE.md`, Codex, Cursor, ...).
Read `docs/ROADMAP.md` (scope, order, non-goals), `docs/PRODUCT.md` (screens and
behaviour), `docs/ARCHITECTURE.md` (design) and `docs/adr/` (decisions) before
changing anything.

## Product rules (never break)

- **Local only.** Habit data lives in the browser (IndexedDB) and never leaves the
  device. No analytics, telemetry, third-party scripts, fonts or CDNs. The CSP in
  `index.html` must stay strict (ADR-004).
- **No default habits.** The app starts empty; habits come from the user or from a
  template they pick.
- **Personal tool, no promotion.** No ads, premium tiers, upsells or sign-up.
- **Never lose data.** Every destructive action has a confirmation or an Undo.
  Imports are validated, previewed and applied in one transaction, and Replace
  exports a backup first. Nothing invalid is dropped silently: it is reported.
- **History stays true.** Changing a habit's days, goal or time applies from a date
  (a new plan version, ADR-005); past statistics never change because of an edit.
- **Numbers come from `src/domain/` only.** Pure, unit-tested functions compute every
  score, streak, goal and comparison. Components and charts only display them.
- **Works everywhere.** Phone, tablet and desktop; Chrome, Edge, Firefox and Safari (ADR-007).
  Generic web standards: detect features, not browsers.
- **One look, two colours.** The user picks a colour and a background for light and for dark;
  `src/domain/colors.ts` works out the rest. No other file has a colour (ADR-012).
- **Light and fast.** Stay within the bundle budget in `docs/ARCHITECTURE.md`; no UI,
  chart or drag-and-drop libraries (ADR-010).

## How we work

- `master` is protected: every change reaches it through a pull request.
- **One version at a time** (ADR-008). `0.y.0` is a roadmap milestone and `0.y.z`
  its follow-ups. One branch `version/0.y.z-<short-slug>` and one pull request per
  version; standalone fixes use `<type>/<short-slug>`. Bump `version` in
  `package.json` (from 0.1.0) in the first commit and add a `docs/CHANGELOG.md`
  section. After the merge, tag the merge commit `v0.y.z` (annotated).
- **Pull request titles and commits** follow Conventional Commits
  (`feat(day): tick a habit from the Day view`). One logical change per commit.
- Research, update the docs and ADRs, show the plan, wait for approval, then build
  until the version's "Done when" list passes.
- A changed decision updates its ADR (or adds one) and the docs in the same PR.
- Every behaviour change comes with a test. Run before committing (from 0.1.0):
  `npm run check` (Biome, TypeScript, Vitest) and `npm run e2e` for UI flows.
- Latest stable versions of every dependency, pinned exactly; `package-lock.json`
  is committed. Prefer the platform, then a tiny proven package, then custom code.
- Prove UI changes on the built app with `.claude/skills/verify-habits`, and update its
  feature map. Take the pictures in `design/` again (`npm run design`).
- Run `/ponytail-review` on the diff before opening a pull request.

## Shell output: RTK

We use [RTK](https://github.com/rtk-ai/rtk) to filter shell output before it
reaches the agent's context. Install it once per machine: `rtk init -g` (Claude
Code) or `rtk init -g --codex` (Codex); check with `rtk init --show`.

- The hook rewrites shell commands automatically. **Never prefix `rtk`
  yourself** on hooked commands (`rtk rtk ...` fails).
- When a command fails, RTK prints a `[full output: ...]` log path. Read that
  file instead of re-running without RTK.
- Long-running or interactive commands (`npm run dev`, watchers) bypass RTK.

## Layout

- Root: `README.md`, `LICENSE`, `AGENTS.md`, `CLAUDE.md`, `index.html`,
  `package.json`, `vite.config.ts` (from 0.1.0).
- `docs/`: roadmap, product spec, architecture, contributing, code of conduct,
  security, changelog, `adr/`. New project docs go here.
- `src/`: `app/` (shell), `domain/` (pure logic + tests), `db/`, `state/`, `ui/`, `views/` (a
  folder for each entry of the navigation), `styles/`, `sw.ts`. Which may import which is in
  `docs/ARCHITECTURE.md` section 9.
- `design/`: a picture of every screen. `film/`: the film and how it is made. `examples/`: data to
  import. `public/`: icons, manifest, screenshots for installing, the film.
  `scripts/`: tools. `tests/e2e/`: Playwright.
- `README.md` is for people who want to use the app: no technical detail there.

## Stack

TypeScript (strict), Preact + @preact/signals, Vite, plain CSS with design
tokens, IndexedDB via `idb`, hand-written SVG charts, our own service worker built by
`vite.config.ts` (ADR-003), Biome, Vitest, Playwright, `size-limit`.
Hosted on GitHub Pages. Details: `docs/ARCHITECTURE.md`.
