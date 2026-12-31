# Architecture decision records

One file per decision: context, decision, consequences. Change a decision by
updating its ADR (or adding a new one that supersedes it) in the same pull
request as the code.

| ADR | Decision | Status |
|---|---|---|
| [001](0001-ui-framework.md) | Preact + signals, TypeScript, Vite | Accepted |
| [002](0002-storage.md) | IndexedDB behind a `Store` interface; SQLite on OPFS deferred | Accepted |
| [003](0003-hosting-and-routing.md) | GitHub Pages from `master`, hash routing, PWA | Accepted |
| [004](0004-local-only.md) | Local only: no network for data, strict CSP | Accepted |
| [005](0005-data-model.md) | Page → section → habit; plan versions; doses; local date strings | Accepted, amended 2026-12-07 |
| [006](0006-notifications.md) | Browser notifications only; no server | Accepted, amended 2026-12-07 |
| [007](0007-platform-targets.md) | Phones, tablets and computers; Chrome, Edge, Firefox and Safari | Accepted, amended 2026-12-30 |
| [008](0008-versions-branches-tags.md) | `0.y.z` versions, PR-only `master`, one branch per version, tags | Accepted |
| [009](0009-license.md) | MIT | Accepted |
| [010](0010-no-ui-libraries.md) | No UI, chart or drag-and-drop libraries; bundle budget | Accepted |
| [011](0011-automatic-backup.md) | Automatic backup to a folder the user picks | Accepted |
| [012](0012-focus-look.md) | The Focus look, a font of our own, and colours the user picks | Accepted |
| [013](0013-water.md) | What fills up is water | Accepted |
| [014](0014-film.md) | One film, made by code from the app itself | Accepted |

Amended ADRs keep their original decision date and list every change in a
"History" section at the end.
