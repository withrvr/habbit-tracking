# ADR-008: `0.y.z` versions, PR-only `master`, one branch per version, tags

- Status: Accepted
- Date: 2026-12-07

## Context

The owner wants every change to reach `master` through a pull request, with
well-named branches and proper titles, descriptions and commits, following the
same pattern as triage-one (its ADR-020).

## Decision

| Version | Meaning |
|---|---|
| **0.y.0** | A roadmap milestone with its scope and "Done when" list |
| **0.y.z**, z ≥ 1 | Follow-ups after using 0.y.0: fixes, small features, plan changes |
| **1.0.0** | Stable for daily use |

- `master` is protected; changes arrive only by pull request, merged with a merge
  commit. Every merge deploys to GitHub Pages (ADR-003).
- **One branch and one PR per version:** `version/0.y.z-<short-slug>`. Changes
  outside a version use `<type>/<short-slug>` (`fix/`, `docs/`, `chore/`, `ci/`).
- PR titles and commits follow Conventional Commits; one logical change per commit.
- The version lives in `package.json` (from 0.1.0), bumped in the first commit of
  its branch, and is shown in Menu → About. `docs/CHANGELOG.md` gets a section per
  version in the same PR.
- After the merge, the merge commit gets an **annotated tag** `v0.y.z`. Tags are
  never moved. GitHub Releases only when the owner asks.
- Retroactive tag: `v0.0.0` on the first plan (`086700e`).

## Consequences

- `git checkout v0.2.0` shows exactly what a version was.
- Bug reports name a version from Menu → About.
- Branch protection must be switched on once in the repository settings
  (Settings → Branches → add a rule for `master`: require a pull request).
