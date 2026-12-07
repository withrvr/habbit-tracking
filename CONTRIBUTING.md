# Contributing

## Branches and commits

- `master` is the main branch. Every push to `master` deploys to GitHub Pages.
- Work on a short branch (`feat/sections`, `fix/streak-dst`) and merge through a pull request.
- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`,
  `chore:`, `refactor:`, `test:`. One logical change per commit.
- If a change alters a decision in [docs/PLAN.md](docs/PLAN.md), update the plan in the same commit.

## Issues

Open issues with a template: **🐛 Bug**, **✨ Feature** or **🧩 Task**. Every template has a
**Priority** field, and a workflow adds the matching label automatically:

| Label | Meaning | When to fix |
|---|---|---|
| **P0** | Critical: data loss, the app does not open, ticking is broken | Now, before anything else |
| **P1** | High: a core feature is broken or badly needed | This milestone |
| **P2** | Medium: a workaround exists, or it is nice to have | Next milestone |
| **P3** | Low: polish, ideas, someday | Backlog |

New issues also get `needs-triage`. Remove it once the issue has a milestone.

## Project rules

- Habit data never leaves the device. No new network calls, third-party scripts, fonts or CDNs.
- Stay within the bundle budget in [docs/PLAN.md](docs/PLAN.md#19-quality-gates-ci-from-m0).
- Statistics are computed only in `src/domain/` and covered by unit tests.
