<!-- Title: a Conventional Commit, e.g. "feat(day): tick a habit from the Day view" or, for a
version, "feat: 0.2.0 pages, sections and weekday schedule". Branch: version/0.y.z-<slug>
or <type>/<slug>. -->

## What and why

<!-- What this changes and the problem it solves. Link the issue or roadmap version:
"Closes #12", "Roadmap 0.2.0". -->

## How it was tested

<!-- Commands run, tests added, what you checked by hand and on which device. -->

## Screenshots

<!-- UI changes only. Delete if not needed. -->

| Android light | Android dark | Windows |
|---|---|---|
|   |   |   |

## Checklist

- [ ] `npm run check` passes (Biome, TypeScript, Vitest) and `npm run e2e` for UI changes
- [ ] Tests added or updated for new behaviour; numbers computed only in `src/domain/`
- [ ] Docs, ADRs and `docs/CHANGELOG.md` updated if behaviour or a decision changed
- [ ] No new network calls, third-party scripts or fonts; bundle within budget (size: +/- __ KB gz)
- [ ] Destructive actions have a confirmation or Undo; existing data still loads (migration if needed)
- [ ] `/ponytail-review` run on the diff
