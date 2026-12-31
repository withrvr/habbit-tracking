# Contributing to Habit Tracker

Thanks for helping. The app is TypeScript, Preact and plain CSS, built with Vite, with no server.
It runs at <https://withrvr.github.io/habbit-tracking/>. Please read [ROADMAP.md](ROADMAP.md) (what we build, in which
order, and what we will not build), [PRODUCT.md](PRODUCT.md) and
[ARCHITECTURE.md](ARCHITECTURE.md) first. Decisions are recorded in
[docs/adr/](adr/).

## Setup

Node: the current LTS (`.nvmrc`; `nvm use` picks it up).

```bash
npm ci
npm run dev        # http://localhost:5173/habbit-tracking/
npm run build && npm run preview   # the production build with the service worker
```

End-to-end tests need browsers: `npx playwright install chromium firefox webkit` once. With only a
Chromium that is already installed somewhere, `PW_CHROMIUM_PATH=/path/to/chrome npm run e2e` runs
everything but the check of the other browsers, which CI does.

`npm run design` takes the pictures in [design/](../design/) and of the install window again, from the
last build. `npm run film` makes [the film](../film/README.md) again.

**Data to look at:** `examples/two-years.json` is a backup file with two years of an invented life, to
open under Menu → Backup and data → Import. `npm run showcase` writes it again so that it ends today,
in your own time zone; `npm run showcase -- 2026-12-31` ends it on any other day.

**A copy of your own:** fork the repository, and choose `Settings → Pages → Source: GitHub Actions`.
Every push to `master` then publishes it.

## Branches and pull requests

`master` is the main branch. It is protected: **every change reaches it through a
pull request**, and every merge deploys to GitHub Pages.

| Kind of change | Branch name | Example |
|---|---|---|
| A roadmap version (milestone or follow-up) | `version/0.y.z-<short-slug>` | `version/0.2.0-pages-and-sections` |
| A fix outside a version | `fix/<short-slug>` | `fix/streak-across-dst` |
| Docs only | `docs/<short-slug>` | `docs/notification-setup` |
| Tooling, CI, dependencies | `chore/<short-slug>` or `ci/<short-slug>` | `ci/pages-deploy` |

- Slugs are lower-case, words joined by `-`, at most about 5 words. A branch name
  never equals a tag name (`v0.2.0` is the tag, `version/0.2.0-...` the branch).
- **PR title** = a Conventional Commit: `feat: 0.2.0 pages, sections and weekday
  schedule`, `fix(stats): streak breaks across DST change`.
- **PR description** follows the template: what and why (link the issue or the
  roadmap version), how it was tested, screenshots for UI changes, checklist.
- Merge with a **merge commit** (not squash), so each version keeps its commits.
  After merging a version, the maintainer tags the merge commit:
  `git tag -a v0.2.0 <merge-commit> -m "0.2.0: pages, sections and weekday schedule"`
  and `git push origin refs/tags/v0.2.0`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), one logical change
per commit, imperative mood, subject ≤ 72 characters, a body that says **why**
when it is not obvious.

```
<type>(<scope>): <what changed>

<why, and anything a reviewer must know>
```

Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `style`, `chore`, `ci`,
`build`. Scopes: `day`, `grid`, `pages`, `habits`, `time`, `notify`, `stats`,
`compare`, `notes`, `data`, `templates`, `pwa`, `ui`, `domain`, `db`, `deps`,
`github`.

Examples: `feat(pages): move a habit to another page`,
`fix(domain): count skipped days as neutral in streaks`,
`docs(adr): record plan versions decision`.

## Before opening a pull request

```bash
npm run check   # Biome, TypeScript, Vitest
npm run e2e     # Playwright, for UI changes (builds are served by `vite preview`)
npm run build && npm run size   # build, then the size-limit budget
```

Then run `/ponytail-review` on the diff.

## Issues

Use a template: **Bug report**, **Feature request**, **Documentation** or
**Question**. Bug, feature and docs issues have a **Priority** section; a workflow
adds the matching label:

| Label | Meaning | When |
|---|---|---|
| **P0** | Critical: data lost or changed, the app does not open, ticking is broken | Fix now |
| **P1** | High: a core feature is broken or badly needed | This version |
| **P2** | Medium: a workaround exists, or nice to have | Next version |
| **P3** | Low: polish, ideas, someday | Backlog |

New issues get `needs-triage`; remove it once the issue has a version (milestone).

## Rules

The product rules in [AGENTS.md](../AGENTS.md) apply to every change: local only,
no default habits, never lose data, history stays true, numbers only from
`src/domain/`, generic web standards, light and fast. A changed decision updates
its ADR in the same pull request.

## Reporting security issues

See [SECURITY.md](SECURITY.md), never a public issue.

By contributing you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md) and
that your contribution is licensed under the [MIT License](../LICENSE).
