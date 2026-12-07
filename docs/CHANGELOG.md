# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). One section per
version, newest first (ADR-008): `0.y.0` is a roadmap milestone, `0.y.z` its
follow-ups; each is a git tag `v0.y.z`. Versions before 1.0.0 are development
builds.

## Unreleased

## 0.0.1 - 2026-12-07

Project setup and plan follow-ups. No app code yet.

### Added
- Repository files: `.editorconfig`, `.gitattributes` (LF everywhere), `.gitignore`
  (also ignores exported backups), MIT `LICENSE`, `AGENTS.md`, `CLAUDE.md` and the
  project's Claude Code plugins.
- GitHub: Markdown issue templates (Bug report, Feature request, Documentation,
  Question) with comment hints and a P0–P3 Priority section, a workflow that labels
  issues from it, a pull request template, and Dependabot for GitHub Actions.
- Docs: `ROADMAP.md` (versions with "Done when" lists, recommendations, future
  scope), `PRODUCT.md` (screens and behaviour), `ARCHITECTURE.md`, ADRs 001–010,
  `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` and this changelog.
- Plan: **page → section → habit** (sections are their own records that divide a
  page; every habit belongs to one page and one section), the
  **weekday schedule** as a first-class field with presets, **plan versions** so
  edits never rewrite history, **doses** (several ticks a day, for medicine), a
  **plan-vs-actual line** toggle in charts, and whole-day analysis filtered by page
  and section.

### Changed
- `docs/PLAN.md` is split into `ROADMAP.md`, `PRODUCT.md`, `ARCHITECTURE.md` and the
  ADRs. Milestones M0–M10 are now versions 0.1.0–1.0.0.
- Platform targets: Android and Windows on Chromium browsers. iOS-specific work is
  dropped (ADR-007).
- `master` is reached only through pull requests, one branch per version
  (`version/0.y.z-<slug>`).

- Every page counts in the day score: a habit is a habit (no per-page switch).
- Today opens on the first page.

### Removed
- Server-based and calendar reminders (push relay, `.ics` alarms), Notification
  Triggers and Periodic Background Sync: notifications are **browser notifications
  only** (ADR-006); the rest moves to future scope.

## 0.0.0 - 2026-12-07

### Added
- First project plan (`docs/PLAN.md`), README, issue templates with P0–P3 labels.
